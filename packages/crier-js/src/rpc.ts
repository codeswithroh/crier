// Minimal Tendermint2 RPC client for Gno.land reads: vm/qeval, vm/qrender,
// vm/qfile and bank balances. Works in browsers (the public RPC allows any
// origin) and in Node 18+.

import type { Network } from "./config.ts";

export class RpcError extends Error {
  constructor(
    message: string,
    readonly kind: string,
  ) {
    super(message);
    this.name = "RpcError";
  }
}

export interface RpcOptions {
  /** Retries for errors caused by nodes that lag each other. Default 2. */
  retries?: number;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}

const toBase64 = (s: string): string => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};

const fromBase64 = (s: string): string => {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Errors that mean "this node has not seen it yet", worth a retry. */
const LAGGY = ["InvalidPkgPathError", "InvalidPackageError", "UnknownRequestError"];

export class GnoRpc {
  constructor(
    readonly net: Network,
    private readonly opts: RpcOptions = {},
  ) {}

  /** Raw abci_query. Returns the decoded Data as text. */
  async abciQuery(path: string, data: string): Promise<string> {
    const f = this.opts.fetch ?? fetch;
    const retries = this.opts.retries ?? 2;
    let last: RpcError | undefined;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) await sleep(600 * attempt);
      const res = await f(this.net.rpc.replace(/:443$/, ""), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "abci_query",
          params: { path, data: toBase64(data) },
        }),
        signal: this.opts.signal,
      });
      if (!res.ok) throw new RpcError(`RPC HTTP ${res.status}`, "http");
      const body = (await res.json()) as {
        result?: { response?: { ResponseBase?: { Error?: { "@type"?: string } | null; Data?: string | null; Log?: string } } };
        error?: { message?: string; data?: string };
      };
      if (body.error) throw new RpcError(body.error.data || body.error.message || "RPC error", "rpc");
      const base = body.result?.response?.ResponseBase;
      const err = base?.Error;
      if (err) {
        const kind = (err["@type"] ?? "").split(".").pop() ?? "error";
        const msg = firstLine(base?.Log) || kind;
        last = new RpcError(msg, kind);
        if (LAGGY.includes(kind)) continue;
        throw last;
      }
      return base?.Data ? fromBase64(base.Data) : "";
    }
    throw last ?? new RpcError("query failed", "unknown");
  }

  /** Evaluate a read-only expression in a realm: qeval("gno.land/r/x", "Fn(1)"). */
  qeval(pkgPath: string, expr: string): Promise<string> {
    return this.abciQuery("vm/qeval", `${pkgPath}.${expr}`);
  }

  /** qeval an expression that returns a string, and unquote it. */
  async qevalString(pkgPath: string, expr: string): Promise<string> {
    return parseGoString(await this.qeval(pkgPath, expr));
  }

  /** qeval an expression that returns a JSON string, and parse it. */
  async qevalJSON<T>(pkgPath: string, expr: string): Promise<T> {
    return JSON.parse(await this.qevalString(pkgPath, expr)) as T;
  }

  /** Render(path) of a realm, as gnoweb would show it. */
  qrender(pkgPath: string, path = ""): Promise<string> {
    return this.abciQuery("vm/qrender", `${pkgPath}:${path}`);
  }

  /** File list of a package (newline separated), or one file's source. */
  qfile(pathOrFile: string): Promise<string> {
    return this.abciQuery("vm/qfile", pathOrFile);
  }

  /** ugnot balance of an address. */
  async balance(address: string): Promise<bigint> {
    const out = await this.abciQuery(`bank/balances/${address}`, "");
    const m = /"?(\d+)ugnot"?/.exec(out);
    return m ? BigInt(m[1]!) : 0n;
  }
}

function firstLine(s?: string): string {
  if (!s) return "";
  const m = /Data: ([^\n]+)/.exec(s);
  return (m?.[1] ?? s.split("\n")[0] ?? "").trim();
}

/**
 * Parse qeval output of a string value: `("..." string)`.
 * The quoted part uses Go escapes.
 */
export function parseGoString(out: string): string {
  const m = /^\("((?:[^"\\]|\\.)*)" string\)\s*$/s.exec(out.trim());
  if (!m) throw new RpcError(`not a string result: ${out.slice(0, 120)}`, "decode");
  return unquoteGo(m[1]!);
}

/** Parse qeval output of an int value: `(5 int)`. */
export function parseGoInt(out: string): number {
  const m = /^\((-?\d+) u?int\d*\)\s*$/.exec(out.trim());
  if (!m) throw new RpcError(`not an int result: ${out.slice(0, 120)}`, "decode");
  return Number(m[1]);
}

/** Undo Go's strconv.Quote escaping. Handles \" \\ \n \t \r \xHH \uHHHH \UHHHHHHHH. */
export function unquoteGo(s: string): string {
  const bytes: number[] = [];
  const enc = new TextEncoder();
  const pushCp = (cp: number) => bytes.push(...enc.encode(String.fromCodePoint(cp)));
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c !== "\\") {
      bytes.push(...enc.encode(c));
      continue;
    }
    const n = s[++i];
    switch (n) {
      case "n": bytes.push(10); break;
      case "t": bytes.push(9); break;
      case "r": bytes.push(13); break;
      case "a": bytes.push(7); break;
      case "b": bytes.push(8); break;
      case "f": bytes.push(12); break;
      case "v": bytes.push(11); break;
      case "\\": bytes.push(92); break;
      case '"': bytes.push(34); break;
      case "'": bytes.push(39); break;
      case "x": bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; break;
      case "u": pushCp(parseInt(s.slice(i + 1, i + 5), 16)); i += 4; break;
      case "U": pushCp(parseInt(s.slice(i + 1, i + 9), 16)); i += 8; break;
      default:
        if (n !== undefined && /[0-7]/.test(n)) {
          bytes.push(parseInt(s.slice(i, i + 3), 8));
          i += 2;
        } else {
          bytes.push(92);
          if (n !== undefined) bytes.push(...enc.encode(n));
        }
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

// Event schemas read from a realm's own on-chain source (vm/qfile).
//
// On Gno the deployed source is the ABI: we find every chain.Emit call and
// keep its event type and literal attribute keys. That is how the activity
// feed can label events from realms that never documented them.

import type { GnoRpc } from "./rpc.ts";

export interface EventSchema {
  type: string;
  keys: string[];
  /** File and line of the Emit call, for linking to source. */
  file: string;
  line: number;
}

/** Find chain.Emit(...) calls in one Gno source file. */
export function extractEmits(source: string, file = ""): EventSchema[] {
  source = stripComments(source);
  const out: EventSchema[] = [];
  const re = /\bchain\.Emit\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const start = m.index + m[0].length;
    const args = balancedArgs(source, start);
    if (!args) continue;
    const parts = splitTopLevel(args);
    const type = stringLit(parts[0] ?? "");
    if (!type) continue;
    const keys: string[] = [];
    for (let i = 1; i < parts.length; i += 2) {
      const k = stringLit(parts[i] ?? "");
      keys.push(k ?? "?");
    }
    const line = source.slice(0, m.index).split("\n").length;
    out.push({ type, keys, file, line });
  }
  return out;
}

/** Fetch a package's files and extract every event it can emit. */
export async function schemaOf(rpc: GnoRpc, pkgPath: string): Promise<EventSchema[]> {
  const list = await rpc.qfile(pkgPath);
  const files = list
    .split("\n")
    .map((f) => f.trim())
    .filter((f) => f.endsWith(".gno") && !f.endsWith("_test.gno") && !f.endsWith("_filetest.gno"));
  const all = await Promise.all(files.map(async (f) => extractEmits(await rpc.qfile(`${pkgPath}/${f}`), f)));
  const seen = new Map<string, EventSchema>();
  for (const s of all.flat()) if (!seen.has(s.type)) seen.set(s.type, s);
  return [...seen.values()];
}

function balancedArgs(src: string, start: number): string | null {
  let depth = 1;
  let i = start;
  let inStr: string | null = null;
  for (; i < src.length; i++) {
    const c = src[i]!;
    if (inStr) {
      if (c === "\\" && inStr !== "`") i++;
      else if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "`" || c === "'") inStr = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return src.slice(start, i);
  }
  return null;
}

function splitTopLevel(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  let inStr: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (inStr) {
      cur += c;
      if (c === "\\" && inStr !== "`") cur += s[++i] ?? "";
      else if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "`") inStr = c;
    if (c === "(" || c === "[" || c === "{") depth++;
    if (c === ")" || c === "]" || c === "}") depth--;
    if (c === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function stringLit(s: string): string | null {
  const m = /^"((?:[^"\\]|\\.)*)"$/.exec(s.trim()) ?? /^`([^`]*)`$/.exec(s.trim());
  return m ? m[1]! : null;
}

/** "ReplyCreate" -> "Reply create", "proposal_created" -> "Proposal created". */
export function humanizeEvent(type: string): string {
  const words = type
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Blank out line and block comments outside strings, keeping line numbers. */
export function stripComments(src: string): string {
  let out = "";
  let inStr: string | null = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (inStr) {
      out += c;
      if (c === "\\" && inStr !== "`") out += src[++i] ?? "";
      else if (c === inStr) inStr = null;
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      out += "\n";
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") out += "\n";
        i++;
      }
      i++;
      continue;
    }
    if (c === '"' || c === "`" || c === "'") inStr = c;
    out += c;
  }
  return out;
}

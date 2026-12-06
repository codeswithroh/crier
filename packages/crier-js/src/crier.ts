// Typed access to the Crier realm: inbox, stats, trust badges, cost estimates.

import { STORAGE_PRICE } from "./config.ts";
import type { GnoRpc } from "./rpc.ts";

export type Kind = "action" | "payment" | "governance" | "info";
export const KINDS: Kind[] = ["action", "payment", "governance", "info"];

export interface Notice {
  id: number;
  height: number;
  kind: Kind;
  /** Realm package path, or g1 address for a wallet. */
  from: string;
  fromCode: boolean;
  title: string;
  body: string;
  /** On-chain gnoweb path like "/r/x/y:c/1", or "". */
  link: string;
}

export interface Inbox {
  address: string;
  unread: number;
  received: number;
  cleared: number;
  /** sha256 hex of a delivery code, or "". */
  channel: string;
  muted: string[];
  /** Newest first. */
  notices: Notice[];
}

export interface SenderStats {
  from: string;
  fromCode: boolean;
  sent: number;
  dismissed: number;
  dropped: number;
}

export interface Stats {
  sent: number;
  live: number;
  dismissed: number;
  inboxes: number;
  senders: SenderStats[];
}

export class Crier {
  constructor(
    readonly rpc: GnoRpc,
    readonly path = rpc.net.crier,
  ) {}

  inbox(address: string): Promise<Inbox> {
    assertAddress(address);
    return this.rpc.qevalJSON<Inbox>(this.path, `InboxJSON("${address}")`);
  }

  stats(): Promise<Stats> {
    return this.rpc.qevalJSON<Stats>(this.path, "StatsJSON()");
  }
}

export const ADDRESS_RE = /^g1[02-9ac-hj-np-z]{38}$/;

export function isAddress(s: string): boolean {
  return ADDRESS_RE.test(s);
}

function assertAddress(s: string) {
  if (!isAddress(s)) throw new Error(`not a gno address: ${s}`);
}

// ---- trust ----

export type Trust = "official" | "named" | "community" | "wallet";

/** Namespaces gnoweb treats as the Gno team's own. Same list as the realm. */
export const OFFICIAL_PREFIXES = [
  "gno.land/r/gnoland/",
  "gno.land/r/sys/",
  "gno.land/r/gov/",
  "gno.land/r/gnops/",
];

/** "gno.land/r/foo/bar" -> "foo". */
export function namespaceOf(pkgPath: string): string {
  return pkgPath.split("/")[2] ?? "";
}

/**
 * How much to trust a sender, before any name lookup:
 * official prefixes win; a realm under a name namespace ("r/alice/...") is
 * "named"; a realm under a raw address is "community"; anything else is a wallet.
 * Pass `nameOf` to upgrade an address namespace to "named" when it has a name.
 */
export function trustOf(from: string, nameOf?: (addr: string) => string | undefined): { trust: Trust; owner?: string } {
  if (!from.includes("/")) return { trust: "wallet", owner: nameOf?.(from) };
  if (OFFICIAL_PREFIXES.some((p) => from.startsWith(p))) return { trust: "official" };
  const ns = namespaceOf(from);
  if (isAddress(ns)) {
    const name = nameOf?.(ns);
    return name ? { trust: "named", owner: name } : { trust: "community" };
  }
  return ns ? { trust: "named", owner: ns } : { trust: "community" };
}

/** "gno.land/r/x/y" -> "/r/x/y". */
export function webPath(pkgPath: string): string {
  return pkgPath.startsWith("gno.land/") ? pkgPath.slice("gno.land".length) : pkgPath;
}

/**
 * Short realm label that keeps the version, since "questboard" and
 * "questboard/v3" are different senders: ".../questboard/v3" -> "questboard v3".
 */
export function realmName(pkgPath: string): string {
  const parts = pkgPath.split("/").filter(Boolean);
  const last = parts.pop() ?? pkgPath;
  if (/^v\d+$/.test(last) && parts.length) return `${parts.pop()!} ${last}`;
  return last;
}

// ---- cost ----

/**
 * Storage bytes Dismiss frees for a notice. The realm stores each notice as
 * one string (id, height, kind, from, title, body, link joined by 6 \x00);
 * fitted on onyx-1 to 7 real dismissals (258-342 B freed): string length + 62.
 */
export function noticeBytes(n: Pick<Notice, "id" | "height" | "kind" | "from" | "title" | "body" | "link">): number {
  const utf8 = (s: string) => new TextEncoder().encode(s).length;
  const encoded =
    String(n.id).length + String(n.height).length + n.kind.length + 6 +
    utf8(n.from) + utf8(n.title) + utf8(n.body) + utf8(n.link);
  return encoded + 62;
}

/** Deposit refunded to the reader when this notice is dismissed, in ugnot. */
export function refundEstimate(n: Pick<Notice, "id" | "height" | "kind" | "from" | "title" | "body" | "link">): number {
  return noticeBytes(n) * STORAGE_PRICE;
}

/** Gas fee for a Dismiss at the minimum price (measured gas used ~6.4M). */
export const DISMISS_GAS_WANTED = 8_000_000;

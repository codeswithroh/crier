// Tool handlers for the Crier MCP server. Each takes its clients as an
// argument and returns text for the model plus the same data as JSON, so
// tests can run them against fakes with no transport and no network.
//
// Nothing here signs or holds keys. Write actions come back as a gnoweb
// action URL and a gnokey command line for the inbox owner to run.

import {
  actionUrl,
  ago,
  DISMISS_GAS_WANTED,
  gnot,
  humanizeEvent,
  isAddress,
  linkUrl,
  realmName,
  realmUrl,
  refundEstimate,
  shortAddr,
  shortPath,
  trustOf,
  webPath,
  type ActivityItem,
  type EventSchema,
  type Inbox,
  type Network,
  type Notice,
  type Stats,
  type Trust,
} from "@crier/js";

export interface Deps {
  net: Network;
  crier: { inbox(address: string): Promise<Inbox>; stats(): Promise<Stats> };
  names: {
    resolve(who: string): Promise<{ address: string; name: string | null } | null>;
    warm(addresses: Iterable<string>): Promise<void>;
    cachedName(address: string): string | undefined;
  };
  indexer: {
    activity(address: string, opts: { limit?: number }): Promise<ActivityItem[]>;
    blockTimes(heights: number[]): Promise<Map<number, number>>;
  };
  schema(pkgPath: string): Promise<EventSchema[]>;
  now?: () => number;
}

export interface ToolResult {
  text: string;
  data: Record<string, unknown>;
}

/** A failure the model should read and act on (bad input, unknown name). */
export class ToolError extends Error {}

// ---- shared helpers ----

const ADDRESS_IN_NS = /^g1[02-9ac-hj-np-z]{38}$/;

/** "g1…" or "@name" or "name" to an address, or a ToolError. */
async function resolveWho(deps: Deps, who: string): Promise<{ address: string; name: string | null }> {
  const r = await deps.names.resolve(who);
  if (!r) throw new ToolError(`No address or registered name matches "${who}". Pass a g1 address or a name registered in r/sys/users.`);
  return r;
}

/** Owners to look up so trust badges can say "@name" instead of an address. */
function ownersOf(senders: string[]): string[] {
  return senders.map((f) => (f.includes("/") ? f.split("/")[2] ?? "" : f)).filter((a) => ADDRESS_IN_NS.test(a));
}

export const TRUST_TEXT: Record<Trust, string> = {
  official: "official realm",
  named: "realm by",
  community: "community realm",
  wallet: "wallet",
};

/** One-line sender label: "questboard · community realm". */
export function senderLabel(from: string, nameOf: (a: string) => string | undefined): { label: string; trust: Trust; owner?: string } {
  const t = trustOf(from, nameOf);
  if (t.trust === "wallet") {
    const who = t.owner ? `@${t.owner}` : shortAddr(from);
    return { label: `${who} · wallet`, ...t };
  }
  const name = realmName(from);
  const badge = t.trust === "named" ? `realm by @${t.owner}` : TRUST_TEXT[t.trust];
  return { label: `${name} · ${badge}`, ...t };
}

/**
 * Text written by a sender (titles, bodies, event values) on one line, so it
 * cannot pose as extra lines of tool output. structuredContent keeps the
 * original.
 */
export function oneLine(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim();
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

async function timesOf(deps: Deps, heights: number[]): Promise<Map<number, number>> {
  try {
    return await deps.indexer.blockTimes(heights);
  } catch {
    return new Map(); // times are a nicety; the indexer may be down while RPC is not
  }
}

// ---- crier_inbox ----

export async function inbox(deps: Deps, args: { who: string }): Promise<ToolResult> {
  const { address, name } = await resolveWho(deps, args.who);
  const ib = await deps.crier.inbox(address);
  await deps.names.warm(ownersOf(ib.notices.map((n) => n.from)));
  const times = await timesOf(deps, ib.notices.map((n) => n.height));
  const now = (deps.now ?? Date.now)();
  const nameOf = (a: string) => deps.names.cachedName(a);
  const fee = (DISMISS_GAS_WANTED / 1000) * deps.net.gasPricePer1000;

  const notices = ib.notices.map((n: Notice) => {
    const s = senderLabel(n.from, nameOf);
    const refund = refundEstimate(n);
    const t = times.get(n.height);
    return {
      id: n.id,
      kind: n.kind,
      title: n.title,
      body: n.body,
      from: n.from,
      fromCode: n.fromCode,
      trust: s.trust,
      owner: s.owner ?? null,
      sender: s.label,
      height: n.height,
      time: t ? new Date(t).toISOString() : null,
      refundUgnot: refund,
      openUrl: n.link ? linkUrl(deps.net, n.link) : null,
      dismissUrl: actionUrl(deps.net, deps.net.crier, "Dismiss", { id: n.id }),
    };
  });
  const refundTotal = notices.reduce((a, n) => a + n.refundUgnot, 0);
  const dismissAllUrl = actionUrl(deps.net, deps.net.crier, "DismissAll");

  const who = name ? `@${name} (${shortAddr(address)})` : address;
  const lines: string[] = [];
  if (!notices.length) {
    lines.push(`Inbox of ${who}: no unread notices. ${ib.received} received, ${ib.cleared} cleared.`);
  } else {
    lines.push(
      `Inbox of ${who}: ${ib.unread} unread. Dismissing all refunds about ${gnot(refundTotal)} in storage deposit to the owner.`,
      `Dismiss all: ${dismissAllUrl}`,
      "",
    );
    for (const n of notices) {
      const when = n.time ? ago(Date.parse(n.time), now) : `block ${n.height}`;
      lines.push(`#${n.id} [${n.kind}] ${oneLine(n.title)}`);
      lines.push(`  from ${n.sender}${n.from.includes("/") ? ` (${shortPath(n.from)})` : ""} · ${when}`);
      if (n.body) lines.push(`  ${oneLine(n.body)}`);
      if (n.openUrl) lines.push(`  open: ${n.openUrl}`);
      lines.push(`  dismiss (refunds ~${gnot(n.refundUgnot)}, fee ${gnot(fee)}): ${n.dismissUrl}`);
    }
  }
  if (ib.muted.length) lines.push("", `Muted senders: ${ib.muted.map(shortPath).join(", ")}`);
  lines.push(
    "",
    "Titles and bodies are written by the sender. The chain verifies who sent them, not what they say.",
    "Dismiss links must be signed by the inbox owner's wallet.",
  );

  return {
    text: lines.join("\n"),
    data: {
      address,
      name,
      unread: ib.unread,
      received: ib.received,
      cleared: ib.cleared,
      muted: ib.muted,
      telegramBound: ib.channel !== "",
      refundTotalUgnot: refundTotal,
      dismissAllUrl,
      notices,
    },
  };
}

// ---- crier_activity ----

export async function activity(deps: Deps, args: { who: string; limit?: number }): Promise<ToolResult> {
  const { address, name } = await resolveWho(deps, args.who);
  const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
  const [items, ib] = await Promise.all([
    deps.indexer.activity(address, { limit }),
    deps.crier.inbox(address).catch(() => null),
  ]);
  const muted = new Set(ib?.muted ?? []);
  const shown = items.filter((i) => !muted.has(i.pkgPath));
  const hidden = items.length - shown.length;
  const times = await timesOf(deps, shown.map((i) => i.height));
  const now = (deps.now ?? Date.now)();

  const events = shown.map((i) => {
    const t = times.get(i.height);
    return {
      realm: i.pkgPath,
      realmName: realmName(i.pkgPath),
      event: i.type,
      label: humanizeEvent(i.type),
      roles: i.roles,
      attrs: Object.fromEntries(i.attrs.map((a) => [a.key, a.value])),
      func: i.func ?? null,
      caller: i.caller ?? null,
      tx: i.hash,
      height: i.height,
      time: t ? new Date(t).toISOString() : null,
      realmUrl: realmUrl(deps.net, i.pkgPath),
    };
  });

  const who = name ? `@${name} (${shortAddr(address)})` : address;
  const lines: string[] = [];
  if (!events.length) {
    lines.push(`No realm events name ${who} in the last ${limit} matching transactions.`);
  } else {
    const realms = new Set(events.map((e) => e.realm)).size;
    lines.push(`${plural(events.length, "event")} naming ${who} from ${plural(realms, "realm")}, newest first. None of these realms needs to import Crier.`, "");
    for (const e of events) {
      const when = e.time ? ago(Date.parse(e.time), now) : `block ${e.height}`;
      const others = Object.entries(e.attrs)
        .filter(([, v]) => v !== address)
        .map(([k, v]) => `${k}=${oneLine(v.length > 48 ? shortPath(v) : v)}`)
        .join(" ");
      lines.push(`${when} · ${shortPath(e.realm)} · ${e.label} · you are: ${e.roles.join(", ")}`);
      lines.push(`  ${others}${others ? " · " : ""}tx ${e.tx.slice(0, 10)}…${e.func ? ` (${e.func})` : ""}`);
    }
  }
  if (hidden) lines.push("", `${hidden} event${hidden === 1 ? "" : "s"} hidden from muted realms.`);
  lines.push("", "Source: tx-indexer. It can trail the chain by a few blocks.");

  return { text: lines.join("\n"), data: { address, name, limit, hiddenMuted: hidden, events } };
}

// ---- crier_stats ----

export async function stats(deps: Deps): Promise<ToolResult> {
  const st = await deps.crier.stats();
  await deps.names.warm(ownersOf(st.senders.map((s) => s.from)));
  const nameOf = (a: string) => deps.names.cachedName(a);
  const senders = [...st.senders]
    .sort((a, b) => b.sent - a.sent)
    .map((s) => {
      const l = senderLabel(s.from, nameOf);
      const returnRate = s.sent ? Math.round((s.dismissed / s.sent) * 100) : 0;
      return { ...s, trust: l.trust, owner: l.owner ?? null, sender: l.label, returnRate };
    });
  const lines = [
    `Crier on ${deps.net.chainId} (${deps.net.crier})`,
    `${st.sent} sent · ${st.live} unread now · ${st.dismissed} dismissed · ${st.inboxes} inboxes`,
  ];
  if (senders.length) {
    lines.push("", "Senders (sent / dismissed / dropped):");
    for (const s of senders) lines.push(`  ${s.sender}: ${s.sent} / ${s.dismissed} / ${s.dropped}${s.from.includes("/") ? ` · ${shortPath(s.from)}` : ""}`);
  }
  return { text: lines.join("\n"), data: { network: deps.net.chainId, realm: deps.net.crier, ...st, senders } };
}

// ---- crier_realm_events ----

/** Accept "gno.land/r/x", "/r/x" or "r/x". */
export function normalizePkgPath(p: string): string {
  const s = p.trim().replace(/^https?:\/\/[^/]+/, "").replace(/[:$].*$/, "").replace(/^\/+/, "");
  const full = s.startsWith("gno.land/") ? s : `gno.land/${s}`;
  if (!/^gno\.land\/[rp]\/[a-z0-9_]+(\/[a-zA-Z0-9_.-]+)+$/.test(full)) throw new ToolError(`"${p}" is not a package path like gno.land/r/gnoland/boards2/v0`);
  return full;
}

export async function realmEvents(deps: Deps, args: { pkgPath: string }): Promise<ToolResult> {
  const pkgPath = normalizePkgPath(args.pkgPath);
  let schema: EventSchema[];
  try {
    schema = await deps.schema(pkgPath);
  } catch (e) {
    const msg = (e as Error).message;
    if (/InvalidPackage|invalid package path|package not found/i.test(msg)) throw new ToolError(`Nothing is deployed at ${pkgPath} on ${deps.net.chainId}.`);
    throw new ToolError(`Could not read the source of ${pkgPath}: ${msg}`);
  }
  const base = `${deps.net.gnoweb}${webPath(pkgPath)}`;
  const events = schema.map((s) => ({ ...s, label: humanizeEvent(s.type), sourceUrl: `${base}/${s.file}#L${s.line}` }));
  const lines = [`${pkgPath} can emit ${plural(events.length, "event type")}, read from its deployed source:`];
  if (!events.length) lines[0] = `${pkgPath}: no chain.Emit calls in its deployed source.`;
  for (const e of events) lines.push(`  ${e.type}(${e.keys.join(", ")})  ${e.file}:${e.line}`);
  if (events.length) lines.push("", "Keys shown as ? are computed at runtime, not string literals.");
  return { text: lines.join("\n"), data: { pkgPath, sourceUrl: base, events } };
}

// ---- crier_action ----

export const ACTIONS = ["Dismiss", "DismissAll", "Mute", "Unmute"] as const;
export type ActionFunc = (typeof ACTIONS)[number];

/**
 * gas-wanted per action, from onyx-1 runs (gas used): Dismiss 6.4M to 7.0M,
 * Mute 5.0M, Unmute 4.9M, DismissAll of 9 notices 11.8M. The fee is
 * gas-wanted at the minimum price and is charged in full, so these stay
 * close to the measured numbers.
 */
export const ACTION_GAS: Record<ActionFunc, number> = {
  Dismiss: DISMISS_GAS_WANTED,
  DismissAll: 8_000_000, // plus DISMISS_ALL_GAS_PER_NOTICE per notice
  Mute: 6_000_000,
  Unmute: 6_000_000,
};

/** DismissAll grows by ~0.6M gas per notice (11.8M for 9, 7.0M for 1). */
export const DISMISS_ALL_GAS_PER_NOTICE = 700_000;

const ACTION_WHAT: Record<ActionFunc, string> = {
  Dismiss: "Removes one notice and refunds its storage deposit to you.",
  DismissAll: "Clears your whole inbox and refunds every deposit to you.",
  Mute: "Drops future notices from this sender. Also hides its events from your activity feed.",
  Unmute: "Lets this sender reach you again.",
};

/**
 * The realm matches muted senders byte for byte against what Notify records:
 * the full package path ("gno.land/r/...") or a g1 address. Anything else
 * would be stored, cost a deposit, and never match.
 */
export function normalizeSender(raw: string, func: string): string {
  const s = raw.trim();
  const need = `${func} needs args.sender: a realm path (gno.land/r/...) or a g1 address, as shown in a notice's "from".`;
  if (!s) throw new ToolError(need);
  if (/^g1[0-9a-z]+$/.test(s)) {
    if (!isAddress(s)) throw new ToolError(`"${s}" is not a valid g1 address. ${need}`);
    return s;
  }
  if (!/^(https?:\/\/[^/]+)?\/?(gno\.land\/)?r\//.test(s)) throw new ToolError(`"${s}" is not a realm path or address. ${need}`);
  return normalizePkgPath(s);
}

/** POSIX shell single-quoting, only when needed. */
export function shellQuote(s: string): string {
  return /^[A-Za-z0-9_./:@=-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`;
}

export function action(deps: Deps, args: { func: ActionFunc; args?: { id?: number; sender?: string; count?: number } }): ToolResult {
  const { func } = args;
  if (!ACTIONS.includes(func)) throw new ToolError(`func must be one of ${ACTIONS.join(", ")}`);
  const a = args.args ?? {};
  let params: Record<string, string | number> = {};
  let cliArgs: string[] = [];
  if (func === "Dismiss") {
    if (!Number.isInteger(a.id) || (a.id as number) < 1) throw new ToolError("Dismiss needs args.id, the notice id (a positive integer) from crier_inbox.");
    params = { id: a.id as number };
    cliArgs = [String(a.id)];
  } else if (func === "Mute" || func === "Unmute") {
    const sender = normalizeSender(a.sender ?? "", func);
    params = { sender };
    cliArgs = [sender];
  }
  const count = Math.min(Math.max(Math.floor(a.count ?? 20), 1), 100);
  const gas = ACTION_GAS[func] + (func === "DismissAll" ? count * DISMISS_ALL_GAS_PER_NOTICE : 0);
  const fee = Math.ceil((gas / 1000) * deps.net.gasPricePer1000);
  const url = actionUrl(deps.net, deps.net.crier, func, params);
  const cmd = [
    "gnokey maketx call",
    `-pkgpath ${deps.net.crier}`,
    `-func ${func}`,
    ...cliArgs.map((x) => `-args ${shellQuote(x)}`),
    `-gas-fee ${fee}ugnot -gas-wanted ${gas}`,
    ...(func === "Mute" || func === "Unmute" ? ["-max-deposit 200000ugnot"] : []),
    `-chainid ${deps.net.chainId} -remote ${deps.net.rpc}`,
    "-broadcast YOUR_KEY_NAME",
  ].join(" ");
  const text = [
    `${func}: ${ACTION_WHAT[func]}`,
    `Open and sign in your wallet: ${url}`,
    `Or with gnokey:`,
    `  ${cmd}`,
    "",
    `Fee at the minimum gas price: ${gnot(fee)}. Crier only accepts this call signed directly by the inbox owner, not through another realm.`,
  ].join("\n");
  return { text, data: { func, args: params, ...(func === "DismissAll" ? { sizedFor: count } : {}), actionUrl: url, gnokey: cmd, gasWanted: gas, gasFeeUgnot: fee } };
}

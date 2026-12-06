// Telegram message text. Telegram's HTML mode accepts a few tags and needs
// &, < and > escaped everywhere, plus " inside attribute values.

import {
  actionUrl,
  gnot,
  linkUrl,
  realmName,
  realmUrl,
  refundEstimate,
  shortAddr,
  trustOf,
  type Kind,
  type Network,
  type Notice,
} from "@crier/js";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function link(href: string, text: string): string {
  return `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`;
}

export const KIND_LABEL: Record<Kind, string> = {
  action: "ACTION NEEDED",
  payment: "PAYMENT",
  governance: "GOVERNANCE",
  info: "INFO",
};

/** "questboard, realm by @alice" / "community realm" / "wallet @bob". */
export function senderText(from: string, nameOf: (a: string) => string | undefined = () => undefined): string {
  const t = trustOf(from, nameOf);
  if (t.trust === "wallet") return `wallet ${t.owner ? `@${t.owner}` : shortAddr(from)}`;
  const name = realmName(from);
  if (t.trust === "official") return `${name}, official realm`;
  if (t.trust === "named") return `${name}, realm by @${t.owner}`;
  return `${name}, community realm`;
}

/** One delivered notice, as Telegram HTML. */
export function formatNotice(net: Network, to: string, n: Notice, nameOf?: (a: string) => string | undefined): string {
  const from = n.from.includes("/") ? link(realmUrl(net, n.from), senderText(n.from, nameOf)) : escapeHtml(senderText(n.from, nameOf));
  const lines = [`<b>${KIND_LABEL[n.kind] ?? escapeHtml(String(n.kind).toUpperCase())}</b> · ${from}`, `<b>${escapeHtml(n.title)}</b>`];
  if (n.body) lines.push(escapeHtml(n.body));
  const actions = [];
  if (n.link) actions.push(link(linkUrl(net, n.link), "Open"));
  actions.push(`${link(actionUrl(net, net.crier, "Dismiss", { id: n.id }), "Dismiss")} (${gnot(refundEstimate(n))} deposit back to you)`);
  lines.push("", actions.join(" · "));
  lines.push(`<i>to ${escapeHtml(shortAddr(to))} · notice #${n.id}</i>`);
  return lines.join("\n");
}

/** Reply to /start: the one-time code and the BindChannel link. */
export function formatStart(net: Network, code: string, commitment: string, ttlMin: number): string {
  return [
    "<b>Crier on Telegram</b>",
    "A message here each time a Gno.land realm or wallet leaves a notice for your address.",
    "",
    `1. ${link(actionUrl(net, net.crier, "BindChannel", { commitment }), "Open BindChannel")} and sign it with the wallet whose inbox you want here.`,
    "2. Wait for the confirmation in this chat, about 10 seconds after the transaction lands.",
    "",
    `Your one-time code: <code>${escapeHtml(code)}</code>`,
    `On chain goes only its sha256: <code>${escapeHtml(commitment.slice(0, 16))}…</code>. Your chat id and username never leave this bot. The link works for ${ttlMin} minutes.`,
  ].join("\n");
}

export function formatBound(address: string, name: string | null): string {
  return [
    `Bound to <code>${escapeHtml(address)}</code>${name ? ` (@${escapeHtml(name)})` : ""}.`,
    "New notices for this address will arrive here.",
    "Not your address? Send /stop.",
  ].join("\n");
}

export function formatStopped(net: Network, addresses: string[]): string {
  if (!addresses.length) return "Nothing is bound to this chat. Send /start to bind an address.";
  return [
    `Stopped delivery here for ${addresses.map((a) => `<code>${escapeHtml(shortAddr(a))}</code>`).join(", ")}.`,
    `To clear the hash from your inbox on chain too, sign ${link(actionUrl(net, net.crier, "UnbindChannel"), "UnbindChannel")}.`,
  ].join("\n");
}

export const HELP = [
  "/start: get a link to bind your Gno.land address to this chat",
  "/status: addresses bound here and their unread count",
  "/stop: stop delivery to this chat",
].join("\n");

/** Telegram HTML to plain text, for --dry-run output. */
export function toPlain(html: string): string {
  return html
    .replace(/<a href="([^"]*)">([^<]*)<\/a>/g, (_m, href: string, text: string) => `${text} [${href}]`)
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

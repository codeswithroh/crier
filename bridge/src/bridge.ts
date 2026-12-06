// Routing: Telegram commands in, Crier events in, Telegram messages out.
//
// Invariants, each covered by a test:
// - A chat is bound to an address only after that address signed
//   BindChannel with sha256 of a code this bot gave that chat.
// - A pending code binds at most once.
// - A notice is delivered only while the inbox's channel on chain still
//   equals the commitment the chat bound with. Rebinding elsewhere or
//   UnbindChannel ends delivery even if the bridge missed the event.

import { createHash, randomBytes } from "node:crypto";
import type { Inbox, Network } from "@crier/js";
import type { CrierEvent, EventSource } from "./events.ts";
import { formatBound, formatNotice, formatStart, formatStopped, HELP, escapeHtml } from "./format.ts";
import type { Store } from "./store.ts";
import { BadRequest, ChatGone, type Telegram, type TgUpdate } from "./telegram.ts";

export const CODE_TTL_MS = 30 * 60_000;
/** Codes waiting per chat. A chat sending /start in a loop keeps only its newest. */
export const MAX_PENDING_PER_CHAT = 3;

/** Wait before the next try: base after a success, doubling per failure, at most 5 minutes. */
export function backoff(baseMs: number, fails: number): number {
  return Math.min(baseMs * 2 ** Math.min(fails, 20), Math.max(baseMs, 300_000));
}

/** 16 random bytes, hex. Unguessable, so nobody else can bind a waiting chat. */
export function newCode(): string {
  return randomBytes(16).toString("hex");
}

/** What goes on chain: lowercase hex sha256 of the code. */
export function commitmentOf(code: string): string {
  return createHash("sha256").update(code, "utf8").digest("hex");
}

export interface BridgeDeps {
  net: Network;
  store: Store;
  telegram: Telegram;
  crier: { inbox(address: string): Promise<Inbox> };
  names?: { nameOf(address: string): Promise<string | null>; cachedName(address: string): string | undefined; warm(a: Iterable<string>): Promise<void> };
  now?: () => number;
  code?: () => string;
  log?: (msg: string) => void;
  /** Off only in --dry-run, where no real BindChannel exists yet. */
  requireChannelMatch?: boolean;
  /**
   * Wait between inbox re-reads when the chain looks older than the event
   * (RPC nodes trail each other). Default 2000 ms, 3 re-reads.
   */
  recheckMs?: number;
}

export type Outcome =
  | { event: CrierEvent; action: "bound"; chatId: number }
  | { event: CrierEvent; action: "rebound-elsewhere" | "unbound"; chatId: number }
  | { event: CrierEvent; action: "delivered"; chatId: number; id: number }
  | { event: CrierEvent; action: "skipped"; reason: string }
  | { event: CrierEvent; action: "ignored" };

export class Bridge {
  private readonly now: () => number;
  private readonly code: () => string;
  private readonly log: (msg: string) => void;
  private polling: Promise<Outcome[]> | null = null;

  constructor(readonly d: BridgeDeps) {
    this.now = d.now ?? Date.now;
    this.code = d.code ?? newCode;
    this.log = d.log ?? (() => {});
  }

  private get s() {
    return this.d.store.state;
  }

  /**
   * Returns an error string when Telegram refused the message for good
   * (blocked chat, bad request). Transient errors throw, so the event is
   * retried on the next poll.
   */
  private async send(chatId: number, html: string): Promise<string | null> {
    try {
      await this.d.telegram.sendMessage(chatId, html);
      return null;
    } catch (e) {
      if (e instanceof BadRequest) {
        this.log(`chat ${chatId}: Telegram refused a message (${e.message}); skipping it`);
        return e.message;
      }
      if (!(e instanceof ChatGone)) throw e;
      this.log(`chat ${chatId} is gone (${e.message}); dropping its bindings`);
      for (const [addr, b] of Object.entries(this.s.bindings)) if (b.chatId === chatId) delete this.s.bindings[addr];
      for (const [c, p] of Object.entries(this.s.pending)) if (p.chatId === chatId) delete this.s.pending[c];
      this.d.store.save();
      return e.message;
    }
  }

  private prunePending(): void {
    const cutoff = this.now() - CODE_TTL_MS;
    for (const [c, p] of Object.entries(this.s.pending)) if (p.createdAt < cutoff) delete this.s.pending[c];
  }

  /** Start a binding for a chat. Returns the code and its commitment. */
  async start(chatId: number): Promise<{ code: string; commitment: string }> {
    this.prunePending();
    const code = this.code();
    const commitment = commitmentOf(code);
    const mine = Object.entries(this.s.pending)
      .filter(([, p]) => p.chatId === chatId)
      .sort(([, a], [, b]) => a.createdAt - b.createdAt);
    for (const [c] of mine.slice(0, Math.max(0, mine.length - (MAX_PENDING_PER_CHAT - 1)))) delete this.s.pending[c];
    this.s.pending[commitment] = { chatId, createdAt: this.now() };
    this.d.store.save();
    await this.send(chatId, formatStart(this.d.net, code, commitment, CODE_TTL_MS / 60_000));
    return { code, commitment };
  }

  // ---- Telegram side ----

  async onUpdate(u: TgUpdate): Promise<void> {
    const m = u.message;
    if (!m?.text) return;
    if (m.chat.type !== "private") {
      await this.send(m.chat.id, "Crier delivers to private chats only. Message this bot directly.");
      return;
    }
    const cmd = m.text.trim().split(/\s+/)[0]!.replace(/@.*$/, "").toLowerCase();
    if (cmd === "/start") await this.start(m.chat.id);
    else if (cmd === "/stop") {
      const mine = Object.entries(this.s.bindings).filter(([, b]) => b.chatId === m.chat.id).map(([a]) => a);
      for (const a of mine) delete this.s.bindings[a];
      for (const [c, p] of Object.entries(this.s.pending)) if (p.chatId === m.chat.id) delete this.s.pending[c];
      this.d.store.save();
      await this.send(m.chat.id, formatStopped(this.d.net, mine));
    } else if (cmd === "/status") await this.send(m.chat.id, await this.status(m.chat.id));
    else await this.send(m.chat.id, HELP);
  }

  private async status(chatId: number): Promise<string> {
    const mine = Object.entries(this.s.bindings).filter(([, b]) => b.chatId === chatId);
    if (!mine.length) return "Nothing bound here yet. Send /start.";
    const lines = await Promise.all(
      mine.map(async ([addr]) => {
        const ib = await this.d.crier.inbox(addr).catch(() => null);
        return `<code>${escapeHtml(addr)}</code>: ${ib ? `${ib.unread} unread` : "inbox read failed"}`;
      }),
    );
    return lines.join("\n");
  }

  // ---- chain side ----

  async onEvents(events: CrierEvent[]): Promise<Outcome[]> {
    const out: Outcome[] = [];
    for (const e of events) out.push(await this.route(e));
    return out;
  }

  async route(e: CrierEvent): Promise<Outcome> {
    const a = e.attrs;
    if (e.type === "ChannelBound" && a.who && a.commitment) {
      const pend = this.s.pending[a.commitment];
      const prev = this.s.bindings[a.who];
      if (pend) {
        delete this.s.pending[a.commitment];
        this.s.bindings[a.who] = { chatId: pend.chatId, commitment: a.commitment, since: e.height };
        this.d.store.save();
        if (prev && prev.chatId !== pend.chatId) await this.send(prev.chatId, `Delivery for <code>${escapeHtml(a.who)}</code> moved to another chat.`);
        const name = (await this.d.names?.nameOf(a.who).catch(() => null)) ?? null;
        await this.send(pend.chatId, formatBound(a.who, name));
        return { event: e, action: "bound", chatId: pend.chatId };
      }
      if (prev && prev.commitment !== a.commitment) {
        // The address bound a channel this bot never issued: another bot or chat.
        delete this.s.bindings[a.who];
        this.d.store.save();
        await this.send(prev.chatId, `<code>${escapeHtml(a.who)}</code> bound a different channel on chain. Delivery here stopped.`);
        return { event: e, action: "rebound-elsewhere", chatId: prev.chatId };
      }
      return { event: e, action: "ignored" };
    }
    if (e.type === "ChannelUnbound" && a.who) {
      const prev = this.s.bindings[a.who];
      if (!prev) return { event: e, action: "ignored" };
      delete this.s.bindings[a.who];
      this.d.store.save();
      await this.send(prev.chatId, `<code>${escapeHtml(a.who)}</code> called UnbindChannel. Delivery here stopped.`);
      return { event: e, action: "unbound", chatId: prev.chatId };
    }
    if (e.type === "Noticed" && a.to && a.id) {
      const b = this.s.bindings[a.to];
      if (!b) return { event: e, action: "ignored" };
      const id = Number(a.id);
      const matches = (x: Inbox) => this.d.requireChannelMatch === false || x.channel === b.commitment;
      // A node that has not reached the event's block yet shows neither the
      // notice nor, right after a bind, the channel. Re-read before deciding
      // the notice was dismissed or the address unbound.
      let ib = await this.d.crier.inbox(a.to);
      for (let i = 0; i < 3 && !(matches(ib) && ib.notices.some((x) => x.id === id)); i++) {
        await new Promise((r) => setTimeout(r, this.d.recheckMs ?? 2000));
        ib = await this.d.crier.inbox(a.to);
      }
      if (!matches(ib)) {
        delete this.s.bindings[a.to];
        this.d.store.save();
        await this.send(b.chatId, `<code>${escapeHtml(a.to)}</code> no longer points at this chat on chain. Delivery here stopped.`);
        return { event: e, action: "skipped", reason: "channel on chain no longer matches" };
      }
      const n = ib.notices.find((x) => x.id === id);
      if (!n) return { event: e, action: "skipped", reason: "already dismissed" };
      const owners = n.from.includes("/") ? [n.from.split("/")[2] ?? ""] : [n.from];
      await this.d.names?.warm(owners).catch(() => {});
      const refused = await this.send(b.chatId, formatNotice(this.d.net, a.to, n, (x) => this.d.names?.cachedName(x)));
      if (refused) return { event: e, action: "skipped", reason: `Telegram refused it: ${refused}` };
      return { event: e, action: "delivered", chatId: b.chatId, id };
    }
    return { event: e, action: "ignored" };
  }

  /**
   * Read events after the cursor, route them, then advance the cursor.
   * Concurrent calls share one run, so the websocket nudge and the timer
   * never process the same page twice.
   */
  poll(source: EventSource): Promise<Outcome[]> {
    // A caller that joins a run in progress waits for it but gets [], so
    // each outcome is reported once.
    if (this.polling) return this.polling.then(() => []);
    this.polling = (async () => {
      try {
        if (!this.s.cursor) {
          this.s.cursor = await source.latestHeight();
          this.d.store.save();
          this.log(`starting at block ${this.s.cursor}`);
          return [];
        }
        this.prunePending();
        const all: Outcome[] = [];
        for (let i = 0; i < 20; i++) {
          const { events, cursor } = await source.since(this.s.cursor);
          let seen = 0; // events at done.height met in this page
          for (const e of events) {
            const done = this.s.done;
            if (done && e.height === done.height && seen < done.count) {
              seen++; // handled before a failure on an earlier run
              continue;
            }
            all.push(await this.route(e));
            // Progress is saved per event, so a failure later in the page
            // retries from the failed event, not from the top of the page.
            if (done && done.height === e.height) done.count++;
            else this.s.done = { height: e.height, count: 1 };
            seen++;
            this.s.cursor = Math.max(this.s.cursor, e.height - 1);
            this.d.store.save();
          }
          const moved = cursor !== this.s.cursor;
          this.s.cursor = Math.max(this.s.cursor, cursor);
          if (this.s.done && this.s.done.height <= this.s.cursor) delete this.s.done;
          this.d.store.save();
          if (!moved || !events.length) break;
        }
        return all;
      } finally {
        this.polling = null;
      }
    })();
    return this.polling;
  }
}

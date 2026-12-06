import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gnot, ONYX, refundEstimate, type Inbox, type Notice } from "@crier/js";
import { backoff, Bridge, commitmentOf, CODE_TTL_MS } from "../src/bridge.ts";
import { crierEventsOf, IndexerSource, pageCursor, type CrierEvent, type EventSource } from "../src/events.ts";
import { escapeHtml, formatNotice, formatStart, senderText, toPlain } from "../src/format.ts";
import { FileStore, MemoryStore } from "../src/store.ts";
import { BadRequest, ChatGone, type Telegram } from "../src/telegram.ts";

const ME = "g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p";
const OTHER = "g1manfred47kzduec920z88wfr64ylksmdcedlf5";
const DEV = "g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn";
const QUEST = `gno.land/r/${DEV}/questboard`;
const CHAT = 42;

const notice = (over: Partial<Notice> = {}): Notice => ({
  id: 7,
  height: 100,
  kind: "payment",
  from: QUEST,
  fromCode: true,
  title: 'You were paid 2 GNOT for "Docs <v2>"',
  body: "Approved & paid.",
  link: `/r/${DEV}/questboard:q/4`,
  ...over,
});

class FakeTelegram implements Telegram {
  sent: { chatId: number; html: string }[] = [];
  gone = new Set<number>();
  async getUpdates() {
    return [];
  }
  async sendMessage(chatId: number, html: string) {
    if (this.gone.has(chatId)) throw new ChatGone("Forbidden: bot was blocked by the user");
    this.sent.push({ chatId, html });
  }
  last() {
    return this.sent[this.sent.length - 1]!;
  }
}

/** Chain state the bridge reads: per-address channel and notices. */
class FakeChain {
  inboxes = new Map<string, Inbox>();
  set(address: string, channel: string, notices: Notice[] = []) {
    this.inboxes.set(address, { address, unread: notices.length, received: notices.length, cleared: 0, channel, muted: [], notices });
  }
  async inbox(address: string): Promise<Inbox> {
    return this.inboxes.get(address) ?? { address, unread: 0, received: 0, cleared: 0, channel: "", muted: [], notices: [] };
  }
}

function setup(codes = ["code-a", "code-b", "code-c"]) {
  const store = new MemoryStore();
  const telegram = new FakeTelegram();
  const chain = new FakeChain();
  let now = 1_000_000;
  const bridge = new Bridge({
    net: ONYX,
    store,
    telegram,
    crier: chain,
    now: () => now,
    code: () => codes.shift()!,
    recheckMs: 0,
    names: { nameOf: async () => null, cachedName: (a) => (a === DEV ? "crierdev" : undefined), warm: async () => {} },
  });
  return { store, telegram, chain, bridge, tick: (ms: number) => (now += ms) };
}

const ev = (type: string, attrs: Record<string, string>, height = 200): CrierEvent => ({ type, attrs, height, hash: `h${height}` });

describe("commitment", () => {
  it("is lowercase hex sha256 of the code, as BindChannel requires", () => {
    // sha256("abc") from FIPS 180-2
    expect(commitmentOf("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(commitmentOf("x")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("binds the chat whose code was signed, once", async () => {
    const { bridge, store, telegram } = setup();
    await bridge.start(CHAT);
    await bridge.start(99); // another chat waiting with code-b
    const c = commitmentOf("code-a");
    expect(telegram.sent[0]!.html).toContain(`commitment=${c}`);
    expect(telegram.sent[0]!.html).toContain("code-a");

    const r = await bridge.route(ev("ChannelBound", { who: ME, commitment: c }));
    expect(r).toMatchObject({ action: "bound", chatId: CHAT });
    expect(store.state.bindings[ME]).toMatchObject({ chatId: CHAT, commitment: c });
    expect(telegram.last()).toMatchObject({ chatId: CHAT });
    expect(telegram.last().html).toContain(`Bound to <code>${ME}</code>`);

    // The same commitment bound again by someone else does nothing: the code is spent.
    const again = await bridge.route(ev("ChannelBound", { who: OTHER, commitment: c }));
    expect(again.action).toBe("ignored");
    expect(store.state.bindings[OTHER]).toBeUndefined();
    expect(Object.keys(store.state.pending)).toEqual([commitmentOf("code-b")]);
  });

  it("ignores commitments it never issued", async () => {
    const { bridge, store } = setup();
    await bridge.start(CHAT);
    const r = await bridge.route(ev("ChannelBound", { who: ME, commitment: commitmentOf("guess") }));
    expect(r.action).toBe("ignored");
    expect(store.state.bindings).toEqual({});
  });

  it("expires codes after the TTL", async () => {
    const { bridge, store, tick } = setup();
    await bridge.start(CHAT);
    tick(CODE_TTL_MS + 1);
    await bridge.start(99); // prunes
    const r = await bridge.route(ev("ChannelBound", { who: ME, commitment: commitmentOf("code-a") }));
    expect(r.action).toBe("ignored");
    expect(store.state.pending[commitmentOf("code-a")]).toBeUndefined();
  });
});

describe("routing", () => {
  async function bound() {
    const s = setup();
    await s.bridge.start(CHAT);
    const c = commitmentOf("code-a");
    await s.bridge.route(ev("ChannelBound", { who: ME, commitment: c }));
    s.chain.set(ME, c, [notice()]);
    s.telegram.sent = [];
    return { ...s, c };
  }

  it("delivers a Noticed event for a bound address", async () => {
    const { bridge, telegram } = await bound();
    const r = await bridge.route(ev("Noticed", { id: "7", to: ME, from: QUEST, kind: "payment" }));
    expect(r).toMatchObject({ action: "delivered", chatId: CHAT, id: 7 });
    expect(telegram.sent).toHaveLength(1);
    expect(telegram.last().html).toContain("<b>PAYMENT</b>");
    expect(telegram.last().html).toContain("questboard, realm by @crierdev");
  });

  it("ignores notices for addresses nobody bound", async () => {
    const { bridge, telegram } = await bound();
    const r = await bridge.route(ev("Noticed", { id: "1", to: OTHER, from: QUEST, kind: "info" }));
    expect(r.action).toBe("ignored");
    expect(telegram.sent).toHaveLength(0);
  });

  it("skips notices dismissed before delivery", async () => {
    const { bridge, telegram } = await bound();
    const r = await bridge.route(ev("Noticed", { id: "8", to: ME, from: QUEST, kind: "info" }));
    expect(r).toMatchObject({ action: "skipped", reason: "already dismissed" });
    expect(telegram.sent).toHaveLength(0);
  });

  it("stops when the channel on chain no longer matches, even with no event", async () => {
    const { bridge, chain, store, telegram } = await bound();
    chain.set(ME, "", [notice()]); // UnbindChannel the bridge never saw
    const r = await bridge.route(ev("Noticed", { id: "7", to: ME, from: QUEST, kind: "payment" }));
    expect(r.action).toBe("skipped");
    expect(store.state.bindings[ME]).toBeUndefined();
    expect(telegram.last().html).toContain("no longer points at this chat");
    expect(telegram.sent.some((m) => m.html.includes("PAYMENT"))).toBe(false);
  });

  it("ChannelUnbound ends delivery", async () => {
    const { bridge, store, telegram } = await bound();
    expect((await bridge.route(ev("ChannelUnbound", { who: ME }))).action).toBe("unbound");
    expect(store.state.bindings[ME]).toBeUndefined();
    expect(telegram.last().html).toContain("UnbindChannel");
    expect((await bridge.route(ev("Noticed", { id: "7", to: ME, from: QUEST, kind: "payment" }))).action).toBe("ignored");
  });

  it("a ChannelBound with a foreign commitment ends delivery here", async () => {
    const { bridge, store } = await bound();
    const r = await bridge.route(ev("ChannelBound", { who: ME, commitment: commitmentOf("other-bot") }));
    expect(r).toMatchObject({ action: "rebound-elsewhere", chatId: CHAT });
    expect(store.state.bindings[ME]).toBeUndefined();
  });

  it("rebinding to a new chat of this bot moves delivery", async () => {
    const { bridge, store, telegram } = await bound();
    await bridge.start(77);
    await bridge.route(ev("ChannelBound", { who: ME, commitment: commitmentOf("code-b") }));
    expect(store.state.bindings[ME]!.chatId).toBe(77);
    expect(telegram.sent.find((m) => m.chatId === CHAT)!.html).toContain("moved to another chat");
  });

  it("drops bindings of a chat that blocked the bot", async () => {
    const { bridge, store, telegram } = await bound();
    telegram.gone.add(CHAT);
    await bridge.route(ev("Noticed", { id: "7", to: ME, from: QUEST, kind: "payment" }));
    expect(store.state.bindings[ME]).toBeUndefined();
  });

  it("handles commands", async () => {
    const { bridge, store, telegram } = await bound();
    const msg = (text: string, type = "private") => ({ update_id: 1, message: { message_id: 1, chat: { id: CHAT, type }, text } });
    await bridge.onUpdate(msg("/status"));
    expect(telegram.last().html).toContain("1 unread");
    await bridge.onUpdate(msg("/stop"));
    expect(store.state.bindings).toEqual({});
    expect(telegram.last().html).toContain("func=UnbindChannel");
    await bridge.onUpdate(msg("hello"));
    expect(telegram.last().html).toContain("/start");
    await bridge.onUpdate(msg("/start", "group"));
    expect(telegram.last().html).toContain("private chats only");
    expect(Object.keys(store.state.pending)).toHaveLength(0);
  });
});

describe("formatting", () => {
  it("escapes HTML in every chain-supplied field", () => {
    expect(escapeHtml(`<b>"x" & y</b>`)).toBe("&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;");
    const html = formatNotice(ONYX, ME, notice({ title: "<script>", body: "a & b <i>", link: `/r/x:"><b>` }));
    expect(html).toContain("<b>&lt;script&gt;</b>");
    expect(html).toContain("a &amp; b &lt;i&gt;");
    expect(html).toContain(`href="${ONYX.gnoweb}/r/x:&quot;&gt;&lt;b&gt;"`);
    // Only the tags we put there remain.
    const tags = html.match(/<\/?[a-z]+/g)!.map((t) => t.replace(/[</]/g, ""));
    expect(new Set(tags)).toEqual(new Set(["b", "a", "i"]));
  });

  it("formats a notice with kind, sender trust, links and refund", () => {
    const html = formatNotice(ONYX, ME, notice(), (a) => (a === DEV ? "crierdev" : undefined));
    expect(toPlain(html)).toBe(
      [
        `PAYMENT · questboard, realm by @crierdev [${ONYX.gnoweb}/r/${DEV}/questboard]`,
        `You were paid 2 GNOT for "Docs <v2>"`,
        "Approved & paid.",
        "",
        `Open [${ONYX.gnoweb}/r/${DEV}/questboard:q/4] · Dismiss [${ONYX.gnoweb}/r/${DEV}/crier/v3$help&func=Dismiss&id=7] (${gnot(refundEstimate(notice()))} deposit back to you)`,
        "to g12q2a…rd2p · notice #7",
      ].join("\n"),
    );
  });

  it("labels each trust level", () => {
    expect(senderText("gno.land/r/gnoland/home")).toBe("home, official realm");
    expect(senderText(QUEST)).toBe("questboard, community realm");
    expect(senderText("gno.land/r/alice/game/v2")).toBe("game v2, realm by @alice");
    expect(senderText(DEV)).toBe("wallet g1ck7n…qjtn");
    expect(senderText(DEV, () => "crierdev")).toBe("wallet @crierdev");
  });

  it("the /start reply carries the commitment, not the chat id", () => {
    const html = formatStart(ONYX, "c0de", commitmentOf("c0de"), 30);
    expect(html).toContain(`func=BindChannel&amp;commitment=${commitmentOf("c0de")}`);
    expect(html).toContain("only its sha256");
  });
});

describe("cursor", () => {
  it("stops one block short when a page is full", () => {
    const tx = (h: number) => ({ block_height: h });
    expect(pageCursor([tx(5), tx(6)], 10, 4, 50)).toEqual({ keep: 2, cursor: 50 });
    expect(pageCursor([tx(5), tx(6), tx(6)], 3, 4, 50)).toEqual({ keep: 1, cursor: 5 });
    expect(pageCursor([tx(6), tx(6), tx(6)], 3, 4, 50)).toEqual({ keep: 3, cursor: 6 });
    expect(pageCursor([], 3, 60, 50)).toEqual({ keep: 0, cursor: 60 });
  });

  it("extracts only Crier events, in order", () => {
    const out = crierEventsOf(
      {
        hash: "H",
        block_height: 9,
        response: {
          events: [
            { __typename: "GnoEvent", type: "Noticed", pkg_path: ONYX.crier, attrs: [{ key: "to", value: ME }] },
            { __typename: "GnoEvent", type: "Other", pkg_path: "gno.land/r/x", attrs: [] },
            { __typename: "StorageDepositEvent" },
            null,
          ],
        },
      },
      ONYX.crier,
    );
    expect(out).toEqual([{ type: "Noticed", attrs: { to: ME }, height: 9, hash: "H" }]);
  });

  it("persists through a restart and resumes from it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "crier-bridge-"));
    const pages: Record<number, { events: CrierEvent[]; cursor: number }> = {
      1000: { events: [ev("Noticed", { id: "7", to: ME, from: QUEST, kind: "payment" }, 1001)], cursor: 1010 },
      1010: { events: [], cursor: 1010 },
    };
    const asked: number[] = [];
    const source: EventSource = {
      latestHeight: async () => 1000,
      since: async (c) => (asked.push(c), pages[c] ?? { events: [], cursor: c }),
    };
    const telegram = new FakeTelegram();
    const chain = new FakeChain();
    const mk = () => new Bridge({ net: ONYX, store: new FileStore(dir), telegram, crier: chain, code: () => "code-a" });

    // First run: no state, so it starts at the indexer's latest height and replays nothing.
    let b = mk();
    expect(await b.poll(source)).toEqual([]);
    expect(JSON.parse(readFileSync(join(dir, "state.json"), "utf8")).cursor).toBe(1000);

    // Bind, persist, restart.
    await b.start(CHAT);
    await b.route(ev("ChannelBound", { who: ME, commitment: commitmentOf("code-a") }));
    chain.set(ME, commitmentOf("code-a"), [notice()]);
    b = mk();
    const out = await b.poll(source);
    expect(out.map((o) => o.action)).toEqual(["delivered"]);
    expect(asked).toEqual([1000, 1010]);
    expect(new FileStore(dir).state).toMatchObject({ cursor: 1010, bindings: { [ME]: { chatId: CHAT } } });
  });

  it("joined polls report outcomes once", async () => {
    const { bridge, store } = setup();
    store.state.cursor = 5;
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const source: EventSource = {
      latestHeight: async () => 5,
      since: async (c) => (await gate, c < 6 ? { events: [ev("Noticed", { id: "1", to: OTHER }, 6)], cursor: 6 } : { events: [], cursor: c }),
    };
    const a = bridge.poll(source);
    const b = bridge.poll(source);
    release();
    expect(await a).toHaveLength(1);
    expect(await b).toEqual([]); // joined the run, so the outcome is not reported twice
    expect(store.state.cursor).toBe(6);
  });

  it("refuses to start on a corrupt state file instead of resetting bindings", () => {
    const dir = mkdtempSync(join(tmpdir(), "crier-bridge-"));
    writeFileSync(join(dir, "state.json"), "{not json");
    expect(() => new FileStore(dir)).toThrow(/cannot read/);
  });
});

describe("failures mid-page", () => {
  const ME2 = OTHER;
  const c2 = commitmentOf("code-b");

  async function twoBound() {
    const s = setup();
    await s.bridge.start(CHAT);
    await s.bridge.start(77);
    await s.bridge.route(ev("ChannelBound", { who: ME, commitment: commitmentOf("code-a") }));
    await s.bridge.route(ev("ChannelBound", { who: ME2, commitment: c2 }));
    s.chain.set(ME, commitmentOf("code-a"), [notice({ id: 7 })]);
    s.chain.set(ME2, c2, [notice({ id: 8 })]);
    s.telegram.sent = [];
    s.store.state.cursor = 199;
    // One page: #7 for ME at 200, #8 for ME2 at 201.
    const source: EventSource = {
      latestHeight: async () => 300,
      since: async (c) => {
        const all = [ev("Noticed", { id: "7", to: ME }, 200), ev("Noticed", { id: "8", to: ME2 }, 201)];
        const events = all.filter((e) => e.height > c);
        return { events, cursor: events.length ? 300 : c };
      },
    };
    return { ...s, source };
  }

  it("a failure after a delivery does not deliver it again on the retry", async () => {
    const { bridge, chain, telegram, source } = await twoBound();
    const real = chain.inbox.bind(chain);
    let fail = true;
    chain.inbox = async (a: string) => {
      if (a === ME2 && fail) throw new Error("rpc: unexpected node");
      return real(a);
    };
    await expect(bridge.poll(source)).rejects.toThrow(/unexpected node/);
    fail = false;
    await bridge.poll(source);
    const sevens = telegram.sent.filter((m) => m.html.includes("notice #7"));
    const eights = telegram.sent.filter((m) => m.html.includes("notice #8"));
    expect(sevens).toHaveLength(1);
    expect(eights).toHaveLength(1);
  });

  it("two events in one block: a retry resumes after the one already handled", async () => {
    const s = setup();
    await s.bridge.start(CHAT);
    await s.bridge.route(ev("ChannelBound", { who: ME, commitment: commitmentOf("code-a") }));
    s.chain.set(ME, commitmentOf("code-a"), [notice({ id: 7 }), notice({ id: 8 })]);
    s.telegram.sent = [];
    s.store.state.cursor = 199;
    const source: EventSource = {
      latestHeight: async () => 300,
      since: async (c) => {
        const all = [ev("Noticed", { id: "7", to: ME }, 200), ev("Noticed", { id: "8", to: ME }, 200)];
        const events = all.filter((e) => e.height > c);
        return { events, cursor: events.length ? 300 : c };
      },
    };
    let n = 0;
    const send = s.telegram.sendMessage.bind(s.telegram);
    s.telegram.sendMessage = async (id, html) => {
      if (n++ === 1) throw new Error("telegram sendMessage: 502 Bad Gateway");
      return send(id, html);
    };
    await expect(s.bridge.poll(source)).rejects.toThrow(/502/);
    await s.bridge.poll(source);
    expect(s.telegram.sent.map((m) => m.html.match(/notice #(\d+)/)![1])).toEqual(["7", "8"]);
    expect(s.store.state.cursor).toBe(300);
  });

  it("a message Telegram refuses is skipped, not retried forever", async () => {
    const { bridge, telegram, store, source } = await twoBound();
    const send = telegram.sendMessage.bind(telegram);
    telegram.sendMessage = async (id, html) => {
      if (html.includes("notice #7")) throw new BadRequest("Bad Request: can't parse entities");
      return send(id, html);
    };
    const out = await bridge.poll(source);
    expect(out[0]).toMatchObject({ action: "skipped" });
    expect(out[1]).toMatchObject({ action: "delivered", id: 8 });
    expect(store.state.cursor).toBe(300);
  });

  it("keeps at most 3 pending codes per chat", async () => {
    const { bridge, store } = setup(["c1", "c2", "c3", "c4", "c5"]);
    for (let i = 0; i < 5; i++) await bridge.start(CHAT);
    expect(Object.keys(store.state.pending).sort()).toEqual(["c3", "c4", "c5"].map(commitmentOf).sort());
  });
});

describe("IndexerSource", () => {
  it("reads a block whole when it alone has more Crier txs than a page", async () => {
    // Block 10 holds 3 Crier txs; the page limit is 2.
    const txs = [10, 10, 10, 11].map((h, i) => ({
      hash: `T${i}`,
      block_height: h,
      response: { events: [{ __typename: "GnoEvent", type: "Noticed", pkg_path: ONYX.crier, attrs: [{ key: "id", value: String(i) }] }] },
    }));
    const f = (async (_url: string, init: RequestInit) => {
      const { query, variables } = JSON.parse(String(init.body));
      if (query.includes("latestBlockHeight")) return Response.json({ data: { latestBlockHeight: 20 } });
      const bh = variables.w.block_height;
      const hits = txs.filter((t) => (bh.gt === undefined || t.block_height > bh.gt) && (bh.lt === undefined || t.block_height < bh.lt) && (bh.eq === undefined || t.block_height === bh.eq));
      return Response.json({ data: { getTransactions: hits.slice(0, variables.l) } });
    }) as unknown as typeof fetch;
    const src = new IndexerSource(ONYX, 2, f);
    const seen: string[] = [];
    let cursor = 5;
    for (let i = 0; i < 5; i++) {
      const page = await src.since(cursor);
      seen.push(...page.events.map((e) => e.attrs.id!));
      if (page.cursor === cursor) break;
      cursor = page.cursor;
    }
    expect(seen).toEqual(["0", "1", "2", "3"]);
    expect(cursor).toBe(20);
  });
});

describe("backoff", () => {
  it("doubles per failure and caps at 5 minutes", () => {
    expect([0, 1, 2, 3].map((f) => backoff(5000, f))).toEqual([5000, 10000, 20000, 40000]);
    expect(backoff(5000, 50)).toBe(300_000);
  });
});

describe("lagging RPC nodes", () => {
  // RPC nodes behind a load balancer trail each other by a few blocks, so the
  // first read after an event can predate it.
  async function boundWithStaleFirstRead(stale: Inbox) {
    const s = setup();
    await s.bridge.start(CHAT);
    const c = commitmentOf("code-a");
    await s.bridge.route(ev("ChannelBound", { who: ME, commitment: c }));
    s.chain.set(ME, c, [notice()]);
    const real = s.chain.inbox.bind(s.chain);
    let reads = 0;
    s.chain.inbox = async (a: string) => (reads++ === 0 ? stale : real(a));
    s.telegram.sent = [];
    return s;
  }

  it("a stale read without the new channel does not unbind a fresh binding", async () => {
    const s = await boundWithStaleFirstRead({ address: ME, unread: 0, received: 0, cleared: 0, channel: "", muted: [], notices: [] });
    const r = await s.bridge.route(ev("Noticed", { id: "7", to: ME }));
    expect(r).toMatchObject({ action: "delivered", id: 7 });
    expect(s.store.state.bindings[ME]).toBeDefined();
  });

  it("a stale read without the new notice does not skip it as dismissed", async () => {
    const s = await boundWithStaleFirstRead({ address: ME, unread: 0, received: 0, cleared: 0, channel: commitmentOf("code-a"), muted: [], notices: [] });
    const r = await s.bridge.route(ev("Noticed", { id: "7", to: ME }));
    expect(r).toMatchObject({ action: "delivered", id: 7 });
  });
});

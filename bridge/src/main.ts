// Crier -> Telegram bridge.
//
//   TELEGRAM_BOT_TOKEN=... tsx src/main.ts          run the bot
//   tsx src/main.ts --dry-run --address g1...        no Telegram; print what would be sent
//
// Env: TELEGRAM_BOT_TOKEN (not needed for --dry-run), CRIER_DATA_DIR
// (default bridge/.data), POLL_MS (default 5000).

import { Crier, GnoRpc, isAddress, Names, networkFor } from "@crier/js";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { backoff, Bridge, type Outcome } from "./bridge.ts";
import { IndexerSource } from "./events.ts";
import { toPlain } from "./format.ts";
import { FileStore, MemoryStore } from "./store.ts";
import { BotApi, TokenRejected, type Telegram } from "./telegram.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (m: string) => console.error(`[${new Date().toISOString().slice(11, 19)}] ${m}`);

const { values: opt } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    address: { type: "string" },
    since: { type: "string", default: "20000" },
    follow: { type: "boolean", default: false },
    html: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (opt.help) {
  console.log(`crier bridge

  TELEGRAM_BOT_TOKEN=123:abc pnpm --filter @crier/bridge start
  pnpm --filter @crier/bridge start -- --dry-run --address g1... [--since 20000] [--follow] [--html]

  --dry-run   no Telegram. Prints the /start reply, then routes the last --since
              blocks of Crier events as if --address were bound to a chat.
  --follow    keep polling after the replay (dry-run). Signing the printed
              BindChannel link shows the bind confirmation here.
  --html      print raw Telegram HTML instead of plain text.`);
  process.exit(0);
}

const net = networkFor(process.env.CRIER_NETWORK); // "mainnet" (default) or "onyx"
const rpc = new GnoRpc(net);
const crier = new Crier(rpc);
const names = new Names(rpc);
const source = new IndexerSource(net);
const pollMs = Number(process.env.POLL_MS ?? 5000);

if (opt["dry-run"]) await dryRun();
else await serve();

async function dryRun() {
  const address = opt.address ?? "";
  if (!isAddress(address)) {
    console.error("--dry-run needs --address g1...");
    process.exit(2);
  }
  const DRY_CHAT = 1;
  const print = (title: string, html: string) => {
    console.log(`\n--- ${title} ---`);
    console.log(opt.html ? html : toPlain(html));
  };
  const telegram: Telegram = {
    getUpdates: async () => [],
    sendMessage: async (chatId, html) => print(`to chat ${chatId}`, html),
  };
  const store = new MemoryStore();
  const bridge = new Bridge({ net, store, telegram, crier, names, log, requireChannelMatch: false });

  console.log(`Crier bridge dry run on ${net.chainId}. Nothing is sent to Telegram.`);
  console.log(`Realm ${net.crier}`);

  // What a user gets after /start. Its commitment stays pending, so with
  // --follow a real BindChannel for it binds this dry-run chat.
  const { commitment } = await bridge.start(DRY_CHAT);

  const ib = await crier.inbox(address);
  console.log(`\nInbox ${address}: ${ib.unread} unread. Channel on chain: ${ib.channel ? `bound (${ib.channel.slice(0, 16)}…)` : "none"}.`);

  // Pretend the address is bound to the dry-run chat, then replay history.
  store.state.bindings[address] = { chatId: DRY_CHAT, commitment: ib.channel || commitment, since: 0 };
  const latest = await source.latestHeight();
  store.state.cursor = Math.max(1, latest - Number(opt.since));
  console.log(`Replaying Crier events from block ${store.state.cursor} to ${latest} as if ${address} were bound to chat ${DRY_CHAT}.`);
  report(await bridge.poll(source), address);

  if (!opt.follow) return;
  console.log(`\nFollowing new blocks every ${pollMs / 1000}s. Ctrl-C to stop.`);
  const tick = () => bridge.poll(source).then((o) => report(o, address), (e) => log(`poll: ${(e as Error).message}`));
  source.watch(() => void tick(), log);
  let fails = 0;
  for (;;) {
    await sleep(backoff(pollMs, fails));
    fails = (await bridge.poll(source).then((o) => (report(o, address), true), (e) => (log(`poll: ${(e as Error).message}`), false))) ? 0 : fails + 1;
  }
}

function report(outcomes: Outcome[], address: string) {
  for (const o of outcomes) {
    const e = o.event;
    const mine = e.attrs.to === address || e.attrs.who === address || o.action === "bound";
    if (!mine) continue;
    const what = `${e.type}${e.attrs.id ? ` #${e.attrs.id}` : ""}`;
    const detail = o.action === "skipped" ? `skipped: ${o.reason}` : o.action;
    console.log(`[block ${e.height}] ${what} -> ${detail}`);
  }
}

async function serve() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN is not set. Get one from @BotFather, or run with --dry-run --address g1...");
    process.exit(2);
  }
  const dataDir = process.env.CRIER_DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "..", ".data");
  const store = new FileStore(dataDir);
  const telegram = new BotApi(token);
  const bridge = new Bridge({ net, store, telegram, crier, names, log });
  log(`state in ${store.file}: ${Object.keys(store.state.bindings).length} bindings, cursor ${store.state.cursor || "unset"}`);

  const logOutcomes = (os: Outcome[]) => {
    for (const o of os) if (o.action !== "ignored") log(`${o.event.type} @${o.event.height} -> ${o.action}${o.action === "skipped" ? ` (${o.reason})` : ""}`);
  };
  const tick = () =>
    bridge.poll(source).then(
      (os) => (logOutcomes(os), true),
      (e) => (log(`poll: ${(e as Error).message}`), false),
    );

  // Chain side: timer plus websocket nudges. Failed polls back off.
  source.watch(() => void tick(), log);
  void (async () => {
    let fails = 0;
    for (;;) {
      fails = (await tick()) ? 0 : fails + 1;
      if (fails) log(`next poll in ${backoff(pollMs, fails) / 1000}s`);
      await sleep(backoff(pollMs, fails));
    }
  })();

  // Telegram side: long polling.
  let tgFails = 0;
  for (;;) {
    try {
      const updates = await telegram.getUpdates(store.state.tgOffset, 25);
      tgFails = 0;
      for (const u of updates) {
        await bridge.onUpdate(u).catch((e) => log(`update ${u.update_id}: ${(e as Error).message}`));
        store.state.tgOffset = u.update_id + 1;
        store.save();
      }
    } catch (e) {
      if (e instanceof TokenRejected) {
        log(`${e.message}. Check the token from @BotFather.`);
        process.exit(2);
      }
      tgFails++;
      log(`getUpdates: ${(e as Error).message}`);
      await sleep(backoff(5000, tgFails));
      continue;
    }
  }
}

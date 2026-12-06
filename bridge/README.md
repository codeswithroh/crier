# Crier Telegram bridge

Sends a Telegram message each time a realm or wallet leaves a Crier notice for your address. Each message has the kind, title, body, who sent it (official realm, realm by @name, community realm or wallet), an Open link and a Dismiss link that shows the deposit you get back.

## Binding in 3 steps

1. Send `/start` to the bot. It replies with a one-time code and a gnoweb link to `crier/v3` `BindChannel`, prefilled with `sha256(code)`.
2. Open the link and sign it with the wallet whose inbox you want in this chat.
3. The bridge sees the `ChannelBound(who, commitment)` event on the tx-indexer, matches the commitment to your code, and replies "Bound to g1…". From then on every `Noticed` event for that address becomes a message.

`/status` shows bound addresses and their unread count. `/stop` ends delivery here and links to `UnbindChannel`, which clears the hash on chain.

## What goes on chain

Only `sha256(code)`: 64 hex characters in your inbox's `channel` field. No chat id, no username, no phone number. The mapping from chat to address lives in one JSON file on the machine running the bridge (`bridge/.data/state.json`, gitignored).

The code is 16 random bytes, so nobody can guess a commitment and bind a chat that is waiting. Each code binds once and expires after 30 minutes. The confirmation shows the bound address, so if someone else signed your commitment first you see it and can `/stop`.

## Rules the bridge keeps

- A notice is delivered only while the inbox's `channel` on chain still equals the commitment that chat bound with. The bridge checks this on every delivery, so `UnbindChannel` or binding another bot stops delivery even if the bridge missed that event.
- One chat per address, because the realm stores one channel per inbox. Binding again from another chat moves delivery and tells the old chat.
- A notice dismissed before the bridge saw it is skipped, not delivered. RPC nodes trail each other by a few blocks, so before calling a notice dismissed or an address unbound, the bridge re-reads the inbox up to 3 times, 2 s apart.
- If a chat blocks the bot, its bindings are dropped.

Each rule has a test in `test/bridge.test.ts`.

## Run it

```sh
# without Telegram: prints the /start reply, then replays the last 20000 blocks
# of Crier events as if the address were bound to a chat
pnpm --filter @crier/bridge start --dry-run --address g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p

# keep watching; sign the printed BindChannel link and the bind confirmation appears
pnpm --filter @crier/bridge start --dry-run --address g1... --follow

# the real bot (token from @BotFather)
TELEGRAM_BOT_TOKEN=123:abc pnpm --filter @crier/bridge start
```

| Env | Default | |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | none | Required unless `--dry-run`. |
| `CRIER_DATA_DIR` | `bridge/.data` | Where `state.json` lives: cursor, Telegram offset, pending codes, bindings. |
| `POLL_MS` | 5000 | Indexer poll interval. |

On first start the cursor is set to the indexer's latest block, so old notices are not replayed. State is written to a temp file and renamed, so a crash mid-write keeps the previous file. A corrupt state file stops the bridge instead of silently starting empty and losing bindings.

## How it reads the chain

Polling is the source of truth: `getTransactions` for successful txs with a `GnoEvent` from `crier/v3`, heights above the cursor, oldest first, 100 per page. When a page is full the cursor stops one block short, so a block cut by the page limit is read whole next time. If one block alone fills a page, that block is fetched again on its own with no page limit. The indexer websocket (`graphql-transport-ws`) is a fast path: each pushed transaction triggers a poll right away. Concurrent polls share one run.

The notice itself is read from `InboxJSON` over RPC, not from the event, so the message shows what is stored now.

Progress is saved after every event: the cursor plus how many events of the next block are done. If an RPC read or Telegram fails partway through a page, the next poll resumes at the event that failed, so earlier messages are not sent again. The one gap left: a crash between Telegram accepting a message and the state write can repeat that one message.

Failures and retries:

| Failure | What the bridge does |
|---|---|
| RPC, indexer or Telegram down | Retries the same event. Polls back off from 5 s, doubling to at most 5 min, and reset after a success. |
| Telegram refuses one message (400) | Logs it and moves on, so one bad message cannot stall every chat. |
| Chat blocked the bot (403) | Drops that chat's bindings and pending codes. |
| Token rejected (401) | Exits with code 2. Error text never contains the token, including fetch errors that quote the URL. |
| `/start` sent over and over | Keeps the 3 newest codes per chat. |

## Example dry run

onyx-1, 2026-12-06, the demo reader's address. The first lines are the bot's `/start` reply.

```
--- to chat 1 ---
Crier on Telegram
A message here each time a Gno.land realm or wallet leaves a notice for your address.

1. Open BindChannel [https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3$help&func=BindChannel&commitment=5d99e339…] and sign it with the wallet whose inbox you want here.
2. Wait for the confirmation in this chat, about 10 seconds after the transaction lands.

Your one-time code: 5927c5e5628a4f701c5dba8a73b8607b
On chain goes only its sha256: 5d99e339a34f7b6a…. Your chat id and username never leave this bot. The link works for 30 minutes.

--- to chat 1 ---
PAYMENT · questboard, community realm [https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/questboard]
You were paid 2 GNOT for "Write a Crier integration guide"
Approved by g1ck7n9f...aqjtn.

Open [https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/questboard:q/3] · Dismiss [https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3$help&func=Dismiss&id=6] (0.0291 GNOT deposit back to you)
to g12q2a…rd2p · notice #6

--- to chat 1 ---
Bound to g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p.
New notices for this address will arrive here.
Not your address? Send /stop.
[block 1670536] ChannelBound -> bound
```

The last message came from a real `BindChannel` signed by the reader wallet with the printed commitment (tx `sIqbxDIS9uuHTxxqIa9gzUmtdK8PPSctRMont+vOwag=`, block 1670536, 5.04M gas, 88 bytes of storage). The bridge picked it up from the indexer within one poll.

In Telegram the links are tappable and the kind and title are bold. `--html` prints the exact HTML sent.

## Develop

```sh
pnpm --filter @crier/bridge test       # commitment matching, escaping, cursor, formatting, routing, Bot API errors
pnpm --filter @crier/bridge typecheck
```

| File | |
|---|---|
| `src/bridge.ts` | Commands, event routing, the poll loop. |
| `src/events.ts` | Indexer query, page cursor, websocket nudge. |
| `src/format.ts` | Telegram HTML and escaping. |
| `src/store.ts` | JSON state with atomic writes. |
| `src/telegram.ts` | `getUpdates` and `sendMessage` over fetch. |
| `src/main.ts` | CLI: serve or `--dry-run`. |

Not done: a hosted instance. Running the real bot needs a token from @BotFather; the code path behind it is covered by tests with a fake Bot API, and a run with a bad token exits with a clear message.

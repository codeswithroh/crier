# Crier

One inbox that every realm on Gno.land can write to.

A realm calls `crier.Notify(cross(cur), to, "action", title, body, link)` when someone needs to act: a quest was claimed, a savings round is due, a proposal opened. The VM records which realm sent it, so a notice can't claim to come from somewhere else. The sender's transaction pays the storage deposit for the notice, and when you dismiss it the chain refunds that deposit to you.

Built for the Gnome Tavern hackathon. Everything below runs on the Onyx testnet (`onyx-1`) today.

| | |
|---|---|
| Live app | [crier-six.vercel.app](https://crier-six.vercel.app) (dashboard: [`/app`](https://crier-six.vercel.app/app)) |
| Realm | [`r/g1ck7n…qjtn/crier/v3`](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3) |
| Package | [`p/g1ck7n…qjtn/crier/notice`](https://onyx.testnets.gno.land/p/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/notice) |
| Demo realms that import it | [`questboard/v3`](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/questboard/v3), [`circle/v3`](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/circle/v3) |
| Demo inbox on gnoweb | [`crier/v3:inbox/g12q2a…rd2p`](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3:inbox/g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p) |

## What only Gno makes possible

| Gno primitive | What Crier does with it |
|---|---|
| `cur.Previous()` in crossing functions | Every notice is stamped with the calling realm's package path, taken from the VM frame. Tests try to spoof it. |
| Namespaces, `r/sys/users` | Senders get a badge: official realm, realm under `@name`, community realm, or wallet. It follows the same trust rule gnoweb uses. |
| Storage deposit refunded to whoever frees it | No fee logic in Crier at all. Spam costs the sender; clearing your inbox pays you. |
| Deployed source is readable (`vm/qfile`) | The activity feed labels events from realms that never imported Crier, by reading their `chain.Emit` calls from source. |
| gnoweb Markdown (`gno-frame`, `gno-form`, `gno-button`) | The inbox works on gnoweb with no website: cards, Open buttons, Dismiss forms. |
| tx-indexer with attribute filters | "Every event on chain that names my address" in one query, from the browser. |

## Measured on onyx-1

Numbers from real transactions, with hashes, in [`spikes/`](spikes/).

| | |
|---|---|
| Storage per notice | 240 to 340 bytes (0.024 to 0.034 GNOT deposit). The first version used 4,776 bytes; a layout benchmark ([`spikes/storagebench`](spikes/storagebench)) showed a `[]string` per inbox costs 141 B per entry against about 2,000 B for an `avl.Tree` entry. |
| Dismiss | About 7.3M gas, so 7,300 ugnot at the minimum price. 7 real dismissals refunded 25,800 to 34,200 ugnot each, so the reader came out 18,500 to 26,900 ugnot ahead every time. |
| Notify from another realm | About 7.5M to 8M gas per notice, paid by whoever triggered it. |
| Zero-integration reach | Since block 1,380,000: 1,011 realms called and 502 packages emit events. 423 realms emit events that name an address, and those 423 show up in the activity feed with no integration. |

Two things the measurements changed:
- Re-slicing (`items = items[1:]`) freed 0 bytes, because the old backing array stays stored. Dismiss builds a new slice so the deposit actually comes back.
- Public RPC nodes trail each other by a few seconds. Every client here retries reads that fail right after a write.

## Integrate in your realm

```go
import "gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3"
import "gno.land/p/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/notice"

// inside a crossing function, after the state change:
crier.Notify(cross(cur), poster, "action",
    "Quest #4 was claimed. Approve to pay 0.5 GNOT", "",
    notice.ActionLink("gno.land/r/you/questboard", "Approve", "id", "4"))
```

- Kinds: `action`, `payment`, `governance`, `info`.
- Links must stay on chain (`/r/`, `/p/`, `/u/`). `ActionLink` opens gnoweb's prefilled form for a function.
- `Notify` returns 0 instead of panicking when the recipient muted you, already has 20 unread from you, or has 100 unread in total, so your transaction never fails because of Crier.
- Each notice adds about 8M gas to the caller's transaction. Set `gas-wanted` for it.

[`gno/r/questboard`](gno/r/questboard) and [`gno/r/circle`](gno/r/circle) are complete examples with tests.

## What's in the repo

| Path | What it is | Tests |
|---|---|---|
| [`gno/r/crier`](gno/r/crier) | The realm: Notify, Dismiss, DismissAll, Mute, BindChannel, JSON getters, gnoweb inbox | 14, including spoofed sender, conservation (`sent == live + dismissed`), caps, escaping |
| [`gno/p/crier/notice`](gno/p/crier/notice) | Kinds, limits, link checks, `ActionLink`, Markdown escaping | 3 |
| [`gno/r/questboard`](gno/r/questboard), [`gno/r/circle`](gno/r/circle) | Demo realms: bounties with escrow, rotating savings circle | 17, including escrow and pot conservation |
| [`packages/crier-js`](packages/crier-js) | TypeScript client used by everything below: RPC, indexer, names, event schemas, Adena | 16 (4 live against onyx-1) |
| [`web`](web) | Landing page at `/`, dashboard at `/app`: overview, inbox, activity, senders, network, settings. Static, no backend. | build + browser review at 1440 and 375 px |
| [`mcp`](mcp) | MCP server: an agent reads its inbox and activity and gets exact action links. Read-only, holds no keys. | 19 |
| [`bridge`](bridge) | Telegram delivery. Only `sha256(code)` goes on chain. | 36 |
| [`spikes`](spikes) | Storage benchmark, refund measurements, coverage scan | |

## Run it

```bash
pnpm install
pnpm dev                         # web app on http://localhost:5174
pnpm test                        # all TypeScript tests
LIVE=1 pnpm --filter @crier/js test    # include reads against onyx-1
```

Gno tests (needs the gno toolchain, v1.8.1):

```bash
cd gno && gno test ./r/crier ./p/crier/notice ./r/questboard ./r/circle
```

MCP in Claude Code: `claude mcp add crier -- npx tsx mcp/src/server.ts` (details in [`mcp/README.md`](mcp/README.md)).
Telegram bridge: `TELEGRAM_BOT_TOKEN=… pnpm --filter @crier/bridge start`, or `--dry-run --address g1…` without a token (details in [`bridge/README.md`](bridge/README.md)).

## Limits, stated plainly

- Notices never expire. A reminder whose round already paid stays until the reader dismisses it.
- The per-sender cap counts by realm path. Anyone can make `circle/v3` list your address in 20 circles and fill that sender's 20 slots until you dismiss or mute it.
- The web app shows live notifications only while its tab is open. Push to your phone goes through the Telegram bridge, which you run.
- Not built: one-tap actions through Adena session keys. Session creation isn't verified end to end yet, so action buttons open gnoweb's prefilled form instead, which Adena already signs.
- Mainnet sends storage refunds to the fee collector while ugnot transfers are restricted. Read-to-earn holds on Onyx today and on mainnet once transfers open.

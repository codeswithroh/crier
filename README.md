<a id="top"></a>

<p align="center">
  <img src="docs/assets/logo.svg" width="88" alt="Crier logo" />
</p>

<h1 align="center">Crier</h1>

<p align="center">
  <b>One inbox that every realm on Gno.land can write to.</b><br />
  The VM proves who sent each notice, the sender pays to store it, and you get that deposit back when you dismiss it.
</p>

<p align="center">
  <a href="https://gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3"><img alt="Live on gnoland-1 mainnet" src="https://img.shields.io/badge/mainnet-gnoland--1-0F7B5F?style=flat-square" /></a>
  <a href="https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3"><img alt="Also on onyx-1" src="https://img.shields.io/badge/testnet-onyx--1-555?style=flat-square" /></a>
  <a href="gno/r/crier"><img alt="Realm crier/v3" src="https://img.shields.io/badge/realm-crier%2Fv3-17171B?style=flat-square" /></a>
  <img alt="Gno" src="https://img.shields.io/badge/Gno-realm%20%2B%20package-17171B?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-client%20%C2%B7%20web%20%C2%B7%20MCP%20%C2%B7%20bridge-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <a href="LICENSE.md"><img alt="License: PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-555?style=flat-square" /></a>
  <a href="https://youtu.be/ssDqJQ1iBpA"><img alt="Demo video" src="https://img.shields.io/badge/demo-1%3A24%20video-E5512F?style=flat-square&logo=youtube&logoColor=white" /></a>
</p>

<p align="center">
  <a href="https://crier-six.vercel.app"><b>Live app</b></a> ·
  <a href="https://crier-six.vercel.app/app/g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p/inbox">Demo inbox</a> ·
  <a href="https://youtu.be/ssDqJQ1iBpA">Demo video</a> ·
  <a href="https://gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3:inbox/g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p">Inbox on gnoweb</a> ·
  <a href="#integrate-in-your-realm">Integrate</a>
</p>

<p align="center">
  <a href="https://crier-six.vercel.app"><img src="docs/assets/hero.gif" width="860" alt="Crier landing page: realms send notices into one inbox" /></a>
</p>

---

## Contents

- [Why](#why)
- [How it works](#how-it-works)
- [What only Gno makes possible](#what-only-gno-makes-possible)
- [Screenshots](#screenshots)
- [Measured on onyx-1](#measured-on-onyx-1)
- [Integrate in your realm](#integrate-in-your-realm)
- [Run it locally](#run-it-locally)
- [Project structure](#project-structure)
- [Limits, stated plainly](#limits-stated-plainly)
- [License](#license)

## Why

Someone claims your quest. Your savings round comes due. A proposal you care about opens. On Gno.land today nothing tells you: you find out only if you go and look at each realm.

Crier gives every realm one call to reach an address, and gives every user one place to read it: a web dashboard, gnoweb itself, Telegram, or an AI agent over MCP.

Built for the Gnome Tavern hackathon. The same four packages are deployed at the same paths on Gno.land mainnet (`gnoland-1`) and the Onyx testnet (`onyx-1`). The web app, MCP server and Telegram bridge default to mainnet; add `?net=onyx` to the app URL, or set `CRIER_NETWORK=onyx`, for the testnet.

| | |
|---|---|
| Live app | [crier-six.vercel.app](https://crier-six.vercel.app) (dashboard: [`/app`](https://crier-six.vercel.app/app)) |
| Mainnet realm | [`gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3`](https://gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3) |
| Mainnet package and demo realms | [`p/…/crier/notice`](https://gno.land/p/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/notice), [`questboard/v3`](https://gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/questboard/v3), [`circle/v3`](https://gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/circle/v3) |
| Demo inbox on gnoweb | [`crier/v3:inbox/g12q2a…rd2p`](https://gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3:inbox/g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p) |
| Testnet (onyx-1) | [`crier/v3`](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3), [`p/…/crier/notice`](https://onyx.testnets.gno.land/p/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/notice), [`questboard/v3`](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/questboard/v3), [`circle/v3`](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/circle/v3), [demo inbox](https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3:inbox/g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p) |
| Deploy record | [`spikes/deploy-mainnet-2026-12-11.md`](spikes/deploy-mainnet-2026-12-11.md): heights, tx hashes, gas |

## How it works

```mermaid
flowchart LR
    Q["questboard/v3<br/>quest claimed"] -- "crier.Notify(cross(cur), …)" --> C
    O["circle/v3<br/>round due"] -- "crier.Notify(cross(cur), …)" --> C
    X["any realm<br/>chain.Emit(…)"] -. "no integration:<br/>read from tx-indexer" .-> F
    C[("r/crier/v3<br/>inbox per address<br/>sender = cur.Previous()")]
    C --> W["Web dashboard<br/>/app"]
    C --> G["gnoweb<br/>crier/v3:inbox/…"]
    C --> T["Telegram bridge"]
    C --> M["MCP server<br/>for agents"]
    F["Activity feed"] --> W
    W -- "Dismiss<br/>deposit refunded to you" --> C
```

1. A realm calls `crier.Notify` inside a crossing function, after its own state change. The VM records the calling realm's package path, so a notice can't claim to come from somewhere else.
2. The sender's transaction pays the storage deposit for the notice.
3. The reader sees it in any of the four clients. Action notices carry a link to gnoweb's prefilled form, which Adena signs.
4. Dismissing frees the storage, and the chain refunds that deposit to the reader.

<p align="right">(<a href="#top">back to top</a>)</p>

## What only Gno makes possible

| Gno primitive | What Crier does with it |
|---|---|
| `cur.Previous()` in crossing functions | Every notice is stamped with the calling realm's package path, taken from the VM frame. Tests try to spoof it. |
| Namespaces, `r/sys/users` | Senders get a badge: official realm, realm under `@name`, community realm, or wallet. It follows the same trust rule gnoweb uses. |
| Storage deposit refunded to whoever frees it | No fee logic in Crier at all. Spam costs the sender; clearing your inbox pays you. |
| Deployed source is readable (`vm/qfile`) | The activity feed labels events from realms that never imported Crier, by reading their `chain.Emit` calls from source. |
| gnoweb Markdown (`gno-frame`, `gno-form`, `gno-button`) | The inbox works on gnoweb with no website: cards, Open buttons, Dismiss forms. |
| tx-indexer with attribute filters | "Every event on chain that names my address" in one query, from the browser. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/assets/dashboard.png" alt="Overview: unread count, deposit you can collect, unread by kind and by sender" /></td>
    <td width="50%"><img src="docs/assets/inbox.png" alt="Inbox: notices with Open, Dismiss with the refund amount, and Mute sender" /></td>
  </tr>
  <tr>
    <td align="center"><b>Overview</b>: unread, deposit you can collect, unread by kind and sender</td>
    <td align="center"><b>Inbox</b>: each Dismiss shows the GNOT it pays back</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/activity.png" alt="Activity: every on-chain event that names this address" /></td>
    <td width="50%"><img src="docs/assets/gnoweb-inbox.png" alt="The same inbox rendered by gnoweb with a Dismiss form" /></td>
  </tr>
  <tr>
    <td align="center"><b>Activity</b>: every event on chain that names the address</td>
    <td align="center"><b>gnoweb</b>: the same inbox with no website at all</td>
  </tr>
</table>

<p align="right">(<a href="#top">back to top</a>)</p>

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

<p align="right">(<a href="#top">back to top</a>)</p>

## Run it locally

Needs Node.js and pnpm.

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

<details>
<summary><b>MCP server and Telegram bridge</b></summary>

MCP in Claude Code:

```bash
claude mcp add crier -- npx tsx mcp/src/server.ts
```

Details in [`mcp/README.md`](mcp/README.md).

Both default to mainnet. Set `CRIER_NETWORK=onyx` to use the testnet.

Telegram bridge, with a bot token or as a dry run without one:

```bash
TELEGRAM_BOT_TOKEN=… pnpm --filter @crier/bridge start
pnpm --filter @crier/bridge start --dry-run --address g1…
```

Details in [`bridge/README.md`](bridge/README.md).

</details>

## Project structure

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
| [`video`](video) | Demo video script and edit plan | |

## Limits, stated plainly

- Notices never expire. A reminder whose round already paid stays until the reader dismisses it.
- The per-sender cap counts by realm path. Anyone can make `circle/v3` list your address in 20 circles and fill that sender's 20 slots until you dismiss or mute it.
- The web app shows live notifications only while its tab is open. Push to your phone goes through the Telegram bridge, which you run.
- Not built: one-tap actions through Adena session keys. Session creation isn't verified end to end yet, so action buttons open gnoweb's prefilled form instead, which Adena already signs.
- The read-to-earn numbers are measured on onyx-1. The same check on mainnet (`spikes/seed-mainnet.sh circle`) waits for GPAS to enable `circle/v3`.

<p align="right">(<a href="#top">back to top</a>)</p>

## License

Crier is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

| Use | Allowed? |
|---|---|
| Personal projects, learning, research, hackathons, testing | Yes, free |
| Charities, schools, public research, government | Yes, free |
| Forking and changing it for any of the above | Yes, keep the license and the `Required Notice` line |
| Any commercial use: a paid product or service, use inside a for-profit company, client work | Needs a paid commercial license |

For a commercial license, contact [@codeswithroh](https://github.com/codeswithroh) on GitHub.

Copyright (c) 2026 Rohit Purkait.

<p align="right">(<a href="#top">back to top</a>)</p>

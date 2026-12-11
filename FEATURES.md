# Crier: features and build plan

Status as of 2026-12-11. Measurements in `spikes/`.

## Build status

| | State |
|---|---|
| E1 to E4 | Done on chain (`crier/v3`), tested. |
| E5, E6, E8, O3, O4, O5 | Done in `web/`; reviewed in a browser at 1440 and 375 px. |
| E7 | `questboard/v3` and `circle/v3` deployed and seeded. Review found and fixed 3 bugs, including a stale Approve link that could pay the wrong hunter. |
| E9 | `README.md` plus a README per package. |
| O1, O2 | `mcp/` (19 tests) and `bridge/` (36 tests). Review found and fixed 12 bugs, including bot-token leakage in error logs and duplicate delivery after a partial failure. |
| Release | `crier/v3`, `questboard/v3` and `circle/v3` deployed together on 2026-12-06 with the `cross(cur)` snippet fix and `Unmute` trimming, then reseeded (`spikes/seed-v3-onyx-2026-12-06.log`). v1 and v2 stay on chain as history. |
| Mainnet | `p/crier/notice`, `crier/v3`, `questboard/v3` and `circle/v3` deployed to `gnoland-1` on 2026-12-11 at the same paths (heights 2212355 to 2212370). `notice` and `crier/v3` are enabled by GPAS and the demo inbox is seeded; `questboard/v3` and `circle/v3` are in GPAS review (`spikes/seed-mainnet-2026-12-11.log`). The web app, MCP server and bridge default to mainnet. |

The test for every feature: it must lean on something only Gno.land has, or it must make one of those things usable. If it would look the same on any chain, it goes to the bottom of the list.

## What is already true on chain

- `r/crier/v1` on onyx-1: verified sender, mute, per-sender cap, inbox cap, gnoweb inbox.
- A notice costs 240 bytes (0.024 GNOT deposit), down from 4,776. Dismissing it refunds the deposit to the reader, who nets +12,000 ugnot at the minimum gas fee.
- The indexer filters events by attribute value (about 2 s per query) and both RPC and indexer allow any origin. A browser can build a full activity feed with no server.

## Essential: the submission is weak without these

| # | Feature | What the user sees | Gno part it rests on | Done when |
|---|---|---|---|---|
| E1 | Verified-sender inbox | A notice card that says *who* sent it: official realm, realm under `@name`, community realm or wallet. | `cur.Previous()`, `r/sys/users`, gnoweb trust prefixes | Done. Tests try a spoofed sender. |
| E2 | Read-to-earn deposits | "Dismiss all" shows the GNOT you get back before you sign, and a running "earned from dismissing" total. | Storage deposit refunded to the releaser | Done and measured. The UI shows the number from `STORAGE REFUND`. |
| E3 | Machine-readable inbox | `InboxJSON(addr)` and `StatsJSON()`, so apps don't parse Markdown. | `vm/qeval` | Done, with tests for escaping. |
| E4 | Zero-integration activity | Every on-chain event that names your address, from realms that never imported Crier, labelled with the realm and event name. Muting a realm hides it here too. | tx-indexer GnoEvent filter on `attrs.value`, `vm/qfile` source as the schema | The feed shows boards2, GovDAO and demo-realm events for a real address. |
| E5 | Dashboard (`/app`) | Look up any address or `@name`, or connect Adena. Unified inbox, KPIs, deposit ring, senders table, per-sender mute, live updates while open. | All of the above | Works read-only with no wallet. Write actions go through Adena or fall back to gnoweb's `$help` forms. |
| E6 | Landing page (`/`) | What Crier does in one screen, a live counter from the chain, and one CTA to open the dashboard. | Live `StatsJSON` | Numbers on the page come from the chain, not copy. |
| E7 | Two realms that import Crier | **Questboard** (post, claim, approve, pay a bounty) and **Circle** (rotating savings: contribute, payout). Each state change notifies the right person. | Cross-realm calls, `p/crier/notice` import | Deployed on Onyx. Their notices appear in the dashboard with the community badge. |
| E8 | Builder page | Your realm's sent, dismissed and dropped counts, the return rate, and a copy-ready `Notify` snippet with your realm path filled in. | `StatsJSON`, sender identity | Shows real numbers for Questboard and Circle. |
| E9 | Docs | README with the architecture, measured costs, how to integrate in 3 lines, and how to run everything. | | A stranger can integrate from the README alone. |

## Good to have: build after the essentials work

| # | Feature | Why it is worth it | Constraint |
|---|---|---|---|
| O1 | MCP server | An agent in Claude or Cursor reads its inbox and activity, and gets exact dismiss and act links. Fits the hackathon's gnomcp and Adena-MCP direction. | Read-only plus links; it never holds keys. |
| O2 | Telegram bridge | Pings the phone when a notice lands. Binding stores only `sha256(code)` on chain via `BindChannel`, never a chat id. | Needs a bot token from @BotFather to run. Code and tests ship, and it runs locally. |
| O3 | Network coverage view | "N realms on Onyx already emit events that name an address": the zero-integration reach, as a chart, from the coverage scan. | Static snapshot with its date shown. |
| O4 | In-tab browser notifications | A desktop notification when a new notice or event arrives while the dashboard is open, using the indexer websocket. No server. | Only while the tab is open. Said plainly in the UI. |
| O5 | "Since your last visit" | Unread markers kept in localStorage, so the inbox shows what is new to you, not just what is stored. | Per device. |

## Not building, and why

- **Adena session 1-tap actions.** `m_create_session` is not verified end to end yet (day-1 spike 2). Shipping a button that may not sign would hurt more than help. The buttons deep-link to the realm's `$help` action instead, which Adena already signs.
- **Web Push.** It needs a server holding subscriptions. In-tab notifications plus the Telegram bridge cover the demo without one.
- **Gas sponsorship.** Signer accounts must already exist and storage is charged to the caller (see IDEA.md).

## Plan

1. Realm with the JSON getters. `v1` stays as the storage benchmark, `v2` was the first full release, `v3` is current.
2. `packages/crier-js`: the one client library everything else uses: RPC `qeval`/`qrender`/`qfile`, inbox and stats decoding, activity query, event-schema extraction from source, and Adena helpers. It has tests.
3. In parallel, on disjoint folders:
   - `gno/r/questboard` and `gno/r/circle`, with tests.
   - `web/` landing page and dashboard.
   - `mcp/` server and `bridge/` Telegram delivery.
4. Deploy the demo realms, drive them to create real notices, and verify the web app in a browser at desktop and phone widths.
5. README, demo script, report.

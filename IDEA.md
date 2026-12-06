# Crier: the notice board every realm can write to

Gnome Tavern Hackathon (Gno.land, DoraHacks). Submissions close 18 Dec 2026 01:00 UTC.
Research: the full DoraHacks page and all 230 visible builds (read 2026-12-06), the gnolang/gno ADRs, Adena's source and moul's gno-contracts issues.

## One line

Cross-realm notifications built from Gno's own parts:
- Any realm can notify any address.
- The VM proves which realm sent it, so a notice can't be faked.
- The account that triggers a notice pays for its storage, and the recipient collects that deposit when they clear it.
- The inbox is a realm that gnoweb renders.
- You can act on a notice in one tap, through a session key the chain limits to that realm.

## Why not a generic notification app

A push-notification service could run on any chain. Every piece of Crier below leans on something only Gno.land has, so it couldn't be ported without rebuilding it.

| Gno primitive (source) | What Crier does with it | Why it can't be done elsewhere |
|---|---|---|
| **Interrealm identity**: `cur.Previous()` in crossing functions | `crier.Notify(cur, to, ...)` stamps every notice with the calling realm's path, attested by the VM. A notice "from `r/gnoland/boards2/v0`" really came from boards2. | On EVM, `msg.sender` is an address, and the source behind it is a guess unless verified off chain. Here the sender is a readable package path. |
| **Namespaces**: `r/sys/names`, `r/sys/users`, gnoweb's trusted-paths notice (pr6191) | Sender badge: official (trusted namespace), named (`@alice`), or community realm, using the same trust rule gnoweb uses for its "Community realm" notice. Recipients see `@names`, not `g1...`. | It reuses gnoweb's own trust model instead of inventing a new one. |
| **Storage deposit**: 100 ugnot/byte, refund to the releaser (`vm/keeper.go` `processStorageDeposit`; ADR pr6504) | A stored notice locks a deposit, paid by the account whose transaction triggered it. When the recipient calls `Dismiss`, the chain refunds that deposit to them. Spam costs the spammer and clearing your inbox pays you. There are no fees or tokens to design; it's how the chain already works. | No other chain refunds released storage to whoever frees it. |
| **On-chain source**: `vm/qfile`, `vm/qpaths` | Zero-integration mode: Crier reads each realm's deployed source, finds its `chain.Emit(...)` calls, and learns which attribute holds an address. That's how it notifies about realms that never imported it, including official ones (boards2 `ReplyCreate`, `ThreadCreated`; GovDAO `ProposalCreated`). | On other chains, an event's meaning has to come from an ABI or verified source someone uploaded. On Gno the source is the chain. |
| **Session accounts**: tm2 ADR-002, gno.land ADR-001; Adena #853 and #992 | "Act from the notice": one Adena approval creates a session with `AllowPaths: ["vm/exec:<that realm>"]`, a `SpendLimit` and an expiry. Buttons like "Pay round 3 (5 GNOT)" or "Reveal before block N" then sign in one tap with no popup. Caller identity stays the user's, and the chain enforces scope and spend. | Adena's own PR explains why this beats ERC-4337, Cosmos authz and Solana session programs: it's part of the account model and needs no realm changes. |
| **gnoweb Markdown**: `gno-frame`, `gno-alert`, `gno-button`, `gno-form`, `gno-columns`, mentions (pr6298, pr6299) | The inbox is a realm (`/r/<ns>/crier:inbox/@alice`). Each notice is a `gno-frame` card with a `gno-alert` kind, a sender badge, a `gno-button` deep link to the source realm's `$help` action, and a `gno-form` to dismiss or mute. It works with no Crier website at all. | It uses gnoweb's newest extensions as they were meant to be used. |
| **tx-indexer GraphQL**: the API gnoweb itself adopted (pr6231) | Delivery nodes stream `GnoEvent`s and bank `TransferEvent`s (pr6120) over the tx-indexer websocket. Freshness is shown and the data is marked non-consensus, following the gnoweb indexer ADR's rules. | It speaks the same API gnoweb and mygnoscan use. |
| **AI agents**: gnomcp, adena-mcp | Crier exposes `inbox`, `ack` and `act` as MCP tools. An agent in Claude or Cursor sees "your arisan round is due" and pays it, inside its Adena session limits. | It's the combination the hackathon resources point at (gnomcp, Adena). |

## The pieces

1. **`p/<ns>/crier/notice`**: a pure package with the `Notice` type, kinds (action, payment, info, governance), size limits, Markdown escaping and txlink builders. Realms import it, which is the retention prize's "adoption" criterion.
2. **`r/<ns>/crier`**: the realm.
   - `Notify(cur, to, kind, title, actionPath)`: stamps `cur.Previous()`, stores the notice (the deposit is locked), emits `Noticed`, and enforces a per-sender rate limit.
   - `Dismiss` and `DismissAll` free storage, so the refund goes to the recipient.
   - `Mute(sender)` and `Subscribe(filters)`, signed by the recipient.
   - `BindChannel(commitHash)`: Telegram or Web Push binding stored as a hash only, never a handle.
   - `Render`: the inbox per address, the sender directory, and stats.
3. **Zero-integration bridge (off chain, open source, stateless)**:
   - Reads source with `vm/qfile`.
   - Builds the event schema per realm.
   - Streams events from tx-indexer.
   - Delivers to Telegram, Web Push and the MCP tools.
   - Anyone can run one, because all subscriptions and mutes live on chain.
4. **Action layer**: Telegram Mini App and PWA. "Enable 1-tap actions" calls Adena `DoContract` with `/auth.m_create_session` (`AllowPaths` set to the realms you choose, `SpendLimit`, `ExpiresAt`). The browser holds the session key and the chain holds the limits.
5. **Web app**:
   - The landing page CTA is "Never miss your turn on Gno.land".
   - The dashboard shows the inbox, per-realm toggles, active sessions with spend-used rings, and the deposit you've earned from dismissals.
   - For builders, it shows notices sent and the return rate.

## Demo script (3 min)

1. Open the inbox on gnoweb: notices from boards2 (a reply to your thread), GovDAO (new proposal) and a Gnome Tavern bounty board. All three came from realms that never imported Crier.
2. A second account claims your quest. Your phone gets a Telegram ping about 5 s later, with a sender badge proving the realm.
3. A savings-circle notice reads "Round 3 due, 5 GNOT", with a **Pay** button. You tap it and the transaction lands with no wallet popup. Then try to make the session pay a different realm, and the chain refuses it (show the error).
4. Dismiss 10 notices and the balance goes up by the refunded deposit. Spam has a cost and reading earns.
5. An AI agent through adena-mcp reads its inbox and reveals a commit-reveal move before the deadline.
6. Show the coverage number: "N of 232 Gnome Tavern apps notify today with zero integration", plus M realms that import `p/crier`.

## Why every user and builder on Gno needs it

- Builders: about 90 of the 232 builds have a "come back and act" moment, including bounty claims, savings-circle rounds, commit-reveal deadlines, disputes and vesting cliffs. Today nothing tells the user.
- The retention prize is paid on monthly active users (20 by month 3, 50 by month 6), direct transactions (500, then 1,500) and at least one importer. Crier drives all three for every other winner.
- The Gno team gets boards2 replies and mentions plus GovDAO proposal alerts, for their own flagship realms.

## Rubric fit

| Criterion | Weight | What earns it |
|---|---|---|
| Technical | 40 | Interrealm sender attestation, deposit-based anti-spam with releaser refunds, source-derived event schemas, scoped sessions, and tests that try to break each invariant (spoofed sender, over-limit session, refund conservation). |
| User appeal | 20 | "Your turn" pings with a one-tap Pay. |
| Creativity | 20 | Turns storage deposits, sessions and VM identity into a notification layer nobody else in 232 builds has. |
| Docs and demo | 20 | The phone buzzes and the transaction lands live in the demo. |

## Checked and dropped

- **Mycelium** (dependency revenue): covered by Tributary, Cartograph, Realm Ordnance and Stemma.
- **Gas sponsorship**: every signer must already exist (`GetSignerAcc`), and the storage deposit is charged to the caller. Users with no GNOT still can't write state.
- **Plain push notifications**: fill a gap, but tie into nothing that's specific to Gno.

## Day-1 spikes (go/no-go)

1. Deploy `r/crier` on Onyx and confirm, with a measured number, that `Dismiss` refunds to the dismisser. Mainnet sends refunds to the fee collector while ugnot is restricted, so check mainnet's bank params and state the result.
2. Adena `DoContract` with `/auth.m_create_session` from a dApp: confirm it works end to end and that a session-signed `m_call` lands.
3. tx-indexer on Onyx: is there a public endpoint with websocket event subscriptions, and does it include `bank.TransferEvent` (pr6120 is still marked Proposed)?
4. Measure how many builds emit `chain.Emit` events that carry an address.

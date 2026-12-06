# Crier MCP server

Lets an AI agent (Claude Code, Claude Desktop, Cursor) read a Gno.land inbox and activity feed, and hand you the exact link to act on it.

It is read-only. It queries the onyx-1 RPC and tx-indexer and never holds a key. Anything that changes state (Dismiss, Mute) comes back as a gnoweb action URL and a gnokey command, and the inbox owner signs it.

## Tools

| Tool | Input | Returns |
|---|---|---|
| `crier_inbox` | `who`: g1 address or `@name` | Unread notices: kind, title, body, verified sender with trust level (official, realm by @name, community, wallet), deposit refunded on dismiss, open link, Dismiss link. |
| `crier_activity` | `who`, `limit?` (1 to 100, default 20) | Events from any realm that name the address in an attribute: realm, event name, your role in it (`to`, `hunter`, `member`...), other attributes, tx hash, time. Realms the owner muted are hidden. |
| `crier_stats` | none | Sent, unread, dismissed, inbox count, and per-sender sent/dismissed/dropped. |
| `crier_realm_events` | `pkgPath` | Every event type and attribute key a package can emit, read from its deployed source with `vm/qfile`, with a link to the source line. |
| `crier_action` | `func`: Dismiss, DismissAll, Mute or Unmute; `args`: `{id}`, `{sender}` or `{count}` | gnoweb action URL and gnokey command with gas set from onyx-1 measurements. |

Every tool returns readable text for the model and the same data as `structuredContent`. Bad input (an unknown `@name`, a malformed path, a package that is not deployed) comes back as a tool error the model can read and fix.

Two things the tools guard against:

- Notice titles and bodies are written by the sender. In the text output they are flattened to one line each, so a body cannot fake a Dismiss line or a second notice, and the output says the text is the sender's. `structuredContent` keeps the original.
- `Mute` matches senders byte for byte against what `Notify` records: `gno.land/r/...` or a g1 address. `crier_action` expands `/r/x`, `r/x` and gnoweb URLs to the full path and rejects anything else, because a `Mute("/r/x")` would cost about 0.1 GNOT in deposit and never match.

## Add it to Claude Code

```sh
claude mcp add crier -- npx tsx /Users/rohitpurkait/Work/hackathons/gnome/mcp/src/server.ts
```

Or in any MCP client config:

```json
{
  "mcpServers": {
    "crier": {
      "command": "npx",
      "args": ["tsx", "/Users/rohitpurkait/Work/hackathons/gnome/mcp/src/server.ts"]
    }
  }
}
```

Dependencies come from the workspace: run `pnpm install` at the repo root once.

## Example

Tool output recorded against onyx-1 on 2026-12-06 and trimmed. The chat lines around it are illustrative.

> **You:** what's in the inbox of g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p?
>
> *(calls `crier_inbox`)*
>
> ```
> Inbox of g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p: 9 unread. Dismissing all refunds about 0.271 GNOT in storage deposit to the owner.
> Dismiss all: https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3$help&func=DismissAll
>
> #15 [action] Round 2 of Weekend circle is due: 0.25 GNOT
>   from circle · community realm (r/g1ck7n…qjtn/circle) · 2 min ago
>   This round's pot goes to g1ck7n9f...aqjtn.
>   open: https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/circle$help&func=Contribute&id=2&.send=250000ugnot
>   dismiss (refunds ~0.0321 GNOT, fee 0.008 GNOT): https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3$help&func=Dismiss&id=15
> #6 [payment] You were paid 2 GNOT for "Write a Crier integration guide"
>   from questboard · community realm (r/g1ck7n…qjtn/questboard) · 3 min ago
>   ...
> ```
>
> **Claude:** 9 unread. Four ask for action: two circle contributions are due (0.25 GNOT and 1 GNOT) and a questboard claim waits for your approval. The rest are a 2 GNOT bounty payment, a 0.5 GNOT circle payout and two info notes. Clearing all of them returns about 0.27 GNOT in deposits.
>
> **You:** what else happened on chain for that address?
>
> *(calls `crier_activity`)*
>
> ```
> 2 min ago · r/g1ck7n…qjtn/circle · Pot paid · you are: recipient
>   id=2 round=1 amount=500000 · tx x9d8Spocjd… (Contribute)
> 2 min ago · r/g1ck7n…qjtn/circle · Contributed · you are: member
>   id=2 round=1 · tx hAo3OFjr2i… (Contribute)
> 2 min ago · r/g1ck7n…qjtn/circle · Circle created · you are: creator
>   id=2 members=2 · tx 0ygA4xgRjv… (Create)
> ```
>
> **You:** clear it all.
>
> *(calls `crier_action` with `{"func": "DismissAll", "args": {"count": 9}}`)*
>
> ```
> DismissAll: Clears your whole inbox and refunds every deposit to you.
> Open and sign in your wallet: https://onyx.testnets.gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3$help&func=DismissAll
> Or with gnokey:
>   gnokey maketx call -pkgpath gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v3 -func DismissAll -gas-fee 14300ugnot -gas-wanted 14300000 -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 -broadcast YOUR_KEY_NAME
> ```

## Gas numbers

`crier_action` sets gas-wanted close to what onyx-1 used, because the fee is gas-wanted times the minimum price and is charged in full. Measured with `gnokey maketx call -simulate only` from the demo reader's wallet:

| Call | Gas used | Storage | gas-wanted set |
|---|---|---|---|
| Dismiss (1 notice) | 6,969,232 | -351 B, 35,100 ugnot refunded | 8,000,000 |
| DismissAll (9 notices) | 11,793,794 | -3,035 B, 303,500 ugnot refunded | 8M + 0.7M per notice |
| Mute | 5,048,784 | +1,018 B | 6,000,000 |
| Unmute | 4,886,955 | +5 B | 6,000,000 |

The commands `crier_action` printed for Dismiss, DismissAll (count 9) and Mute were each run with `-simulate only` and passed.

## Develop

```sh
pnpm --filter @crier/mcp test         # 18 tests with fake clients, incl. a full MCP client/server round trip
LIVE=1 pnpm --filter @crier/mcp test  # plus every tool against onyx-1
pnpm --filter @crier/mcp typecheck
```

`src/tools.ts` holds the handlers as plain functions that take their clients as an argument. `src/server.ts` only registers them with the SDK and connects stdio.

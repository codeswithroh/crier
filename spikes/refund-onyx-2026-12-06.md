# Storage-deposit refund spike, Onyx (onyx-1), 2026-12-06

Realm: gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier
Sender: g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn (wallet). Reader: g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p.
Gas fee per tx: 100000 ugnot.

| Step | Tx | Storage delta | Deposit | Paid by / to |
|---|---|---|---|---|
| Notify #1 (new inbox) | 0O23HS0jAlNcWdsL4ICynSNRiw4lHFWaPytD1pcC5xo= | +9854 B | 985400 ugnot locked | sender |
| Dismiss #1 | oblzmHYMjTMQjS0tOOe2fkd3p2B1E//KOP8nh4bJbrw= | -4660 B | 466000 ugnot refunded | reader (balance 5000000 -> 5366000) |
| Notify #2 (inbox exists) | - | +4776 B | 477600 ugnot locked | sender |
| Dismiss #2 | - | -4776 B | 477600 ugnot refunded | reader, net +377600 after fee |

Result: the refund goes to the dismisser, `refund_withheld: false`. Steady state is a 100% round trip:
the sender pays the deposit, the reader collects it on Dismiss and nets more than the gas fee.
The 5194 B not refunded on #1 is the inbox and sender records, which persist.

Open issue: 4776 B per notice (~0.48 GNOT) is large for a 20-byte title. Most of it is the
Notice struct plus two avl nodes (inbox + byID). Shrinking it is worth doing before mainnet.

## After the storage rewrite (crier/v1)

Layout bench (spikes/storagebench, onyx-1), bytes per stored notice in steady state:

| Layout | Bytes |
|---|---|
| avl.Tree of *Notice / Notice | ~2970 |
| avl.Tree of compact struct | 2708 |
| avl.Tree of one string | 2096 |
| []struct inside an inbox | 824 |
| []string | 141 |

Re-slicing (`items = items[1:]`) freed 0 bytes: the old backing array stays stored.
Dismiss now builds a new slice, and the bytes come back.

crier/v1 on onyx-1, gas price 1 ugnot per 1000 gas:

| Step | Storage | Deposit | Fee | Net |
|---|---|---|---|---|
| Notify, inbox exists (Dufq6MvM…) | +240 B | 24000 ugnot | 100000 (over-paid) | sender pays |
| Dismiss at minimum fee | -200 B | 20000 ugnot refunded | 8000 | reader +12000 ugnot |

Per-notice deposit: 4776 B -> 240 B (20x). The reader still comes out ahead at the minimum fee.

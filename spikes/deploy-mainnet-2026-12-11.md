# Mainnet deploy, 2026-12-11

Chain `gnoland-1`, RPC `https://rpc.gno.land:443`, deployer `g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn`, gnokey v1.8.1 (older builds are refused with "non-canonical encoding").

| Package | Height | Gas used | Tx hash |
|---|---|---|---|
| `gno.land/p/g1ck7n…qjtn/crier/notice` | 2212355 | 9.54M | `pGciyy34o1OjJ7o3Qu9L84JKChF7fcEf2q33feqQvNE=` |
| `gno.land/r/g1ck7n…qjtn/crier/v3` | 2212362 | 41.3M | `MTlW38SveqJedz5mfXgdPN/eeg9e2hgih0DG1Ae1mqc=` |
| `gno.land/r/g1ck7n…qjtn/questboard/v3` | 2212366 | 27.9M | `rQlKqhFTiJ2rLxz7PjSC/GXdn4d1YEATUWgIl9X1y0Y=` |
| `gno.land/r/g1ck7n…qjtn/circle/v3` | 2212370 | 32.3M | `bJkF2a9wwzFKzsLhfI3BEunu4ctKWpRPsV6q5KspWCs=` |

All four cost about 0.128 GNOT in fees and storage. Gas was simulated first and sent with 10% headroom, at the minimum price of 1 ugnot per 1,000 gas.

A package added after genesis is not callable until the approval oracle (GPAS, status at `https://gpas.gno.land/?path=<pkgpath>`) typechecks it and enables it, about an hour after its verdict. `notice` was enabled at 19:57 UTC and `crier/v3` at 20:57 UTC. `questboard/v3` and `circle/v3` import `crier/v3`, so they enter review only after it is enabled. Until then `vm/qfile` answers "package not found" even though the deploy tx succeeded.

Seeding and the refund check: `spikes/seed-mainnet.sh`, output in `spikes/seed-mainnet-2026-12-11.log`.

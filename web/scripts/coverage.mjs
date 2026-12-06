// Derives src/data/coverage.json from the coverage scan in spikes/.
// Run once after a new scan: node scripts/coverage.mjs
import { readFileSync, writeFileSync } from "node:fs";

const SRC = new URL("../../spikes/coverage-onyx-2026-12-06.json", import.meta.url);
const OUT = new URL("../src/data/coverage.json", import.meta.url);
const OFFICIAL = ["gno.land/r/gnoland/", "gno.land/r/sys/", "gno.land/r/gov/", "gno.land/r/gnops/"];

const scan = JSON.parse(readFileSync(SRC, "utf8"));
const rows = Object.entries(scan).map(([path, v]) => ({ path, ...v }));
const realms = rows.filter((r) => r.path.includes("/r/"));
const withAddr = realms.filter((r) => r.addr_types.length > 0);
const ns = (p) => p.split("/")[2] ?? "";
const trust = (p) =>
  OFFICIAL.some((o) => p.startsWith(o)) ? "official" : /^g1[0-9a-z]{38}$/.test(ns(p)) ? "community" : "named";

const byTrust = { official: 0, named: 0, community: 0 };
for (const r of withAddr) byTrust[trust(r.path)]++;

const out = {
  snapshot: "2026-12-06",
  chainId: "onyx-1",
  fromHeight: 1380000,
  packages: rows.length,
  realms: realms.length,
  realmsWithAddress: withAddr.length,
  events: rows.reduce((s, r) => s + r.n, 0),
  eventTypes: realms.reduce((s, r) => s + r.types.length, 0),
  addressEventTypes: realms.reduce((s, r) => s + r.addr_types.length, 0),
  byTrust,
  top: [...realms]
    .sort((a, b) => b.n - a.n)
    .slice(0, 12)
    .map((r) => ({ path: r.path, n: r.n, types: r.types.length, addrTypes: r.addr_types.length, callers: r.callers, sample: r.addr_types.slice(0, 3) })),
};
writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${OUT.pathname}: ${out.realms} realms, ${out.realmsWithAddress} name an address, ${out.events} events`);

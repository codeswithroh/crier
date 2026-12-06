// Reads against onyx-1. Skipped unless LIVE=1.
import { describe, expect, it } from "vitest";
import { Crier, GnoRpc, Indexer, Names, ONYX, schemaOf } from "../src/index.ts";

const READER = "g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p";
const live = process.env.LIVE ? describe : describe.skip;

live("onyx-1", () => {
  const rpc = new GnoRpc(ONYX);
  it("reads inbox and stats JSON", async () => {
    const c = new Crier(rpc);
    const ib = await c.inbox(READER);
    expect(ib.address).toBe(READER);
    const st = await c.stats();
    expect(st.sent).toBeGreaterThanOrEqual(0);
  });
  it("resolves names both ways", async () => {
    const n = new Names(rpc);
    expect(await n.addressOf("moul")).toBe("g1manfred47kzduec920z88wfr64ylksmdcedlf5");
    expect(await n.nameOf("g1manfred47kzduec920z88wfr64ylksmdcedlf5")).toBe("moul");
    expect(await n.nameOf(READER)).toBeNull();
  });
  it("finds Crier's own events in its deployed source", async () => {
    const s = await schemaOf(rpc, ONYX.crier);
    expect(s.map((e) => e.type)).toEqual(expect.arrayContaining(["Noticed", "Dismissed", "Dropped", "Muted"]));
  });
  it("builds activity, refunds and block times from the indexer", async () => {
    const ix = new Indexer(ONYX);
    const items = await ix.activity(READER, { limit: 10 });
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]!.roles).toContain("to");
    const r = await ix.refunds(READER, "gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier/v1");
    expect(r.ugnot).toBeGreaterThan(0);
    const t = await ix.blockTimes([items[0]!.height]);
    expect(t.get(items[0]!.height)).toBeGreaterThan(Date.parse("2026-01-01"));
  }, 30000);
});

// Runs the real server over an in-memory transport against onyx-1.
// Skipped unless LIVE=1.
import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ONYX } from "@crier/js";
import { createServer, liveDeps } from "../src/server.ts";

const READER = "g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p";
const live = process.env.LIVE ? describe : describe.skip;

live("onyx-1", () => {
  it("answers every tool from the chain", { timeout: 60_000 }, async () => {
    const client = new Client({ name: "live", version: "0" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([createServer(liveDeps(ONYX)).connect(a), client.connect(b)]);
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const r = await client.callTool({ name, arguments: args });
      expect(r.isError, JSON.stringify(r.content)).toBeFalsy();
      return r.structuredContent as Record<string, unknown>;
    };

    const inbox = await call("crier_inbox", { who: READER });
    expect(inbox.address).toBe(READER);

    const act = await call("crier_activity", { who: READER, limit: 5 });
    expect((act.events as unknown[]).length).toBeGreaterThan(0);

    const moul = await call("crier_activity", { who: "@moul", limit: 5 });
    expect(moul.address).toBe("g1manfred47kzduec920z88wfr64ylksmdcedlf5");

    const stats = await call("crier_stats");
    expect(stats.realm).toBe(ONYX.crier);

    const ev = await call("crier_realm_events", { pkgPath: ONYX.crier });
    expect((ev.events as { type: string }[]).map((e) => e.type)).toEqual(expect.arrayContaining(["Noticed", "Dismissed", "ChannelBound"]));
    await client.close();
  });
});

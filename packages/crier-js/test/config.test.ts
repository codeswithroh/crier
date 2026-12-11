import { describe, expect, it } from "vitest";
import { MAINNET, NETWORKS, networkFor, ONYX } from "../src/index.ts";

describe("networkFor", () => {
  it("picks Onyx by short name or chain ID", () => {
    expect(networkFor("onyx")).toBe(ONYX);
    expect(networkFor("onyx-1")).toBe(ONYX);
    expect(networkFor(" ONYX ")).toBe(ONYX);
  });
  it("defaults to mainnet", () => {
    expect(networkFor("mainnet")).toBe(MAINNET);
    expect(networkFor("gnoland-1")).toBe(MAINNET);
    expect(networkFor(undefined)).toBe(MAINNET);
    expect(networkFor("typo")).toBe(MAINNET);
  });
  it("lists mainnet first and keeps the same realm path on both chains", () => {
    expect(NETWORKS[0]).toBe(MAINNET);
    expect(MAINNET.crier).toBe(ONYX.crier);
    expect(MAINNET.chainId).toBe("gnoland-1");
  });
});

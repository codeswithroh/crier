import { describe, expect, it } from "vitest";
import { parseGoString, parseGoInt, unquoteGo } from "../src/rpc.ts";
import { trustOf, realmName, refundEstimate, isAddress } from "../src/crier.ts";
import { parseUserData } from "../src/names.ts";
import { extractEmits, humanizeEvent } from "../src/schema.ts";
import { activityOf } from "../src/indexer.ts";
import { gnot, shortPath } from "../src/format.ts";

const A = "g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p";

describe("qeval decoding", () => {
  it("unquotes Go strings with every escape", () => {
    expect(unquoteGo(String.raw`a\"b\\c\ndé\x41`)).toBe('a"b\\c\ndéA');
  });
  it("parses a JSON string result from InboxJSON", () => {
    const out = String.raw`("{\"title\":\"Say \\\"hi\\\" \\u003cb\\u003e\"}" string)`;
    expect(JSON.parse(parseGoString(out))).toEqual({ title: 'Say "hi" <b>' });
  });
  it("parses ints and rejects other shapes", () => {
    expect(parseGoInt("(12 int)\n")).toBe(12);
    expect(() => parseGoString("(1 int)")).toThrow();
  });
  it("reads a UserData pointer and nil", () => {
    const out = `(&(struct{("g1manfred47kzduec920z88wfr64ylksmdcedlf5" .uverse.address),("moul" string),(false bool)} gno.land/r/sys/users.UserData) *gno.land/r/sys/users.UserData)`;
    expect(parseUserData(out)).toEqual({ address: "g1manfred47kzduec920z88wfr64ylksmdcedlf5", name: "moul" });
    expect(parseUserData("(nil *gno.land/r/sys/users.UserData)")).toBeNull();
  });
});

describe("trust", () => {
  it("ranks senders the way the realm does", () => {
    expect(trustOf("gno.land/r/gnoland/boards2/v1").trust).toBe("official");
    expect(trustOf("gno.land/r/sys/users").trust).toBe("official");
    expect(trustOf("gno.land/r/moul/home")).toEqual({ trust: "named", owner: "moul" });
    expect(trustOf(`gno.land/r/${A}/questboard`).trust).toBe("community");
    expect(trustOf(`gno.land/r/${A}/questboard`, () => "rohit")).toEqual({ trust: "named", owner: "rohit" });
    expect(trustOf(A).trust).toBe("wallet");
  });
  it("names realms without version suffixes", () => {
    expect(realmName("gno.land/r/x/questboard")).toBe("questboard");
    expect(realmName("gno.land/r/x/questboard/v3")).toBe("questboard v3");
    expect(realmName("gno.land/r/gnoland/boards2/v1")).toBe("boards2 v1");
  });
  it("validates bech32 charset", () => {
    expect(isAddress(A)).toBe(true);
    expect(isAddress("g1" + "b".repeat(38))).toBe(false); // 'b' is not in bech32
  });
});

describe("cost", () => {
  it("matches real onyx-1 dismissals", () => {
    // Notice #13 on crier/v3: Dismiss freed 258 B (25800 ugnot), tx Ww3U+WP4...
    const n = { id: 13, height: 1670576, kind: "payment" as const, from: "gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/circle", title: "You received the Weekend circle pot: 0.5 GNOT", body: "Round 1 of 2.", link: "/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/circle:c/2" };
    expect(Math.abs(refundEstimate(n) - 25800)).toBeLessThan(25800 * 0.1);
  });
  it("formats GNOT", () => {
    expect(gnot(24000)).toBe("0.024 GNOT");
    expect(gnot(100_000_000)).toBe("100 GNOT");
    expect(shortPath(`gno.land/r/${A}/crier/v3`)).toBe("r/g12q2a…d2p/crier/v3".replace("g12q2a…d2p", "g12q2a…rd2p"));
  });
});

describe("schema", () => {
  it("finds Emit calls with literal keys, nested calls and odd spacing", () => {
    const src = `package x
func A() {
  chain.Emit("Noticed",
    "id", strconv.FormatUint(n.ID, 10),
    "to", to.String(), // comma, inside (parens)
  )
  chain.Emit( "Dropped", "to", f("a,b"), "reason", reason )
  chain.Emit(evName, "x", y)
}`;
    const s = extractEmits(src, "a.gno");
    expect(s.map((e) => [e.type, e.keys])).toEqual([
      ["Noticed", ["id", "to"]],
      ["Dropped", ["to", "reason"]],
    ]);
    expect(s[0]!.line).toBe(3);
  });
  it("humanizes event names", () => {
    expect(humanizeEvent("ReplyCreate")).toBe("Reply create");
    expect(humanizeEvent("proposal_created")).toBe("Proposal created");
  });
});

describe("activity", () => {
  it("keeps only events naming the address, with its roles", () => {
    const items = activityOf(
      {
        hash: "h",
        block_height: 7,
        messages: [{ value: { __typename: "MsgCall", caller: "g1z", pkg_path: "gno.land/r/q", func: "Claim" } }],
        response: {
          events: [
            { __typename: "GnoEvent", type: "Claimed", pkg_path: "gno.land/r/q", attrs: [{ key: "poster", value: A }, { key: "hunter", value: "g1z" }] },
            { __typename: "GnoEvent", type: "Other", pkg_path: "gno.land/r/q", attrs: [{ key: "x", value: "y" }] },
            { __typename: "StorageDepositEvent" },
            null,
          ],
        },
      },
      A,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ key: "h:0", type: "Claimed", roles: ["poster"], func: "Claim", caller: "g1z" });
  });
});

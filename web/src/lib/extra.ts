// Reads @crier/js does not have yet. Kept here so the shared package stays
// untouched while other tracks depend on it.
import { DEPLOYER } from "@crier/js";
import { indexer, net, rpc } from "./chain.ts";

interface UnlockTx {
  messages: { value: { func?: string } | null }[] | null;
  response: { events: ({ __typename: string; pkg_path?: string; fee_refund?: { amount: number | string } | null; refund_withheld?: boolean } | null)[] | null } | null;
}

/**
 * Storage deposit refunded to readers by Dismiss / DismissAll, network wide.
 * Same source as Indexer.refunds (StorageUnlockEvent), without the caller filter.
 */
export async function refundedTotal(pkgPath = net.crier): Promise<{ ugnot: number; txs: number }> {
  const d = await indexer.query<{ getTransactions: UnlockTx[] | null }>(
    `query($w: FilterTransaction!) { getTransactions(where: $w, limit: 2000) {
      messages { value { ... on MsgCall { func } } }
      response { events { __typename ... on StorageUnlockEvent { pkg_path fee_refund { amount } refund_withheld } } } } }`,
    {
      w: {
        success: { eq: true },
        messages: { value: { MsgCall: { pkg_path: { eq: pkgPath } } } },
        response: { events: { StorageUnlockEvent: { pkg_path: { eq: pkgPath } } } },
      },
    },
  );
  let ugnot = 0;
  let txs = 0;
  for (const tx of d.getTransactions ?? []) {
    const fn = tx.messages?.[0]?.value?.func ?? "";
    if (fn !== "Dismiss" && fn !== "DismissAll") continue;
    txs++;
    for (const e of tx.response?.events ?? []) {
      if (e?.__typename === "StorageUnlockEvent" && e.pkg_path === pkgPath && !e.refund_withheld) ugnot += Number(e.fee_refund?.amount ?? 0);
    }
  }
  return { ugnot, txs };
}

/** True for Crier's own realms (any version). */
export function isCrierRealm(pkgPath: string): boolean {
  return pkgPath.startsWith(`gno.land/r/${DEPLOYER}/crier`);
}

const importCache = new Map<string, Promise<boolean>>();

/**
 * Does this realm's deployed source import Crier (the realm or the notice
 * package)? Read from vm/qfile, so it reflects what is on chain.
 */
export function importsCrier(pkgPath: string): Promise<boolean> {
  if (isCrierRealm(pkgPath)) return Promise.resolve(true);
  let p = importCache.get(pkgPath);
  if (!p) {
    p = (async () => {
      const files = (await rpc.qfile(pkgPath))
        .split("\n")
        .map((f) => f.trim())
        .filter((f) => f.endsWith(".gno") && !f.endsWith("_test.gno") && !f.endsWith("_filetest.gno"));
      const srcs = await Promise.all(files.map((f) => rpc.qfile(`${pkgPath}/${f}`)));
      const needle = `gno.land/r/${DEPLOYER}/crier`;
      const needle2 = `gno.land/p/${DEPLOYER}/crier`;
      return srcs.some((s) => s.includes(needle) || s.includes(needle2));
    })().catch(() => false);
    importCache.set(pkgPath, p);
  }
  return p;
}

/** Block explorer link for a transaction. */
export function txUrl(hash: string): string {
  return `https://gnoscan.io/transactions/details?txhash=${encodeURIComponent(hash)}&chainId=${net.chainId}`;
}

/** sha256 hex of a string, for BindChannel commitments. */
export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

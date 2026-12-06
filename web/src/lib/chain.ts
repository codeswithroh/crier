// One client per page load. Every read in the app goes through these.
import { Crier, GnoRpc, Indexer, Names, ONYX } from "@crier/js";

export const net = ONYX;
export const rpc = new GnoRpc(ONYX);
export const crier = new Crier(rpc);
export const indexer = new Indexer(ONYX);
export const names = new Names(rpc);

export const DEMO_ADDRESS = "g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p";

/** Which backend a failed read came from, so error states can say so. */
export type Source = "rpc" | "indexer";

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

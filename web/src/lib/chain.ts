// One client per page load. Every read in the app goes through these.
//
// The network comes from ?net=onyx|mainnet (remembered in localStorage) and
// defaults to mainnet. Switching reloads the page so every client is rebuilt.
import { Crier, GnoRpc, Indexer, Names, networkFor, type Network } from "@crier/js";

const KEY = "crier.net";

function pickNetwork(): Network {
  if (typeof window === "undefined") return networkFor(null);
  const fromUrl = new URLSearchParams(window.location.search).get("net");
  if (fromUrl) {
    const n = networkFor(fromUrl);
    try {
      localStorage.setItem(KEY, n.chainId);
    } catch {
      /* private mode: the URL still works for this load */
    }
    return n;
  }
  try {
    return networkFor(localStorage.getItem(KEY));
  } catch {
    return networkFor(null);
  }
}

export const net = pickNetwork();
export const rpc = new GnoRpc(net);
export const crier = new Crier(rpc);
export const indexer = new Indexer(net);
export const names = new Names(rpc);

/** Reload the current page on another network. */
export function switchNetwork(chainId: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("net", networkFor(chainId).chainId === "onyx-1" ? "onyx" : "mainnet");
  window.location.assign(url.toString());
}

export const DEMO_ADDRESS = "g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p";

/** Which backend a failed read came from, so error states can say so. */
export type Source = "rpc" | "indexer";

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

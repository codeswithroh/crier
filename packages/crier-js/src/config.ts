// Network endpoints and the deployed Crier paths.
//
// RPC nodes behind the public endpoint can lag each other by a few seconds
// after a deploy or a write. Reads retry (see rpc.ts) instead of trusting the
// first "invalid package path".

export interface Network {
  chainId: string;
  name: string;
  rpc: string;
  indexer: string;
  indexerWs: string;
  gnoweb: string;
  /** Crier realm package path. */
  crier: string;
  /** Shared notice package path. */
  notice: string;
  /** Gas price: ugnot per 1000 gas, from auth/gasprice. */
  gasPricePer1000: number;
}

export const DEPLOYER = "g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn";

export const ONYX: Network = {
  chainId: "onyx-1",
  name: "Onyx testnet",
  rpc: "https://rpc.onyx.testnets.gno.land:443",
  indexer: "https://indexer.onyx.testnets.gno.land/graphql/query",
  indexerWs: "wss://indexer.onyx.testnets.gno.land/graphql/query",
  gnoweb: "https://onyx.testnets.gno.land",
  crier: `gno.land/r/${DEPLOYER}/crier/v3`,
  notice: `gno.land/p/${DEPLOYER}/crier/notice`,
  gasPricePer1000: 1,
};

export const MAINNET: Network = {
  chainId: "gnoland-1",
  name: "Gno.land mainnet",
  rpc: "https://rpc.gno.land:443",
  indexer: "https://indexer.gno.land/graphql/query",
  indexerWs: "wss://indexer.gno.land/graphql/query",
  gnoweb: "https://gno.land",
  crier: `gno.land/r/${DEPLOYER}/crier/v3`,
  notice: `gno.land/p/${DEPLOYER}/crier/notice`,
  gasPricePer1000: 1,
};

/** Every network Crier is deployed on, mainnet first. */
export const NETWORKS: readonly Network[] = [MAINNET, ONYX];

/**
 * Pick a network by chain ID or short name ("mainnet", "onyx").
 * Unknown or empty values fall back to mainnet.
 */
export function networkFor(id: string | null | undefined): Network {
  const k = (id ?? "").trim().toLowerCase();
  if (k === "onyx" || k === ONYX.chainId) return ONYX;
  return MAINNET;
}

/** Storage price, ugnot per byte (vm params, `storage_price`). */
export const STORAGE_PRICE = 100;

/** 1 GNOT = 1,000,000 ugnot. */
export const UGNOT = 1_000_000;

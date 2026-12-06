// Adena wallet: connect, and sign Crier calls. Falls back to gnoweb's action
// page (which Adena also signs) when the extension is not installed.

import type { Network } from "./config.ts";
import { webPath } from "./crier.ts";

interface AdenaResponse<T = unknown> {
  code: number;
  status: "success" | "failure";
  type: string;
  message: string;
  data: T;
}

interface AdenaAccount {
  address: string;
  chainId: string;
  status: string;
}

interface AdenaTxResult {
  hash: string;
  height: string;
  deliverTx?: { ResponseBase?: { Error?: unknown; Log?: string; Events?: string } };
}

export interface Adena {
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<AdenaAccount>>;
  SwitchNetwork(chainId: string): Promise<AdenaResponse>;
  AddNetwork(n: { chainId: string; chainName: string; rpcUrl: string }): Promise<AdenaResponse>;
  DoContract(tx: {
    messages: { type: "/vm.m_call"; value: { caller: string; send: string; pkg_path: string; func: string; args: string[] } }[];
    gasFee: number;
    gasWanted: number;
    memo?: string;
  }): Promise<AdenaResponse<AdenaTxResult>>;
  On?(event: "changedAccount" | "changedNetwork", cb: (v: unknown) => void): void;
}

declare global {
  interface Window {
    adena?: Adena;
  }
}

export function adena(): Adena | undefined {
  return typeof window === "undefined" ? undefined : window.adena;
}

export class WalletError extends Error {}

/** Connect Adena and make sure it points at `net`. Returns the address. */
export async function connect(net: Network, appName = "Crier"): Promise<string> {
  const a = adena();
  if (!a) throw new WalletError("Adena is not installed");
  const est = await a.AddEstablish(appName);
  if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") throw new WalletError(est.message || "connection refused");
  let acc = await a.GetAccount();
  if (acc.status !== "success") throw new WalletError(acc.message || "no account");
  if (acc.data.chainId !== net.chainId) {
    const sw = await a.SwitchNetwork(net.chainId);
    if (sw.status !== "success") {
      await a.AddNetwork({ chainId: net.chainId, chainName: net.name, rpcUrl: net.rpc });
      await a.SwitchNetwork(net.chainId);
    }
    acc = await a.GetAccount();
  }
  return acc.data.address;
}

/** Sign and broadcast one realm call through Adena. Returns the tx hash. */
export async function call(
  net: Network,
  caller: string,
  pkgPath: string,
  func: string,
  args: string[],
  gasWanted = 10_000_000,
): Promise<{ hash: string; height: number }> {
  const a = adena();
  if (!a) throw new WalletError("Adena is not installed");
  const res = await a.DoContract({
    messages: [{ type: "/vm.m_call", value: { caller, send: "", pkg_path: pkgPath, func, args } }],
    gasFee: Math.ceil((gasWanted / 1000) * net.gasPricePer1000),
    gasWanted,
  });
  if (res.status !== "success") throw new WalletError(res.message || `${func} failed`);
  return { hash: res.data.hash, height: Number(res.data.height) };
}

/**
 * gnoweb action page for a realm function, with arguments filled in.
 * Opening it lets any gnoweb-compatible wallet sign the call.
 */
export function actionUrl(net: Network, pkgPath: string, func: string, args: Record<string, string | number> = {}): string {
  const q = Object.entries(args)
    .map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("");
  return `${net.gnoweb}${webPath(pkgPath)}$help&func=${encodeURIComponent(func)}${q}`;
}

/** gnoweb URL for a realm path, optionally with a render path. */
export function realmUrl(net: Network, pkgPath: string, renderPath = ""): string {
  return `${net.gnoweb}${webPath(pkgPath)}${renderPath ? `:${renderPath}` : ""}`;
}

/** gnoweb URL for an on-chain link stored in a notice ("/r/x/y:c/1"). */
export function linkUrl(net: Network, link: string): string {
  return link.startsWith("/") ? `${net.gnoweb}${link}` : link;
}

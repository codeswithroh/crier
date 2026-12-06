// tx-indexer reads: the zero-integration activity feed, deposits earned from
// dismissing, block times, and a live subscription.
//
// Indexer data is not consensus: it can lag the chain. Every result carries
// the height it was read at, so the UI can say how fresh it is.

import type { Network } from "./config.ts";

export interface EventAttr {
  key: string;
  value: string;
}

export interface ActivityItem {
  /** "<txhash>:<event index>", stable across reads. */
  key: string;
  hash: string;
  height: number;
  pkgPath: string;
  type: string;
  attrs: EventAttr[];
  /** Attribute keys whose value is the watched address ("to", "hunter", …). */
  roles: string[];
  /** Realm function the transaction called, when it was a MsgCall. */
  func?: string;
  caller?: string;
}

export interface Transfer {
  hash: string;
  height: number;
  from: string;
  to: string;
  /** Coins string as the bank module writes it, e.g. "5000000ugnot". */
  coins: string;
}

interface RawEvent {
  __typename: string;
  type?: string;
  pkg_path?: string;
  attrs?: EventAttr[] | null;
  from?: string;
  to?: string;
  coins?: string;
  fee_refund?: { denom: string; amount: number | string } | null;
  bytes_delta?: number;
  refund_withheld?: boolean;
}

interface RawTx {
  hash: string;
  block_height: number;
  index?: number;
  messages?: { value?: { __typename?: string; caller?: string; pkg_path?: string; func?: string } }[] | null;
  response?: { events?: (RawEvent | null)[] | null } | null;
}

const EVENT_FIELDS = `__typename
  ... on GnoEvent { type pkg_path attrs { key value } }
  ... on TransferEvent { from to coins }
  ... on StorageUnlockEvent { pkg_path bytes_delta fee_refund { denom amount } refund_withheld }`;

const TX_FIELDS = `hash block_height index
  messages { value { __typename ... on MsgCall { caller pkg_path func } } }
  response { events { ${EVENT_FIELDS} } }`;

export class Indexer {
  constructor(
    readonly net: Network,
    private readonly f: typeof fetch = (...a) => fetch(...a),
  ) {}

  async query<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const res = await this.f(this.net.indexer, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: T; errors?: { message: string }[] };
    if (!res.ok && !body.errors?.length) throw new Error(`indexer HTTP ${res.status}`);
    if (body.errors?.length) throw new Error(`indexer: ${body.errors[0]!.message}`);
    return body.data as T;
  }

  latestHeight(): Promise<number> {
    return this.query<{ latestBlockHeight: number }>("{ latestBlockHeight }").then((d) => d.latestBlockHeight);
  }

  /**
   * Every successful transaction with a realm event that names `address` in
   * any attribute. This is the zero-integration feed: realms never have to
   * import Crier for their events to show up here.
   */
  async activity(address: string, opts: { limit?: number; beforeHeight?: number } = {}): Promise<ActivityItem[]> {
    const where = {
      success: { eq: true },
      ...(opts.beforeHeight ? { block_height: { lt: opts.beforeHeight } } : {}),
      response: { events: { GnoEvent: { attrs: { value: { eq: address } } } } },
    };
    const d = await this.query<{ getTransactions: RawTx[] | null }>(
      `query($w: FilterTransaction!, $l: Int) { getTransactions(where: $w, order: { heightAndIndex: DESC }, limit: $l) { ${TX_FIELDS} } }`,
      { w: where, l: opts.limit ?? 50 },
    );
    return (d.getTransactions ?? []).flatMap((tx) => activityOf(tx, address));
  }

  /** Native GNOT transfers into `address`. */
  async transfersTo(address: string, limit = 20): Promise<Transfer[]> {
    const d = await this.query<{ getTransactions: RawTx[] | null }>(
      `query($w: FilterTransaction!, $l: Int) { getTransactions(where: $w, order: { heightAndIndex: DESC }, limit: $l) { ${TX_FIELDS} } }`,
      { w: { success: { eq: true }, response: { events: { TransferEvent: { to: { eq: address } } } } }, l: limit },
    );
    return (d.getTransactions ?? []).flatMap((tx) =>
      (tx.response?.events ?? [])
        .filter((e): e is RawEvent => !!e && e.__typename === "TransferEvent" && e.to === address)
        .map((e) => ({ hash: tx.hash, height: tx.block_height, from: e.from ?? "", to: e.to ?? "", coins: e.coins ?? "" })),
    );
  }

  /**
   * Storage deposit `address` got back by calling functions of `pkgPath`
   * (for Crier: Dismiss and DismissAll). Read from StorageUnlockEvent, the
   * chain's own record of each refund.
   */
  async refunds(address: string, pkgPath: string, limit = 500): Promise<{ ugnot: number; bytes: number; txs: number }> {
    const d = await this.query<{ getTransactions: RawTx[] | null }>(
      `query($w: FilterTransaction!, $l: Int) { getTransactions(where: $w, order: { heightAndIndex: DESC }, limit: $l) { ${TX_FIELDS} } }`,
      {
        w: {
          success: { eq: true },
          messages: { value: { MsgCall: { caller: { eq: address }, pkg_path: { eq: pkgPath } } } },
          response: { events: { StorageUnlockEvent: { pkg_path: { eq: pkgPath } } } },
        },
        l: limit,
      },
    );
    let ugnot = 0;
    let bytes = 0;
    let txs = 0;
    for (const tx of d.getTransactions ?? []) {
      const callers = (tx.messages ?? []).map((m) => m.value?.caller);
      if (!callers.includes(address)) continue;
      txs++;
      for (const e of tx.response?.events ?? []) {
        if (e?.__typename !== "StorageUnlockEvent" || e.pkg_path !== pkgPath || e.refund_withheld) continue;
        ugnot += Number(e.fee_refund?.amount ?? 0);
        bytes += Math.abs(e.bytes_delta ?? 0);
      }
    }
    return { ugnot, bytes, txs };
  }

  /** Block times for heights, as epoch ms. */
  async blockTimes(heights: number[]): Promise<Map<number, number>> {
    const uniq = [...new Set(heights)].filter((h) => h > 0);
    const out = new Map<number, number>();
    if (!uniq.length) return out;
    const d = await this.query<{ getBlocks: { height: number; time: string }[] | null }>(
      `query($w: FilterBlock!) { getBlocks(where: $w, limit: ${uniq.length}) { height time } }`,
      { w: { _or: uniq.map((h) => ({ height: { eq: h } })) } },
    );
    for (const b of d.getBlocks ?? []) out.set(b.height, Date.parse(b.time));
    return out;
  }

  /**
   * Live feed: calls `onItem` for each new event naming `address`.
   * Uses the graphql-transport-ws protocol the indexer speaks.
   * Returns a function that closes the socket.
   */
  subscribe(address: string, onItem: (item: ActivityItem) => void, onError?: (e: unknown) => void): () => void {
    const ws = new WebSocket(this.net.indexerWs, "graphql-transport-ws");
    const where = { success: { eq: true }, response: { events: { GnoEvent: { attrs: { value: { eq: address } } } } } };
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "connection_init", payload: {} }));
    };
    ws.onmessage = (m) => {
      const msg = JSON.parse(String(m.data)) as { type: string; payload?: { data?: { getTransactions?: RawTx } } };
      if (msg.type === "connection_ack") {
        ws.send(
          JSON.stringify({
            id: "crier",
            type: "subscribe",
            payload: {
              query: `subscription($w: FilterTransaction!) { getTransactions(where: $w) { ${TX_FIELDS} } }`,
              variables: { w: where },
            },
          }),
        );
      } else if (msg.type === "next") {
        const tx = msg.payload?.data?.getTransactions;
        if (tx) for (const item of activityOf(tx, address)) onItem(item);
      } else if (msg.type === "ping") {
        ws.send(JSON.stringify({ type: "pong" }));
      } else if (msg.type === "error") {
        onError?.(msg.payload);
      }
    };
    ws.onerror = (e) => onError?.(e);
    return () => ws.close();
  }
}

/** Events in one transaction that name `address`. */
export function activityOf(tx: RawTx, address: string): ActivityItem[] {
  const call = (tx.messages ?? []).map((m) => m.value).find((v) => v?.__typename === "MsgCall");
  const out: ActivityItem[] = [];
  (tx.response?.events ?? []).forEach((e, i) => {
    if (!e || e.__typename !== "GnoEvent" || !e.pkg_path) return;
    const attrs = e.attrs ?? [];
    const roles = attrs.filter((a) => a.value === address).map((a) => a.key);
    if (!roles.length) return;
    out.push({
      key: `${tx.hash}:${i}`,
      hash: tx.hash,
      height: tx.block_height,
      pkgPath: e.pkg_path,
      type: e.type ?? "",
      attrs,
      roles,
      func: call?.func,
      caller: call?.caller,
    });
  });
  return out;
}

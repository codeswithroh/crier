// Crier realm events from the tx-indexer, read in height order from a cursor.
// Polling is the source of truth; the websocket only says "poll now".

import { Indexer, type Network } from "@crier/js";

export interface CrierEvent {
  type: string;
  attrs: Record<string, string>;
  height: number;
  hash: string;
}

export interface EventSource {
  latestHeight(): Promise<number>;
  /** Events at heights in (cursor, next], and the new cursor. */
  since(cursor: number): Promise<{ events: CrierEvent[]; cursor: number }>;
}

interface RawTx {
  hash: string;
  block_height: number;
  response?: { events?: ({ __typename: string; type?: string; pkg_path?: string; attrs?: { key: string; value: string }[] | null } | null)[] | null } | null;
}

/** Crier events in one transaction, in emit order. */
export function crierEventsOf(tx: RawTx, pkgPath: string): CrierEvent[] {
  return (tx.response?.events ?? [])
    .filter((e) => e?.__typename === "GnoEvent" && e.pkg_path === pkgPath)
    .map((e) => ({
      type: e!.type ?? "",
      attrs: Object.fromEntries((e!.attrs ?? []).map((a) => [a.key, a.value])),
      height: tx.block_height,
      hash: tx.hash,
    }));
}

/**
 * Picks the next cursor for a page of transactions sorted by height.
 * When the page is full, the last height may be cut off mid-block, so the
 * cursor stops one block short and that block is read again next time.
 */
export function pageCursor(txs: { block_height: number }[], limit: number, cursor: number, latest: number): { keep: number; cursor: number } {
  if (txs.length < limit) return { keep: txs.length, cursor: Math.max(cursor, latest) };
  const last = txs[txs.length - 1]!.block_height;
  const keep = txs.filter((t) => t.block_height < last).length;
  // One block filled the whole page. The caller reads that block whole.
  if (keep === 0) return { keep: txs.length, cursor: last };
  return { keep, cursor: last - 1 };
}

export class IndexerSource implements EventSource {
  readonly ix: Indexer;

  constructor(
    readonly net: Network,
    private readonly limit = 100,
    f?: typeof fetch,
  ) {
    this.ix = new Indexer(net, f);
  }

  latestHeight(): Promise<number> {
    return this.ix.latestHeight();
  }

  private async txs(height: Record<string, number>, limit: number): Promise<RawTx[]> {
    const d = await this.ix.query<{ getTransactions: RawTx[] | null }>(
      `query($w: FilterTransaction!, $l: Int) { getTransactions(where: $w, order: { heightAndIndex: ASC }, limit: $l) {
        hash block_height response { events { __typename ... on GnoEvent { type pkg_path attrs { key value } } } } } }`,
      {
        w: {
          success: { eq: true },
          block_height: height,
          response: { events: { GnoEvent: { pkg_path: { eq: this.net.crier } } } },
        },
        l: limit,
      },
    );
    return d.getTransactions ?? [];
  }

  async since(cursor: number): Promise<{ events: CrierEvent[]; cursor: number }> {
    const latest = await this.ix.latestHeight();
    if (latest <= cursor) return { events: [], cursor };
    let txs = await this.txs({ gt: cursor, lt: latest + 1 }, this.limit);
    const page = pageCursor(txs, this.limit, cursor, latest);
    if (page.keep === txs.length && txs.length === this.limit && page.cursor === txs[0]!.block_height) {
      // One block filled the page and may hold more: read that block whole.
      txs = await this.txs({ eq: page.cursor }, 100_000);
      page.keep = txs.length;
    }
    return { events: txs.slice(0, page.keep).flatMap((tx) => crierEventsOf(tx, this.net.crier)), cursor: page.cursor };
  }

  /**
   * Calls `nudge` whenever the indexer pushes a new Crier transaction.
   * Reconnects with backoff. Returns a function that stops it.
   */
  watch(nudge: () => void, log: (m: string) => void = () => {}): () => void {
    let ws: WebSocket | undefined;
    let stopped = false;
    let delay = 1000;
    const open = () => {
      if (stopped) return;
      ws = new WebSocket(this.net.indexerWs, "graphql-transport-ws");
      ws.onopen = () => ws!.send(JSON.stringify({ type: "connection_init", payload: {} }));
      ws.onmessage = (m) => {
        let msg: { type: string };
        try {
          msg = JSON.parse(String(m.data)) as { type: string };
        } catch {
          return; // a garbled frame must not crash the process; polling still runs
        }
        if (msg.type === "connection_ack") {
          delay = 1000;
          ws!.send(
            JSON.stringify({
              id: "crier-bridge",
              type: "subscribe",
              payload: {
                query: `subscription($w: FilterTransaction!) { getTransactions(where: $w) { hash } }`,
                variables: { w: { success: { eq: true }, response: { events: { GnoEvent: { pkg_path: { eq: this.net.crier } } } } } },
              },
            }),
          );
        } else if (msg.type === "next") nudge();
        else if (msg.type === "ping") ws!.send(JSON.stringify({ type: "pong" }));
      };
      ws.onclose = () => {
        if (stopped) return;
        log(`indexer websocket closed, retrying in ${delay / 1000}s (polling continues)`);
        setTimeout(open, delay);
        delay = Math.min(delay * 2, 60_000);
      };
      ws.onerror = () => {}; // onclose follows
    };
    open();
    return () => {
      stopped = true;
      ws?.close();
    };
  }
}

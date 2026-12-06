import { gnot } from "@crier/js";
import { crier, indexer } from "../../lib/chain.ts";
import { refundedTotal } from "../../lib/extra.ts";
import { useLoad } from "../../lib/useLoad.ts";

export function LiveStrip() {
  const stats = useLoad("rpc", () => crier.stats(), []);
  const refunded = useLoad("indexer", () => refundedTotal(), []);
  const head = useLoad("indexer", () => indexer.latestHeight(), []);
  const s = stats.data;
  const cells: { label: string; value: string | undefined; failed?: boolean }[] = [
    { label: "notices sent", value: s?.sent.toLocaleString(), failed: !!stats.error },
    { label: "in inboxes now", value: s?.live.toLocaleString(), failed: !!stats.error },
    { label: "senders", value: s?.senders.length.toLocaleString(), failed: !!stats.error },
    { label: "deposit refunded to readers", value: refunded.data ? gnot(refunded.data.ugnot) : undefined, failed: !!refunded.error },
  ];
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-2.5 text-[11px] font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="relative size-2 rounded-full bg-payment">
            <span className="absolute inset-0 animate-ping rounded-full bg-payment/60" />
          </span>
          Live from onyx-1
        </span>
        <span className="font-mono">{head.data ? `block #${head.data.toLocaleString()}` : " "}</span>
      </div>
      <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
        {cells.map((c) => (
          <div key={c.label} className="bg-white px-5 py-4">
            <dd className="tnum text-2xl font-semibold tracking-tight">
              {c.value ?? (c.failed ? <span className="text-base text-faint">unavailable</span> : <span className="skeleton inline-block h-7 w-16 align-middle" />)}
            </dd>
            <dt className="mt-0.5 text-xs text-muted">{c.label}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

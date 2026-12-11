import type { ReactNode } from "react";
import { RotateCw, ServerCrash, type LucideIcon } from "lucide-react";
import { net, type Source } from "../lib/chain.ts";

const SOURCE: Record<Source, string> = {
  rpc: `Gno RPC (${new URL(net.rpc).hostname})`,
  indexer: `tx-indexer (${new URL(net.indexer).hostname})`,
};

export function ErrorState({ source, error, retry, compact }: { source: Source; error: string; retry: () => void; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-start gap-2 rounded-xl border border-bell/25 bg-bell-soft/60 ${compact ? "p-3" : "p-4"}`}>
      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
        <ServerCrash className="size-4 text-bell" />
        {source === "rpc" ? "RPC read failed" : "Indexer read failed"}
      </div>
      <p className="text-xs text-muted">
        {SOURCE[source]}: <span className="font-mono">{error.slice(0, 160)}</span>
      </p>
      <button onClick={retry} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold shadow-sm ring-1 ring-line hover:ring-line-strong">
        <RotateCw className="size-3.5" /> Retry
      </button>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-bg ring-1 ring-line">
        <Icon className="size-5 text-muted" />
      </div>
      <p className="text-sm font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-xs text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ n = 3, h = "h-14" }: { n?: number; h?: string }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`skeleton ${h}`} />
      ))}
    </div>
  );
}

import { ago } from "@crier/js";
import { POLL_MS, useAccount } from "../lib/account.tsx";
import { Card, CardHead } from "./Card.tsx";

export function LiveStatus() {
  const acc = useAccount();
  const h = acc.head.data;
  const lagS = h?.time ? Math.max(0, Math.round((Date.now() - h.time) / 1000)) : undefined;
  const fresh = lagS !== undefined && lagS < 60;
  return (
    <Card>
      <CardHead title="Live status" hint="Indexer data is not consensus; it can trail the chain." />
      <dl className="space-y-2.5 text-sm">
        <Row label="Indexer height">
          {acc.head.error ? <span className="text-bell">unreachable</span> : h ? <span className="font-mono">#{h.height.toLocaleString()}</span> : <span className="skeleton inline-block h-4 w-20" />}
        </Row>
        <Row label="Latest block">
          {h?.time ? (
            <span className="inline-flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${fresh ? "bg-payment" : "bg-action"}`} />
              {ago(h.time)}
            </span>
          ) : (
            "–"
          )}
        </Row>
        <Row label="Live feed">
          <span className="inline-flex items-center gap-1.5">
            <span className={`relative size-2 rounded-full ${acc.live === "on" ? "bg-payment" : acc.live === "error" ? "bg-bell" : "bg-faint"}`}>
              {acc.live === "on" && <span className="absolute inset-0 animate-ping rounded-full bg-payment/60" />}
            </span>
            {acc.live === "on" ? `polling every ${POLL_MS / 1000} s` : acc.live === "error" ? "indexer unreachable" : "starting"}
          </span>
        </Row>
        <Row label="Events this session">
          <span className="tnum font-mono">{acc.liveCount}</span>
        </Row>
        <Row label="Inbox read">
          {acc.inbox.error ? <span className="text-bell">RPC error</span> : acc.inbox.loading ? "reading…" : <span className="text-payment">ok, from RPC</span>}
        </Row>
      </dl>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

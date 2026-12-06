import { useMemo, useState } from "react";
import { Link } from "react-router";
import { CheckCheck, Inbox as InboxIcon } from "lucide-react";
import { KINDS, gnot, refundEstimate, shortAddr, DISMISS_GAS_WANTED, type Kind } from "@crier/js";
import { realmName } from "../../lib/realm.ts";
import { useAccount } from "../../lib/account.tsx";
import { KIND_META } from "../../lib/kinds.ts";
import { DEMO_ADDRESS, net } from "../../lib/chain.ts";
import { NoticeCard } from "../../components/NoticeCard.tsx";
import { WriteAction } from "../../components/WriteAction.tsx";
import { Confirm } from "../../components/Drawer.tsx";
import { EmptyState, ErrorState, SkeletonRows } from "../../components/States.tsx";
import { PageTitle } from "../../components/PageTitle.tsx";

const MIN_FEE = DISMISS_GAS_WANTED / 1000; // ugnot at 1 ugnot per 1000 gas

export function InboxPage() {
  const acc = useAccount();
  const [kind, setKind] = useState<Kind | "all">("all");
  const [sender, setSender] = useState("all");
  const [confirm, setConfirm] = useState(false);
  const ib = acc.inbox.data;
  const all = ib?.notices ?? [];
  const senders = useMemo(() => [...new Set(all.map((n) => n.from))], [all]);
  const shown = all.filter((n) => (kind === "all" || n.kind === kind) && (sender === "all" || n.from === sender));
  const total = all.reduce((s, n) => s + refundEstimate(n), 0);
  const gasAll = Math.min(40_000_000, 8_000_000 + all.length * 1_000_000);

  const dismissAll = {
    func: "DismissAll" as const,
    args: [],
    gasWanted: gasAll,
    done: `Dismissed ${all.length} notices, ~${gnot(total)} back`,
    landed: (x: { notices: unknown[] }) => x.notices.length === 0,
  };

  return (
    <>
      <PageTitle
        title="Inbox"
        right={
          all.length > 0 && (
            <WriteAction
              id="dismissAll"
              formArgs={{}}
              spec={dismissAll}
              onClick={() => setConfirm(true)}
              className="rounded-xl bg-bell px-3.5 py-2 text-sm font-semibold text-white shadow-[0_10px_30px_-12px_rgb(204_65_25/0.7)] hover:brightness-105"
            >
              <CheckCheck className="size-4" /> Dismiss all · collect ~{gnot(total)}
            </WriteAction>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterChip active={kind === "all"} onClick={() => setKind("all")} label="All" count={all.length} />
        {KINDS.map((k) => (
          <FilterChip key={k} active={kind === k} onClick={() => setKind(k)} label={KIND_META[k].label} count={all.filter((n) => n.kind === k).length} color={KIND_META[k].color} />
        ))}
        {senders.length > 1 && (
          <select
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            aria-label="Filter by sender"
            className="ml-auto h-8 max-w-full rounded-full border border-line bg-white px-3 text-xs font-medium"
          >
            <option value="all">All senders ({senders.length})</option>
            {senders.map((s) => (
              <option key={s} value={s}>
                {s.includes("/") ? realmName(s) : shortAddr(s)}
              </option>
            ))}
          </select>
        )}
      </div>

      {acc.inbox.error ? (
        <ErrorState source="rpc" error={acc.inbox.error} retry={acc.inbox.reload} />
      ) : !ib ? (
        <SkeletonRows n={4} h="h-36" />
      ) : shown.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={InboxIcon}
            title={all.length ? "No notices match these filters" : "Inbox zero"}
            text={all.length ? undefined : `${ib.cleared} dismissed so far. New notices land here when a realm calls crier.Notify for this address.`}
            action={
              all.length ? (
                <button onClick={() => (setKind("all"), setSender("all"))} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">
                  Clear filters
                </button>
              ) : acc.address !== DEMO_ADDRESS ? (
                <Link to={`/app/${DEMO_ADDRESS}/inbox`} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">
                  Try the demo inbox
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map((n) => (
            <NoticeCard key={n.id} n={n} muted={ib.muted.includes(n.from)} />
          ))}
        </div>
      )}

      <Confirm
        open={confirm}
        title={`Dismiss ${all.length} notices?`}
        confirm={`Dismiss all, collect ~${gnot(total)}`}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          void acc.write("dismissAll", dismissAll);
        }}
      >
        <p>They are removed from this inbox for good. The chain refunds their storage deposit to you.</p>
        <dl className="mt-3 space-y-1 rounded-xl bg-bg p-3 font-mono text-xs text-ink">
          <Line k="Deposit back (est.)" v={`+${gnot(total)}`} />
          <Line k="Gas fee (max)" v={`-${gnot(Math.ceil((gasAll / 1000) * net.gasPricePer1000))}`} />
          <Line k="Net" v={gnot(total - Math.ceil((gasAll / 1000) * net.gasPricePer1000))} strong />
        </dl>
        <p className="mt-2 text-xs">One Dismiss at the minimum fee costs {gnot(MIN_FEE)}.</p>
      </Confirm>
    </>
  );
}

function Line({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "border-t border-line pt-1 font-semibold" : ""}`}>
      <dt className="text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function FilterChip({ active, onClick, label, count, color }: { active: boolean; onClick: () => void; label: string; count: number; color?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
        active ? "bg-ink text-white" : "border border-line bg-white text-muted hover:text-ink"
      }`}
    >
      {color && <span className="size-2 rounded-full" style={{ background: color }} />}
      {label}
      <span className={`tnum ${active ? "text-white/70" : "text-faint"}`}>{count}</span>
    </button>
  );
}

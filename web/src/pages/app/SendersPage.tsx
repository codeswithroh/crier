import { useEffect, useState } from "react";
import { ArrowUpRight, FileCode2, Search, Users } from "lucide-react";
import { realmUrl, schemaOf, type EventSchema, type SenderStats } from "@crier/js";
import { useAccount } from "../../lib/account.tsx";
import { crier, net, rpc } from "../../lib/chain.ts";
import { useLoad } from "../../lib/useLoad.ts";
import { Card, CardHead } from "../../components/Card.tsx";
import { Sender } from "../../components/TrustBadge.tsx";
import { Stat } from "../../components/Stat.tsx";
import { CopyButton } from "../../components/CopyButton.tsx";
import { EmptyState, ErrorState, SkeletonRows } from "../../components/States.tsx";
import { PageTitle } from "../../components/PageTitle.tsx";

export function SendersPage() {
  const stats = useLoad("rpc", () => crier.stats(), []);
  const s = stats.data;
  const senders = [...(s?.senders ?? [])].sort((a, b) => b.sent - a.sent);
  const firstRealm = senders.find((x) => x.fromCode)?.from;
  return (
    <>
      <PageTitle title="Senders" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat tone="ink" label="Notices sent" value={s?.sent ?? "–"} caption="through crier/v3, all inboxes" loading={!s && !stats.error} />
        <Stat label="In inboxes now" value={s?.live ?? "–"} caption="deposit still locked" loading={!s && !stats.error} />
        <Stat label="Dismissed" value={s?.dismissed ?? "–"} caption={s && s.sent ? `${Math.round((s.dismissed / s.sent) * 100)}% return rate` : " "} loading={!s && !stats.error} />
        <Stat label="Senders" value={s?.senders.length ?? "–"} caption={s ? senderSplit(s.senders) : " "} loading={!s && !stats.error} />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHead title="Who sends notices" hint="Return = dismissed ÷ sent. Dropped = muted, inbox full (100) or over 20 unread from one sender." />
          {stats.error ? (
            <ErrorState source="rpc" error={stats.error} retry={stats.reload} />
          ) : !s ? (
            <SkeletonRows n={4} h="h-12" />
          ) : senders.length === 0 ? (
            <EmptyState icon={Users} title="No sender has used crier/v3 yet" />
          ) : (
            <SenderTable rows={senders} />
          )}
        </Card>
        <div className="xl:col-span-5">
          <Builder initial={firstRealm} />
        </div>
      </div>
    </>
  );
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function senderSplit(senders: SenderStats[]): string {
  const realms = senders.filter((x) => x.fromCode).length;
  return `${plural(realms, "realm", "realms")}, ${plural(senders.length - realms, "wallet", "wallets")}`;
}

function SenderTable({ rows }: { rows: SenderStats[] }) {
  const acc = useAccount();
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-faint">
            <th className="px-2 pb-2 font-semibold">Sender</th>
            <th className="w-10 px-1.5 pb-2 text-right font-semibold sm:w-14 sm:px-2">Sent</th>
            <th className="w-10 px-1.5 pb-2 text-right font-semibold sm:w-14 sm:px-2">Read</th>
            <th className="hidden w-20 px-2 pb-2 text-right font-semibold sm:table-cell">Dropped</th>
            <th className="w-12 px-1.5 pb-2 text-right font-semibold sm:w-36 sm:px-2 sm:text-left"><span className="sm:hidden">Ret.</span><span className="hidden sm:inline">Return</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => {
            const rate = r.sent ? r.dismissed / r.sent : 0;
            return (
              <tr key={r.from}>
                <td className="overflow-hidden py-2.5 pl-2 pr-1">
                  <Sender from={r.from} nameOf={acc.nameOf} />
                </td>
                <td className="tnum px-1.5 py-2.5 text-right font-mono sm:px-2">{r.sent}</td>
                <td className="tnum px-1.5 py-2.5 text-right font-mono sm:px-2">{r.dismissed}</td>
                <td className={`tnum hidden px-2 py-2.5 text-right font-mono sm:table-cell ${r.dropped ? "text-bell" : "text-faint"}`}>{r.dropped}</td>
                <td className="px-1.5 py-2.5 sm:px-2">
                  <div className="flex items-center justify-end gap-2">
                    <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-[#F0EEE9] sm:block">
                      <div className="h-full rounded-full bg-payment" style={{ width: `${Math.round(rate * 100)}%` }} />
                    </div>
                    <span className="tnum w-9 text-right font-mono text-xs text-muted">{Math.round(rate * 100)}%</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Builder({ initial }: { initial?: string }) {
  const [input, setInput] = useState(initial ?? "");
  const [path, setPath] = useState(initial ?? "");
  useEffect(() => {
    if (initial && !path) {
      setPath(initial);
      setInput(initial);
    }
  }, [initial, path]);
  const schema = useLoad<EventSchema[] | null>("rpc", () => (path ? schemaOf(rpc, path) : Promise.resolve(null)), [path]);

  const first = schema.data?.[0];
  const snippet = `import (
\t"${net.notice}"
\t"${net.crier}"
)

// in a crossing function${first ? `, next to chain.Emit("${first.type}", …)` : ""}:
crier.Notify(cross(cur), to, string(notice.Action),
\t"Your turn", "",
\tnotice.ActionLink("${path || "gno.land/r/you/app"}", "Approve", "id", "1"))`;

  return (
    <Card>
      <CardHead title="Builder" hint="Events read from the realm's deployed source (vm/qfile). On Gno the source is the ABI." />
      <form
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          setPath(input.trim().replace(/^https?:\/\/[^/]+/, "").replace(/^\/r\//, "gno.land/r/"));
        }}
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="gno.land/r/you/realm"
          aria-label="Realm path"
          spellCheck={false}
          className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-20 font-mono text-[12.5px] outline-none transition focus:border-ink/40 focus:ring-4 focus:ring-bell/15"
        />
        <button className="absolute right-1 top-1/2 -translate-y-1/2 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white">Read</button>
      </form>

      <div className="mt-4">
        {!path ? (
          <EmptyState icon={FileCode2} title="Enter a realm path" text="You get its events and a Notify call with the path filled in." />
        ) : schema.error ? (
          <ErrorState compact source="rpc" error={schema.error} retry={schema.reload} />
        ) : !schema.data ? (
          <SkeletonRows n={3} h="h-8" />
        ) : schema.data.length === 0 ? (
          <p className="rounded-xl bg-bg p-3 text-xs text-muted">No chain.Emit calls in this realm's source.</p>
        ) : (
          <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-xl ring-1 ring-line">
            {schema.data.map((e) => (
              <li key={e.type} className="flex items-start justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="font-mono text-[12.5px] font-medium">{e.type}</p>
                  <p className="mt-0.5 flex flex-wrap gap-1">
                    {e.keys.map((k, i) => (
                      <span key={`${k}${i}`} className="rounded bg-bg px-1 font-mono text-[10.5px] text-muted">
                        {k}
                      </span>
                    ))}
                  </p>
                </div>
                <a
                  href={`${realmUrl(net, path)}/${e.file}#L${e.line}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-faint hover:text-ink"
                >
                  {e.file}:{e.line} <ArrowUpRight className="size-3" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl bg-ink">
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
          <span className="font-mono text-[11px] text-white/50">notify.gno</span>
          <CopyButton text={snippet} className="text-white/70 hover:bg-white/10 hover:text-white" />
        </div>
        <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed text-[#EDEBE6]">{snippet}</pre>
      </div>
    </Card>
  );
}

import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, Bell, CheckCheck, Coins, Inbox, PiggyBank, Radio, Sparkles } from "lucide-react";
import { KINDS, gnot, humanizeEvent, linkUrl, refundEstimate, type ActivityItem, type Notice } from "@crier/js";
import { realmName } from "../../lib/realm.ts";
import { useAccount } from "../../lib/account.tsx";
import { DEMO_ADDRESS, net } from "../../lib/chain.ts";
import { KIND_META, kindMeta } from "../../lib/kinds.ts";
import { whenLabel } from "../../lib/time.ts";
import { isCrierRealm } from "../../lib/extra.ts";
import { Stat } from "../../components/Stat.tsx";
import { Card, CardHead } from "../../components/Card.tsx";
import { Ring } from "../../components/Ring.tsx";
import { BarList } from "../../components/BarList.tsx";
import { Sender } from "../../components/TrustBadge.tsx";
import { EmptyState, ErrorState, SkeletonRows } from "../../components/States.tsx";
import { NewChip } from "../../components/KindChip.tsx";
import { LiveStatus } from "../../components/LiveStatus.tsx";
import { PageTitle } from "../../components/PageTitle.tsx";

export function Overview() {
  const acc = useAccount();
  const ib = acc.inbox.data;
  const notices = ib?.notices ?? [];
  const collectable = notices.reduce((s, n) => s + refundEstimate(n), 0);

  return (
    <>
      <PageTitle
        title="Overview"
        right={
          acc.newCount > 0 ? (
            <button onClick={acc.markSeen} className="inline-flex items-center gap-1.5 rounded-full bg-bell-soft px-3 py-1 text-xs font-semibold text-bell">
              <Sparkles className="size-3.5" /> {acc.newCount} new since your last visit · mark seen
            </button>
          ) : undefined
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        <Stat tone="bell" label="Unread" icon={Bell} value={ib?.unread ?? "–"} caption={ib ? `of ${ib.received} received` : " "} loading={!ib && !acc.inbox.error} />
        <Stat label="Received" icon={Inbox} value={ib?.received ?? "–"} caption="all time, this inbox" loading={!ib && !acc.inbox.error} />
        <Stat label="Dismissed" icon={CheckCheck} value={ib?.cleared ?? "–"} caption={ib && ib.received ? `${Math.round((ib.cleared / ib.received) * 100)}% read and cleared` : "nothing cleared yet"} loading={!ib && !acc.inbox.error} />
        <Stat
          tone="ink"
          label="Collect now"
          icon={Coins}
          value={gnot(collectable, { unit: false })}
          unit="GNOT"
          caption={notices.length ? `est. deposit on ${notices.length} unread` : "inbox is clear"}
          loading={!ib && !acc.inbox.error}
        />
        <div className="col-span-2 sm:col-span-1">
          <Stat
            label="Refunded so far"
            icon={PiggyBank}
            value={acc.refunds.data ? gnot(acc.refunds.data.ugnot, { unit: false }) : "–"}
            unit="GNOT"
            caption={acc.refunds.error ? "indexer unreachable" : acc.refunds.data ? `${acc.refunds.data.txs} dismiss txs, from the chain` : " "}
            loading={acc.refunds.loading && !acc.refunds.data}
          />
        </div>
      </div>
      {acc.inbox.error && (
        <div className="mt-4">
          <ErrorState source="rpc" error={acc.inbox.error} retry={acc.inbox.reload} />
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-4 md:grid-cols-2">
            <KindRing notices={notices} loading={!ib && !acc.inbox.error} />
            <BySender notices={notices} loading={!ib && !acc.inbox.error} />
          </div>
          <Timeline />
        </div>
        <div className="space-y-4 lg:col-span-4">
          <NextActions />
          <LiveStatus />
        </div>
      </div>
    </>
  );
}

function KindRing({ notices, loading }: { notices: Notice[]; loading: boolean }) {
  const counts = KINDS.map((k) => ({ key: k, value: notices.filter((n) => n.kind === k).length, color: KIND_META[k].color }));
  return (
    <Card>
      <CardHead title="Unread by kind" />
      {loading ? (
        <div className="flex items-center gap-6">
          <div className="skeleton size-[148px] !rounded-full" />
          <SkeletonRows n={4} h="h-4" />
        </div>
      ) : (
        <div className="flex items-center gap-6">
          <Ring
            slices={counts}
            center={
              <>
                <span className="tnum text-3xl font-semibold leading-none">{notices.length}</span>
                <span className="mt-1 text-[11px] text-muted">unread</span>
              </>
            }
          />
          <ul className="flex-1 space-y-2.5">
            {counts.map((c) => (
              <li key={c.key} className="flex items-center gap-2 text-sm">
                <span className="size-2.5 rounded-[3px]" style={{ background: c.color }} />
                <span className="flex-1 text-muted">{KIND_META[c.key].label}</span>
                <span className="tnum font-semibold">{c.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function BySender({ notices, loading }: { notices: Notice[]; loading: boolean }) {
  const acc = useAccount();
  const by = new Map<string, number>();
  for (const n of notices) by.set(n.from, (by.get(n.from) ?? 0) + 1);
  const rows = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <Card>
      <CardHead title="Unread by sender" hint="Sender path stamped by the VM" />
      {loading ? (
        <SkeletonRows n={4} h="h-7" />
      ) : rows.length ? (
        <BarList
          rows={rows.map(([from, n]) => ({
            key: from,
            label: <Sender from={from} nameOf={acc.nameOf} />,
            value: n,
          }))}
        />
      ) : (
        <EmptyState icon={Inbox} title="No unread notices" text="Senders show up here when a realm calls crier.Notify for this address." />
      )}
    </Card>
  );
}

type Entry = { key: string; height: number; notice?: Notice; act?: ActivityItem };

function Timeline() {
  const acc = useAccount();
  const notices = acc.inbox.data?.notices ?? [];
  const acts = (acc.activity.data ?? []).filter((a) => !isCrierRealm(a.pkgPath));
  const entries: Entry[] = [
    ...notices.map((n) => ({ key: `n${n.id}`, height: n.height, notice: n })),
    ...acts.map((a) => ({ key: a.key, height: a.height, act: a })),
  ]
    .sort((a, b) => b.height - a.height)
    .slice(0, 8);
  const loading = (!acc.inbox.data && !acc.inbox.error) || (!acc.activity.data && !acc.activity.error);
  const base = `/app/${encodeURIComponent(acc.who)}`;
  return (
    <Card>
      <CardHead
        title="Recent"
        hint="Notices in your inbox and events from realms that name you"
        right={
          <Link to={`${base}/activity`} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-muted hover:text-ink">
            All activity <ArrowRight className="size-3.5" />
          </Link>
        }
      />
      {acc.activity.error && <ErrorState compact source="indexer" error={acc.activity.error} retry={acc.activity.reload} />}
      {loading ? (
        <SkeletonRows n={5} h="h-10" />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={Radio}
          title="Nothing on chain names this address yet"
          action={
            acc.address !== DEMO_ADDRESS ? (
              <Link to={`/app/${DEMO_ADDRESS}`} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">
                Try the demo inbox
              </Link>
            ) : undefined
          }
        />
      ) : (
        <ol className="relative ml-1.5 border-l border-line">
          {entries.map((e) => (
            <li key={e.key} className="relative pb-4 pl-5 last:pb-0">
              <span
                className="absolute -left-[5px] top-1.5 size-[9px] rounded-full ring-4 ring-white"
                style={{ background: e.notice ? kindMeta(e.notice.kind).color : "#A3A19B" }}
              />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <span className="truncate">{e.notice ? e.notice.title : humanizeEvent(e.act!.type)}</span>
                    {(e.notice ? acc.isNewNotice(e.notice) : acc.isNewActivity(e.act!)) && <NewChip />}
                  </p>
                  <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted">
                    <span className="shrink-0 whitespace-nowrap">{e.notice ? "from" : `you: ${e.act!.roles.join(", ")} in`}</span>
                    {e.notice ? <Sender from={e.notice.from} nameOf={acc.nameOf} /> : <span className="truncate">{realmName(e.act!.pkgPath)}</span>}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-faint">{whenLabel(acc.times, e.height)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function NextActions() {
  const acc = useAccount();
  const todo = (acc.inbox.data?.notices ?? []).filter((n) => n.kind === "action").slice(0, 4);
  return (
    <Card>
      <CardHead title="Your turn" hint="Action notices, newest first" />
      {!acc.inbox.data && !acc.inbox.error ? (
        <SkeletonRows n={3} h="h-12" />
      ) : todo.length === 0 ? (
        <EmptyState icon={CheckCheck} title="Nothing waiting on you" />
      ) : (
        <ul className="space-y-2">
          {todo.map((n) => (
            <li key={n.id} className="flex items-center gap-3 rounded-xl bg-bg/70 p-2.5 ring-1 ring-line">
              <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: kindMeta(n.kind).color }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{n.title}</p>
                <p className="truncate text-xs text-muted">
                  {realmName(n.from)} · {whenLabel(acc.times, n.height)}
                </p>
              </div>
              {n.link && (
                <a
                  href={linkUrl(net, n.link)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  Open <ArrowUpRight className="size-3" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

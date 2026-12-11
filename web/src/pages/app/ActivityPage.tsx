import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Eye, EyeOff, Loader2, Radio } from "lucide-react";
import { humanizeEvent, isAddress, realmUrl, type ActivityItem } from "@crier/js";
import { useAccount } from "../../lib/account.tsx";
import { indexer, net } from "../../lib/chain.ts";
import { importsCrier, isCrierRealm, txUrl } from "../../lib/extra.ts";
import { clock, dayLabel, whenLabel } from "../../lib/time.ts";
import { Card } from "../../components/Card.tsx";
import { Sender } from "../../components/TrustBadge.tsx";
import { Addr } from "../../components/Addr.tsx";
import { NewChip } from "../../components/KindChip.tsx";
import { EmptyState, ErrorState, SkeletonRows } from "../../components/States.tsx";
import { PageTitle } from "../../components/PageTitle.tsx";

export function ActivityPage() {
  const acc = useAccount();
  const [showMuted, setShowMuted] = useState(false);
  const [showCrier, setShowCrier] = useState(false);
  const [older, setOlder] = useState<ActivityItem[]>([]);
  const [more, setMore] = useState<"idle" | "loading" | "done" | "error">("idle");
  const items = useMemo(() => {
    const seen = new Set<string>();
    return [...(acc.activity.data ?? []), ...older].filter((a) => !seen.has(a.key) && seen.add(a.key));
  }, [acc.activity.data, older]);
  const muted = new Set(acc.inbox.data?.muted ?? []);

  const realms = useMemo(() => [...new Set(items.map((a) => a.pkgPath))], [items]);
  const [imports, setImports] = useState<Map<string, boolean>>(new Map());
  useEffect(() => {
    let live = true;
    void Promise.all(realms.map(async (p) => [p, await importsCrier(p)] as const)).then((r) => live && setImports(new Map(r)));
    return () => {
      live = false;
    };
  }, [realms]);
  const outside = realms.filter((p) => !isCrierRealm(p));
  const never = outside.filter((p) => imports.get(p) === false).length;

  const crierCount = items.filter((a) => isCrierRealm(a.pkgPath)).length;
  const mutedCount = items.filter((a) => muted.has(a.pkgPath)).length;
  const visible = items.filter((a) => (showCrier || !isCrierRealm(a.pkgPath)) && (showMuted || !muted.has(a.pkgPath)));

  const groups = useMemo(() => {
    const g = new Map<string, ActivityItem[]>();
    for (const a of visible) {
      const d = dayLabel(acc.times.get(a.height));
      g.set(d, [...(g.get(d) ?? []), a]);
    }
    return [...g.entries()];
  }, [visible, acc.times]);

  const loadMore = async () => {
    const last = items[items.length - 1];
    if (!last) return;
    setMore("loading");
    try {
      const next = await indexer.activity(acc.address, { limit: 50, beforeHeight: last.height });
      setOlder((o) => [...o, ...next]);
      setMore(next.length ? "idle" : "done");
    } catch {
      setMore("error");
    }
  };

  return (
    <>
      <PageTitle title="Activity" />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="sm:col-span-2">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Big n={outside.length} label="realms have named this address" />
            <Big n={imports.size ? never : undefined} label="of them never imported Crier" accent />
          </div>
          <p className="mt-3 text-xs text-muted">
            Every event on {net.chainId} whose attributes contain this address, read from the tx-indexer. Event names come from each realm's deployed source.
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-muted">Filters</p>
          <div className="mt-2.5 flex flex-col gap-1.5">
            <Toggle on={showCrier} set={setShowCrier} label={`Crier's own events (${crierCount})`} />
            <Toggle on={showMuted} set={setShowMuted} label={`Muted realms (${mutedCount})`} />
          </div>
        </Card>
      </div>

      {acc.activity.error && <ErrorState source="indexer" error={acc.activity.error} retry={acc.activity.reload} />}
      {!acc.activity.data && !acc.activity.error ? (
        <SkeletonRows n={6} h="h-16" />
      ) : visible.length === 0 && !acc.activity.error ? (
        <div className="card">
          <EmptyState
            icon={Radio}
            title={items.length ? "Everything here is hidden by the filters" : "No realm has named this address yet"}
            text="Events appear when any realm emits an event with this address as an attribute value."
          />
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(([day, rows]) => (
            <section key={day}>
              <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-faint">{day}</h2>
              <ul className="card divide-y divide-line">
                {rows.map((a) => (
                  <Row key={a.key} a={a} muted={muted.has(a.pkgPath)} imported={imports.get(a.pkgPath)} />
                ))}
              </ul>
            </section>
          ))}
          {more !== "done" && items.length >= 20 && (
            <div className="flex justify-center">
              <button onClick={loadMore} disabled={more === "loading"} className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold">
                {more === "loading" && <Loader2 className="size-4 animate-spin" />}
                {more === "error" ? "Indexer failed, retry" : "Load older"}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Row({ a, muted, imported }: { a: ActivityItem; muted: boolean; imported: boolean | undefined }) {
  const acc = useAccount();
  const others = a.attrs.filter((x) => !a.roles.includes(x.key));
  const t = acc.times.get(a.height);
  return (
    <li className={`flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4 ${muted ? "opacity-50" : ""}`}>
      <div className="w-20 shrink-0 whitespace-nowrap font-mono text-xs text-faint sm:pt-0.5">{t ? clock(t) : whenLabel(acc.times, a.height)}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{humanizeEvent(a.type)}</span>
          {acc.isNewActivity(a) && <NewChip />}
          {imported === false && !isCrierRealm(a.pkgPath) && (
            <span title="This realm does not import Crier. Its event reached you through the indexer." className="rounded-full bg-[#F0EEE9] px-1.5 py-px text-[10.5px] font-semibold text-muted">
              zero-integration
            </span>
          )}
        </div>
        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted">
          <a href={realmUrl(net, a.pkgPath)} target="_blank" rel="noreferrer" className="min-w-0 hover:text-ink">
            <Sender from={a.pkgPath} nameOf={acc.nameOf} />
          </a>
          {a.func && <span className="shrink-0 font-mono text-faint">· {a.func}()</span>}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {a.roles.map((r) => (
            <span key={r} className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-[11px] text-white">
              you = {r}
            </span>
          ))}
          {others.slice(0, 6).map((x, i) => (
            <span key={`${x.key}${i}`} className="max-w-full truncate rounded-md bg-bg px-1.5 py-0.5 font-mono text-[11px] text-muted ring-1 ring-line">
              {x.key}={isAddress(x.value) ? <Addr addr={x.value} nameOf={acc.nameOf} className="!text-[11px] text-ink" /> : <span className="text-ink">{x.value.slice(0, 40)}</span>}
            </span>
          ))}
        </div>
      </div>
      <a
        href={txUrl(a.hash)}
        target="_blank"
        rel="noreferrer"
        title={`Transaction ${a.hash} at block ${a.height}`}
        className="inline-flex shrink-0 items-center gap-1 self-start font-mono text-[11px] text-muted hover:text-ink"
      >
        #{a.height.toLocaleString()} <ArrowUpRight className="size-3" />
      </a>
    </li>
  );
}

function Big({ n, label, accent }: { n: number | undefined; label: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      {n === undefined ? <span className="skeleton inline-block h-8 w-10" /> : <span className={`tnum text-[32px] font-semibold leading-none ${accent ? "text-bell" : ""}`}>{n}</span>}
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <button onClick={() => set(!on)} aria-pressed={on} className="flex items-center gap-2 text-left text-sm">
      {on ? <Eye className="size-4 text-ink" /> : <EyeOff className="size-4 text-faint" />}
      <span className={on ? "text-ink" : "text-muted"}>{label}</span>
    </button>
  );
}

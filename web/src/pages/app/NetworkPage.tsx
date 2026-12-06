import { ArrowUpRight } from "lucide-react";
import { realmUrl, shortPath, trustOf } from "@crier/js";
import { realmName } from "../../lib/realm.ts";
import coverage from "../../data/coverage.json";
import { net } from "../../lib/chain.ts";
import { Card, CardHead } from "../../components/Card.tsx";
import { Ring } from "../../components/Ring.tsx";
import { Stat } from "../../components/Stat.tsx";
import { TrustBadge, TrustPill } from "../../components/TrustBadge.tsx";
import { PageTitle } from "../../components/PageTitle.tsx";
import { useAccount } from "../../lib/account.tsx";

const C = coverage;
const pct = (a: number, b: number) => Math.round((a / b) * 100);

export function NetworkPage() {
  const acc = useAccount();
  const top = C.top;
  const max = Math.max(...top.map((t) => t.n));
  return (
    <>
      <PageTitle
        title="Network reach"
        right={
          <span className="rounded-full border border-line bg-white px-3 py-1 font-mono text-[11px] text-muted">
            snapshot {C.snapshot} · {C.chainId} · blocks since {C.fromHeight.toLocaleString()}
          </span>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Realms emitting events" value={C.realms} caption={`plus ${C.packages - C.realms} pure packages`} />
        <Stat tone="bell" label="Name an address" value={C.realmsWithAddress} caption={`${pct(C.realmsWithAddress, C.realms)}% reachable, zero integration`} />
        <Stat label="Events scanned" value={C.events.toLocaleString()} caption="successful txs only" />
        <Stat label="Event types" value={C.eventTypes.toLocaleString()} caption={`${C.addressEventTypes.toLocaleString()} carry an address`} />
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHead title="Reach" hint="Realms whose events carry a g1 address in some attribute" />
          <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
            <Ring
              size={156}
              slices={[
                { key: "names an address", value: C.realmsWithAddress, color: "#CC4119" },
                { key: "no address", value: C.realms - C.realmsWithAddress, color: "#DEDBD2" },
              ]}
              center={
                <>
                  <span className="tnum text-3xl font-semibold leading-none">{pct(C.realmsWithAddress, C.realms)}%</span>
                  <span className="mt-1 text-[11px] text-muted">reachable</span>
                </>
              }
            />
            <ul className="w-full space-y-2 text-sm">
              {(["official", "named", "community"] as const).map((k) => (
                <li key={k} className="flex items-center justify-between gap-2">
                  <TrustPill trust={k} />
                  <span className="tnum font-semibold">{C.byTrust[k]}</span>
                </li>
              ))}
              <li className="pt-1 text-xs text-muted">By namespace, of the {C.realmsWithAddress}.</li>
            </ul>
          </div>
        </Card>

        <Card className="lg:col-span-8">
          <CardHead title="Busiest realms" hint="Bar length = events in the scan window. Orange share = event types that name an address." />
          <ul className="space-y-3">
            {top.map((t) => {
              const { trust } = trustOf(t.path, acc.nameOf);
              return (
                <li key={t.path}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                    <a href={realmUrl(net, t.path)} target="_blank" rel="noreferrer" title={t.path} className="flex min-w-0 items-center gap-1.5 hover:text-bell">
                      <span className="truncate font-medium">{realmName(t.path)}</span>
                      <span className="hidden truncate font-mono text-[11px] text-faint sm:inline">{shortPath(t.path)}</span>
                      {trust === "official" && <TrustBadge from={t.path} nameOf={acc.nameOf} />}
                      <ArrowUpRight className="size-3 shrink-0 opacity-40" />
                    </a>
                    <span className="tnum shrink-0 font-mono text-xs text-muted">
                      {t.n.toLocaleString()} · {t.addrTypes}/{t.types} types
                    </span>
                  </div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-[#F0EEE9]" style={{ width: `${Math.max(4, (t.n / max) * 100)}%` }}>
                    <div className="h-full bg-bell" style={{ width: `${t.types ? (t.addrTypes / t.types) * 100 : 0}%` }} />
                    <div className="h-full flex-1 bg-line-strong" />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
      <p className="mt-4 text-xs text-muted">
        Source: <span className="font-mono">spikes/coverage.py</span>, a scan of every successful transaction on {C.chainId} from block {C.fromHeight.toLocaleString()} to the
        snapshot date, through the public tx-indexer. Static file, not live.
      </p>
    </>
  );
}

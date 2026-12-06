import { BadgeCheck } from "lucide-react";
import { shortAddr, shortPath, trustOf, type Trust } from "@crier/js";
import { realmName } from "../lib/realm.ts";

const LABEL: Record<Trust, string> = {
  official: "Official realm: a namespace the Gno team runs",
  named: "Realm under a registered name",
  community: "Community realm under a raw address",
  wallet: "Sent by a wallet, not a realm",
};

export function TrustBadge({ from, nameOf }: { from: string; nameOf: (a: string) => string | undefined }) {
  const { trust, owner } = trustOf(from, nameOf);
  return <TrustPill trust={trust} owner={owner} />;
}

export function TrustPill({ trust, owner }: { trust: Trust; owner?: string }) {
  const base = "inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-px text-[10.5px] font-semibold leading-4";
  if (trust === "official")
    return (
      <span title={LABEL.official} className={`${base} bg-ink text-white`}>
        <BadgeCheck className="size-3" /> official
      </span>
    );
  if (trust === "named")
    return (
      <span title={LABEL.named} className={`${base} border border-bell/60 text-bell`}>
        @{owner ?? "name"}
      </span>
    );
  if (trust === "community")
    return (
      <span title={LABEL.community} className={`${base} border border-line-strong text-muted`}>
        community
      </span>
    );
  return (
    <span title={LABEL.wallet} className={`${base} border border-dashed border-faint text-muted`}>
      {owner ? `@${owner}` : "wallet"}
    </span>
  );
}

/** Realm name (or wallet label) plus its trust badge. */
export function Sender({ from, nameOf, mono = false }: { from: string; nameOf: (a: string) => string | undefined; mono?: boolean }) {
  const isRealm = from.includes("/");
  const label = isRealm ? realmName(from) : nameOf(from) ? `@${nameOf(from)}` : shortAddr(from);
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5" title={isRealm ? shortPath(from) : from}>
      <span className={`truncate font-medium ${mono || !isRealm ? "font-mono text-[12.5px]" : ""}`}>{label}</span>
      <TrustBadge from={from} nameOf={nameOf} />
    </span>
  );
}

import { NavLink } from "react-router";
import { ArrowUpRight } from "lucide-react";
import { NETWORKS, realmUrl } from "@crier/js";
import { Brand } from "./Brand.tsx";
import { NAV } from "../lib/nav.ts";
import { net, switchNetwork } from "../lib/chain.ts";

export function Sidebar({ base, badges }: { base: string; badges: Record<string, number> }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-bg px-4 py-5 md:flex">
      <div className="px-2">
        <Brand />
      </div>
      <nav className="mt-8 flex flex-col gap-0.5" aria-label="Dashboard">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to ? `${base}/${n.to}` : base}
            end
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? "bg-white text-ink shadow-[var(--shadow-card)] ring-1 ring-line" : "text-muted hover:bg-white/60 hover:text-ink"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <n.icon className={`size-[18px] ${isActive ? "text-bell" : ""}`} />
                <span className="flex-1">{n.label}</span>
                {!!badges[n.to] && (
                  <span className={`tnum rounded-full px-1.5 text-[11px] font-semibold ${isActive ? "bg-bell text-white" : "bg-line text-ink"}`}>
                    {badges[n.to]}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto rounded-2xl border border-line bg-white p-3.5 text-xs">
        <label htmlFor="net-switch" className="sr-only">Network</label>
        <select
          id="net-switch"
          value={net.chainId}
          onChange={(e) => switchNetwork(e.target.value)}
          className="-ml-1 w-full cursor-pointer rounded-md bg-transparent px-1 py-0.5 font-semibold outline-none hover:bg-bg focus-visible:ring-2 focus-visible:ring-bell/40"
        >
          {NETWORKS.map((n) => (
            <option key={n.chainId} value={n.chainId}>
              {n.name}
            </option>
          ))}
        </select>
        <p className="mt-0.5 font-mono text-[11px] text-muted">{net.chainId}</p>
        <a href={realmUrl(net, net.crier)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-medium text-ink hover:text-bell">
          Realm on gnoweb <ArrowUpRight className="size-3" />
        </a>
      </div>
    </aside>
  );
}

export function MobileTabs({ base, badges }: { base: string; badges: Record<string, number> }) {
  return (
    <nav
      aria-label="Dashboard"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to ? `${base}/${n.to}` : base}
          end
          className={({ isActive }) => `relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${isActive ? "text-ink" : "text-faint"}`}
        >
          {({ isActive }) => (
            <>
              <n.icon className={`size-5 ${isActive ? "text-bell" : ""}`} />
              {n.short}
              {!!badges[n.to] && (
                <span className="tnum absolute right-[calc(50%-18px)] top-1 rounded-full bg-bell px-1 text-[9px] font-bold text-white">{badges[n.to]}</span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

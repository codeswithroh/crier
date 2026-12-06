import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, Coins, FileCode2, Fingerprint, Landmark, MousePointerClick } from "lucide-react";
import { realmUrl } from "@crier/js";
import { Brand } from "../../components/Brand.tsx";
import { Lookup } from "../../components/Lookup.tsx";
import { net } from "../../lib/chain.ts";
import coverage from "../../data/coverage.json";
import { LiveStrip } from "./LiveStrip.tsx";
import { Snippet } from "./Snippet.tsx";
import { HeroPreview } from "./HeroPreview.tsx";

const STEPS = [
  {
    n: "01",
    title: "A realm calls Notify",
    text: "One cross-realm call when something needs you: a claim to approve, a round to pay.",
    figure: "1 call",
  },
  {
    n: "02",
    title: "The VM stamps the sender",
    text: "Crier reads the caller from cur.Previous(). The deposit for the stored notice is locked from that transaction.",
    figure: "240 B · 0.024 GNOT",
  },
  {
    n: "03",
    title: "You dismiss, the chain pays you",
    text: "Freeing the notice refunds its storage deposit to you. At the minimum fee, 8,000 ugnot, you get back 20,000.",
    figure: "+0.012 GNOT net",
  },
];

const PRIMITIVES = [
  { icon: Fingerprint, prim: "cur.Previous()", get: "A sender that can't be faked: the realm's package path, set by the VM." },
  { icon: Coins, prim: "Storage deposit refunds", get: "Spam costs the sender. Clearing your inbox pays you." },
  { icon: FileCode2, prim: "Source on chain (vm/qfile)", get: `Readable events from realms that never imported Crier. ${coverage.realmsWithAddress} realms on onyx-1 emit events that name an address.` },
  { icon: Landmark, prim: "Namespaces and r/sys/users", get: "Badges: official, @name, community or wallet, by gnoweb's own rule." },
  { icon: MousePointerClick, prim: "gnoweb $help forms", get: "Every button works without this site: dismiss, mute, approve." },
];

export function Landing() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Brand ring />
        <nav className="flex items-center gap-1 text-sm">
          <a href="#how" className="hidden rounded-lg px-3 py-2 font-medium text-muted hover:text-ink sm:inline">
            How it works
          </a>
          <a href="#gno" className="hidden rounded-lg px-3 py-2 font-medium text-muted hover:text-ink sm:inline">
            Why Gno
          </a>
          <Link to="/app" className="ml-2 rounded-xl bg-ink px-3.5 py-2 font-semibold text-white hover:bg-ink/90">
            Open app
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-12 pt-8 md:pt-16 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted">
              <span className="size-1.5 rounded-full bg-bell" /> Notices for Gno.land, on onyx-1
            </p>
            <h1 className="mt-5 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[56px]">
              Realms on Gno.land can now tell you when it's your turn.
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
              Crier is one inbox every realm can write to. The chain proves who sent each notice, the sender pays to store it, and you get that deposit back
              when you dismiss it.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/app"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-bell px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_14px_34px_-12px_rgb(204_65_25/0.75)] hover:brightness-105"
              >
                Open your inbox <ArrowRight className="size-4" />
              </Link>
              <div className="w-full sm:max-w-xs">
                <Lookup />
              </div>
            </div>
            <p className="mt-2.5 text-xs text-faint">Look up any address or @name. No wallet needed to read.</p>
          </div>
          <HeroPreview />
        </section>

        <section className="mx-auto max-w-6xl px-5">
          <LiveStrip />
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-20">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-start">
            <div>
              <h2 className="text-[28px] font-semibold tracking-tight sm:text-[34px]">One import, one call.</h2>
              <p className="mt-3 max-w-md text-muted">
                Import the realm and call Notify where your state changes. Your realm's path is the sender; you don't pass it and you can't fake it.
              </p>
              <div className="mt-6">
                <Snippet />
              </div>
            </div>
            <ol className="space-y-3">
              {STEPS.map((s) => (
                <li key={s.n} className="card flex gap-4 p-5">
                  <span className="font-mono text-sm font-medium text-bell">{s.n}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <h3 className="font-semibold">{s.title}</h3>
                      <span className="tnum rounded-full bg-bg px-2.5 py-0.5 font-mono text-xs font-medium ring-1 ring-line">{s.figure}</span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
                  </div>
                </li>
              ))}
              <li className="px-1 text-xs text-faint">Measured on onyx-1, 2026-12-06. Gas price 1 ugnot per 1,000 gas; storage 100 ugnot per byte.</li>
            </ol>
          </div>
        </section>

        <section id="gno" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-20">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[34px]">What only Gno can do</h2>
          <p className="mt-3 max-w-xl text-muted">Each feature leans on a part of the chain. None of them needs a Crier server.</p>
          <div className="mt-6 overflow-hidden rounded-[18px] border border-line bg-white shadow-[var(--shadow-card)]">
            {PRIMITIVES.map((p, i) => (
              <div key={p.prim} className={`grid gap-1 px-5 py-4 sm:grid-cols-[280px_1fr] sm:items-center sm:gap-6 ${i ? "border-t border-line" : ""}`}>
                <div className="flex items-center gap-3">
                  <span className="grid size-8 place-items-center rounded-lg bg-bg ring-1 ring-line">
                    <p.icon className="size-4" />
                  </span>
                  <span className="font-mono text-[13px] font-medium">{p.prim}</span>
                </div>
                <p className="pl-11 text-sm text-muted sm:pl-0">{p.get}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-[24px] bg-ink p-8 text-white sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">See a real inbox</h2>
              <p className="mt-1 text-sm text-white/60">Notices from Questboard and Circle, plus every event that names the address.</p>
            </div>
            <Link to="/app" className="inline-flex items-center gap-2 rounded-xl bg-bell px-5 py-3 font-semibold text-white hover:brightness-105">
              Open your inbox <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-muted">
          <span>Crier · Gnome Tavern hackathon, 2026</span>
          <a href={realmUrl(net, net.crier)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono hover:text-ink">
            r/…/crier/v3 on gnoweb <ArrowUpRight className="size-3" />
          </a>
        </div>
      </footer>
    </div>
  );
}

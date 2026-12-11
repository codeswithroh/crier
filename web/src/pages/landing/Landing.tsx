import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, MousePointerClick } from "lucide-react";
import { realmUrl } from "@crier/js";
import { Brand } from "../../components/Brand.tsx";
import { KindChip } from "../../components/KindChip.tsx";
import { Lookup } from "../../components/Lookup.tsx";
import { DEMO_ADDRESS, net } from "../../lib/chain.ts";
import { DismissDemo } from "./DismissDemo.tsx";
import { IsoScene, type SceneNotice } from "./IsoScene.tsx";
import { Reveal, RiseText, useCountUp, useInView, useSmoothScroll } from "./motion.tsx";
import { Dots, Eyebrow, HowTabs, Metrics, RealmGrid, Statement, TypedCode } from "./Sections.tsx";

const REPO = "https://github.com/codeswithroh/crier";

function Header() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 8);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-40 transition-[background,box-shadow] duration-300 ${scrolled ? "bg-white/85 shadow-[0_1px_0_var(--color-line)] backdrop-blur-md" : "bg-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-5 sm:px-8">
        <Brand ring />
        <nav className="flex items-center gap-1 text-[15px]">
          <a href="#how" className="hidden rounded-lg px-3 py-2 text-ink/80 transition-colors hover:text-ink md:inline">
            How it works
          </a>
          <a href="#try" className="hidden rounded-lg px-3 py-2 text-ink/80 transition-colors hover:text-ink md:inline">
            Try it
          </a>
          <a href="#build" className="hidden rounded-lg px-3 py-2 text-ink/80 transition-colors hover:text-ink md:inline">
            Integrate
          </a>
          <a href={REPO} target="_blank" rel="noreferrer" className="hidden rounded-lg px-3 py-2 text-ink/80 transition-colors hover:text-ink sm:inline">
            GitHub
          </a>
          <Link to="/app" className="btn-dark ml-2 h-10 px-4 text-sm">
            Open app
          </Link>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  const [latest, setLatest] = useState<{ n: SceneNotice; key: number } | null>(null);
  const [refunded, setRefunded] = useState(0);
  const [received, setReceived] = useState(0);
  const shownRefund = useCountUp(refunded, true, 900) ?? 0;

  const onArrive = useCallback((n: SceneNotice) => {
    setLatest((l) => ({ n, key: (l?.key ?? 0) + 1 }));
    setReceived((r) => r + 1);
  }, []);
  const onClear = useCallback((ugnot: number) => setRefunded((r) => r + ugnot), []);

  return (
    <section className="mx-auto max-w-[1320px] px-5 pt-10 sm:px-8 sm:pt-16">
      <h1 className="max-w-[15ch] text-[clamp(44px,8.2vw,112px)] font-medium leading-[0.98] tracking-[-0.05em]">
        <RiseText text="Your turn, from any realm on Gno.land" />
      </h1>

      <div className="relative mt-10 sm:mt-14">
        {/* Copy card: on top of the scene from md up, above it on phones. */}
        <div className="hero-card relative z-10 bg-white pb-6 md:absolute md:left-0 md:top-0 md:w-[440px] md:pb-7 md:pr-7">
          <p className="max-w-sm text-[17px] leading-relaxed text-ink/80">
            Crier is one inbox every realm can write to. The chain proves who sent each notice, the sender pays to store it, and you get that deposit back
            when you dismiss it.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link to="/app" className="btn-dark group h-12 justify-between gap-6 px-4 text-[15px] sm:min-w-[200px]">
              Open your inbox <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              to={`/app/${DEMO_ADDRESS}/inbox`}
              className="group inline-flex h-12 items-center justify-between gap-6 border border-line-strong bg-white px-4 text-[15px] transition-colors hover:border-ink"
            >
              See a demo inbox <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="mt-3 max-w-sm">
            <Lookup />
          </div>
        </div>

        <div className="relative h-[360px] overflow-hidden bg-[#faf9f6] sm:h-[460px] md:h-[600px]">
          <IsoScene onArrive={onArrive} onClear={onClear} />

          <p className="pointer-events-none absolute right-4 top-4 hidden items-center gap-1.5 bg-white/90 px-2.5 py-1.5 font-mono text-[11px] text-muted md:inline-flex">
            <MousePointerClick className="size-3.5" /> click a realm to send a notice
          </p>

          {/* Latest notice */}
          <div className="absolute bottom-3 left-3 z-10 w-[min(360px,calc(100%-24px))] bg-white p-4 shadow-[var(--shadow-pop)] sm:bottom-5 sm:left-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-faint">
              <span>Latest notice</span>
              <span className="tnum">{received} received</span>
            </div>
            {latest ? (
              <div key={latest.key} className="notice-in mt-3">
                <div className="flex items-center gap-2">
                  <KindChip kind={latest.n.kind} />
                  <span className="truncate font-mono text-[11px] text-muted">from {latest.n.from}</span>
                </div>
                <p className="mt-2 text-[15px] font-medium leading-snug">{latest.n.title}</p>
              </div>
            ) : (
              <p className="mt-3 text-[15px] text-muted">Waiting for the first realm…</p>
            )}
          </div>

          {/* Refund meter */}
          <div className="absolute bottom-3 right-3 z-10 hidden bg-ink px-4 py-3 text-white sm:bottom-5 sm:right-5 sm:block">
            <p className="font-mono text-[11px] uppercase text-white/50">Back to the reader</p>
            <p className="tnum mt-1 text-2xl font-medium tracking-[-0.03em] text-[#7ee2b1]">+{(shownRefund / 1_000_000).toFixed(4)} GNOT</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Build() {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  return (
    <div ref={ref} className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
      <div>
        <Eyebrow>Integrate</Eyebrow>
        <h2 className="mt-5 text-[clamp(32px,4.4vw,56px)] font-medium leading-[1.02] tracking-[-0.04em]">One import, one call.</h2>
        <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink/75">
          Call Notify where your state changes. Your realm's path is the sender: you don't pass it and you can't fake it. Questboard and Circle are two
          complete examples with tests.
        </p>
        <div className="mt-7 flex flex-wrap gap-2.5">
          <a href={`${REPO}#integrate-in-your-realm`} target="_blank" rel="noreferrer" className="btn-dark group h-11 gap-2 px-4 text-sm">
            Read the guide <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
          <a
            href={realmUrl(net, net.crier)}
            target="_blank"
            rel="noreferrer"
            className="group inline-flex h-11 items-center gap-2 border border-line-strong bg-white px-4 text-sm transition-colors hover:border-ink"
          >
            Realm on gnoweb <ArrowUpRight className="size-4" />
          </a>
        </div>
      </div>
      <div className="overflow-hidden bg-ink shadow-pop">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-2 font-mono text-[11px] text-white/45">questboard.gno</span>
        </div>
        <TypedCode run={inView} />
      </div>
    </div>
  );
}

const FOOT = [
  {
    h: "Product",
    links: [
      { t: "Dashboard", to: "/app" },
      { t: "Demo inbox", to: `/app/${DEMO_ADDRESS}/inbox` },
      { t: "Network coverage", to: `/app/${DEMO_ADDRESS}/network` },
    ],
  },
  {
    h: "On chain",
    links: [
      { t: "crier/v3 realm", href: realmUrl(net, net.crier) },
      { t: "notice package", href: realmUrl(net, net.notice) },
      { t: net.name, href: net.gnoweb },
    ],
  },
  {
    h: "Developer",
    links: [
      { t: "GitHub", href: REPO },
      { t: "MCP server", href: `${REPO}/tree/main/mcp` },
      { t: "Telegram bridge", href: `${REPO}/tree/main/bridge` },
    ],
  },
];

export function Landing() {
  useSmoothScroll();
  return (
    <div className="landing min-h-dvh overflow-x-clip bg-white">
      <Header />
      <main>
        <Hero />

        <section className="mx-auto max-w-[1320px] px-5 pt-3 sm:px-8">
          <RealmGrid />
        </section>

        <Dots className="mt-16 h-14" />

        <section className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28">
          <Statement />
        </section>

        <Dots className="h-14" />

        <section id="how" className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-24">
          <Reveal>
            <Eyebrow>How it works</Eyebrow>
            <h2 className="mt-5 max-w-3xl text-[clamp(32px,4.4vw,56px)] font-medium leading-[1.02] tracking-[-0.04em]">
              Built on parts only Gno.land has.
            </h2>
          </Reveal>
          <Reveal delay={120} className="mt-10">
            <HowTabs />
          </Reveal>
        </section>

        <section id="try" className="bg-[#f6f5f2]">
          <div className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-24">
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
              <Reveal>
                <Eyebrow>Try it</Eyebrow>
                <h2 className="mt-5 text-[clamp(32px,4.4vw,56px)] font-medium leading-[1.02] tracking-[-0.04em]">
                  Clear your inbox.
                  <br />
                  <span className="text-faint">Get paid for it.</span>
                </h2>
              </Reveal>
              <Reveal delay={100}>
                <p className="max-w-sm text-[15px] leading-relaxed text-ink/70">Dismiss the notices below. Each one returns its storage deposit, minus a 0.0073 GNOT fee.</p>
              </Reveal>
            </div>
            <Reveal delay={150} className="mt-10">
              <DismissDemo />
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28">
          <Reveal>
            <Eyebrow>{`Live on ${net.chainId}`}</Eyebrow>
          </Reveal>
          <div className="mt-10">
            <Metrics />
          </div>
        </section>

        <Dots className="h-14" />

        <section id="build" className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28">
          <Build />
        </section>
      </main>

      <footer className="bg-ink text-white">
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-20 sm:px-8">
          <div className="grid gap-10 border-b border-white/10 pb-16 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <h2 className="text-[clamp(36px,5.6vw,80px)] font-medium leading-[0.98] tracking-[-0.05em]">
              See who's calling
              <br />
              <span className="text-white/40">your address.</span>
            </h2>
            <div className="flex flex-col gap-3 lg:items-end">
              <Link to="/app" className="group inline-flex h-12 items-center justify-between gap-8 bg-bell px-5 text-[15px] font-medium text-white transition-[filter] hover:brightness-110">
                Open your inbox <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <p className="text-sm text-white/50">Read-only without a wallet. Adena signs the rest.</p>
            </div>
          </div>
          <div className="grid gap-10 py-12 sm:grid-cols-3">
            {FOOT.map((col) => (
              <div key={col.h}>
                <p className="bg-white/10 px-2 py-1 font-mono text-[11px] uppercase text-white/70">{col.h}</p>
                <ul className="mt-4 space-y-2.5 text-[15px]">
                  {col.links.map((l) => (
                    <li key={l.t}>
                      {"to" in l && l.to ? (
                        <Link to={l.to} className="text-white/80 transition-colors hover:text-white">
                          {l.t}
                        </Link>
                      ) : (
                        <a href={(l as { href: string }).href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-white/80 transition-colors hover:text-white">
                          {l.t} <ArrowUpRight className="size-3.5 opacity-50" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/40">
            <span>Crier · built for the Gnome Tavern hackathon, 2026</span>
            <span className="font-mono">{net.chainId}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

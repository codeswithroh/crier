import { useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { gnot, realmName } from "@crier/js";
import coverage from "../../data/coverage.json";
import { crier, indexer, net } from "../../lib/chain.ts";
import { refundedTotal } from "../../lib/extra.ts";
import { useLoad } from "../../lib/useLoad.ts";
import { Reveal, prefersReduced, useCountUp, useInView, useScrollProgress } from "./motion.tsx";

export function Eyebrow({ children, light }: { children: string; light?: boolean }) {
  return (
    <span className={`inline-block px-2 py-1 font-mono text-[11px] uppercase leading-none ${light ? "bg-white text-ink" : "bg-ink text-white"}`}>
      :: {children}
    </span>
  );
}

/** Thin band of dots between sections, like perforation. */
export function Dots({ className = "h-10" }: { className?: string }) {
  return <div aria-hidden="true" className={`dots ${className}`} />;
}

// ---------- realms already on chain ----------

/** "gno.land/r/g14w…/waag/oracle/v0" -> "g14w…cm8j/…/oracle v0". */
function shortRealm(path: string): string {
  const parts = path.replace(/^gno\.land\/r\//, "").split("/");
  const ns = /^g1[a-z0-9]{38}$/.test(parts[0]!) ? `${parts[0]!.slice(0, 5)}…` : parts[0]!;
  const name = realmName(path);
  return parts.length > 2 + (/^v\d+$/.test(parts.at(-1)!) ? 1 : 0) ? `${ns}/…/${name}` : `${ns}/${name}`;
}

const REALMS = coverage.top.slice(0, 11).map((r) => ({ name: shortRealm(r.path), events: r.n, sample: r.sample[0] ?? "" }));

export function RealmGrid() {
  const [flash, setFlash] = useState(-1);
  const { ref, inView } = useInView<HTMLDivElement>(0.1, false);
  useEffect(() => {
    if (!inView || prefersReduced()) return;
    let i = 0;
    const t = setInterval(() => setFlash((i = (i * 7 + 3) % REALMS.length)), 1100);
    return () => clearInterval(t);
  }, [inView]);
  return (
    <div ref={ref} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      <div className="col-span-2 flex flex-col justify-between bg-ink p-5 text-white sm:col-span-1 lg:col-span-1">
        <span className="tnum text-[40px] font-medium leading-none tracking-[-0.04em]">{coverage.realmsWithAddress}</span>
        <span className="mt-6 text-xs leading-snug text-white/60">realms on onyx-1 already emit events that name an address</span>
      </div>
      {REALMS.map((r, i) => (
        <div key={r.name + i} className={`realm-cell group relative h-24 flex-col sm:h-28 ${i >= 6 ? "hidden sm:flex" : "flex"} justify-between overflow-hidden bg-[#f1efe9] p-4`} data-on={flash === i}>
          <span className="truncate font-mono text-[13px] font-medium">{r.name}</span>
          <span className="flex items-center justify-between gap-2 text-[11px] text-muted">
            <span className="tnum">{r.events.toLocaleString()} events</span>
            <span className="realm-ping size-1.5 rounded-full bg-bell" />
          </span>
          <span className="realm-tag absolute inset-x-3 bottom-3 truncate rounded bg-white px-2 py-1 font-mono text-[10.5px] text-ink shadow-sm">
            {r.sample || "event"} → inbox
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------- statement that inks in as you scroll ----------

const STATEMENT =
  "Every realm on Gno.land can reach you through one inbox. The chain stamps who sent each notice, the sender pays to store it, and you are paid back when you clear it. No server, no API key, no sign-up.";

export function Statement() {
  const { ref, p } = useScrollProgress<HTMLParagraphElement>(0.9, 0.45);
  const words = STATEMENT.split(" ");
  const lit = Math.round(p * words.length * 1.05);
  return (
    <p ref={ref} className="text-[clamp(28px,4.4vw,58px)] font-medium leading-[1.12] tracking-[-0.035em]">
      {words.map((w, i) => (
        <span key={i} className="transition-colors duration-300" style={{ color: i < lit ? "var(--color-ink)" : "#c9c5bc" }}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}

// ---------- how it works, tabbed ----------

const CODE = `import "${net.crier}"

crier.Notify(cross(cur), poster, "action",
    "Quest #4 was claimed", "",
    "/r/you/quests$help&func=Approve&id=4")`;

function highlight(src: string) {
  return src.split(/("[^"\n]*"?)/g).map((part, i) =>
    part.startsWith('"') ? (
      <span key={i} className="text-[#B5E3C8]">
        {part}
      </span>
    ) : (
      <span key={i}>
        {part.split(/(\bimport\b|\bNotify\b)/g).map((t, j) =>
          t === "import" ? (
            <span key={j} className="text-[#F0A08C]">
              {t}
            </span>
          ) : t === "Notify" ? (
            <span key={j} className="text-white">
              {t}
            </span>
          ) : (
            t
          ),
        )}
      </span>
    ),
  );
}

export function TypedCode({ run }: { run: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (prefersReduced()) return setN(CODE.length);
    setN(0);
    let i = 0;
    const t = setInterval(() => {
      i += 2;
      setN(Math.min(CODE.length, i));
      if (i >= CODE.length) clearInterval(t);
    }, 16);
    return () => clearInterval(t);
  }, [run]);
  return (
    <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed text-[#EDEBE6]">
      {highlight(CODE.slice(0, n))}
      <span className="caret" />
    </pre>
  );
}

function SenderVisual() {
  return (
    <div className="w-full max-w-md space-y-3 font-mono text-[12px]">
      <div className="rounded-xl bg-white p-4 shadow-[var(--shadow-card)]">
        <p className="text-faint">cur.Previous().PkgPath()</p>
        <p className="mt-1 flex items-center gap-2 break-all text-ink">
          <Check className="size-4 shrink-0 text-payment" />
          gno.land/r/g1ck…/questboard/v3
        </p>
        <p className="mt-2 text-[11px] text-muted">set by the VM from the calling frame</p>
      </div>
      <div className="rounded-xl border border-dashed border-line-strong bg-white/60 p-4">
        <p className="text-faint">Notify(…, from: "gno.land/r/gnoland/home")</p>
        <p className="mt-1 flex items-center gap-2 text-muted line-through decoration-bell decoration-2">
          <X className="size-4 shrink-0 text-bell" />
          there is no from argument to pass
        </p>
      </div>
    </div>
  );
}

function LedgerVisual() {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  const rows = [
    { k: "Sender locks the deposit", v: "−0.0294", w: 88, c: "#cc4119" },
    { k: "You pay the dismiss fee", v: "−0.0073", w: 22, c: "#77746e" },
    { k: "Chain refunds the deposit to you", v: "+0.0294", w: 88, c: "#047857" },
  ];
  return (
    <div ref={ref} className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-[var(--shadow-card)]">
      {rows.map((r, i) => (
        <div key={r.k}>
          <div className="flex justify-between text-[12px]">
            <span className="text-muted">{r.k}</span>
            <span className="tnum font-mono font-medium">{r.v}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-bg">
            <div
              className="h-full rounded-full transition-[width] duration-1000 ease-[cubic-bezier(.16,1,.3,1)]"
              style={{ width: inView ? `${r.w}%` : "0%", background: r.c, transitionDelay: `${i * 180}ms` }}
            />
          </div>
        </div>
      ))}
      <p className="border-t border-line pt-3 text-[12px] text-muted">
        You end up <span className="tnum font-mono font-semibold text-payment">+0.0221 GNOT</span> for one notice of 294 bytes.
      </p>
    </div>
  );
}

const FEED = coverage.top
  .filter((r) => r.sample.length)
  .flatMap((r) => r.sample.slice(0, 2).map((s) => ({ realm: realmName(r.path), ev: s })))
  .slice(0, 9);

function FeedVisual({ active }: { active: boolean }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    if (!active || prefersReduced()) return;
    const t = setInterval(() => setN((v) => (v >= FEED.length ? 3 : v + 1)), 900);
    return () => clearInterval(t);
  }, [active]);
  const shown = FEED.slice(0, n).slice(-5).reverse();
  return (
    <ul className="w-full max-w-md space-y-2">
      {shown.map((f, i) => (
        <li key={f.realm + f.ev} className={`flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-[var(--shadow-card)] ${i === 0 ? "feed-in" : ""}`}>
          <span className="size-2 shrink-0 rounded-full bg-info" />
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{f.ev.replace(/([a-z])([A-Z])/g, "$1 $2")}</span>
          <span className="truncate font-mono text-[11px] text-faint">{f.realm}</span>
        </li>
      ))}
    </ul>
  );
}

const TABS = [
  { id: "notify", label: "Notify", title: "One call from any realm", text: "Import the realm and call Notify where your state changes. Notify never panics, so Crier can't break your transaction.", fig: "≈8M gas", figLabel: "added to the caller's tx" },
  { id: "sender", label: "Verified sender", title: "A sender that can't be faked", text: "Crier reads the caller from cur.Previous(). The realm's package path is stamped by the VM, then badged official, @name, community or wallet.", fig: "0", figLabel: "arguments to spoof" },
  { id: "refund", label: "Read-to-earn", title: "Clearing your inbox pays you", text: "The sender's transaction locks a storage deposit. Dismissing frees the bytes, and the chain refunds the deposit to you.", fig: "240 B", figLabel: "per notice, down from 4,776" },
  { id: "activity", label: "Zero integration", title: "Realms that never imported Crier", text: "The activity feed reads chain.Emit calls from each realm's source on chain, so events that name you show up with labels.", fig: String(coverage.realmsWithAddress), figLabel: "realms readable today" },
] as const;

export function HowTabs() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const { ref, inView } = useInView<HTMLDivElement>(0.25, false);
  const DUR = 7000;
  useEffect(() => {
    if (!inView || paused || prefersReduced()) return;
    const t = setTimeout(() => setI((v) => (v + 1) % TABS.length), DUR);
    return () => clearTimeout(t);
  }, [i, inView, paused]);
  const tab = TABS[i]!;
  return (
    <div ref={ref} className="grid gap-6 lg:grid-cols-[260px_1fr]" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      <div role="tablist" aria-label="How Crier works" className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-0">
        {TABS.map((t, k) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={k === i}
            onClick={() => setI(k)}
            className={`relative min-h-11 shrink-0 border-line px-3 text-left text-sm transition-colors lg:border-b lg:px-0 lg:py-3 ${k === i ? "text-ink" : "text-faint hover:text-ink"}`}
          >
            <span className="flex items-center justify-between gap-4">
              {t.label}
              <span className={`hidden size-2 lg:inline-block ${k === i ? "bg-bell" : "bg-line-strong"}`} />
            </span>
            <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden lg:-bottom-px">
              {k === i && <span key={`${i}-${paused}`} className="tab-progress block h-full bg-ink" style={{ animationDuration: `${DUR}ms`, animationPlayState: paused || !inView ? "paused" : "running" }} />}
            </span>
          </button>
        ))}
      </div>

      <div className="grid overflow-hidden bg-[#f3e9e3] lg:grid-cols-[1.2fr_1fr]">
        <div key={tab.id} className="panel-in grid min-h-[340px] place-items-center p-6 sm:p-10">
          {tab.id === "notify" && (
            <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-ink shadow-pop">
              <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
                <span className="size-2.5 rounded-full bg-white/15" />
                <span className="size-2.5 rounded-full bg-white/15" />
                <span className="size-2.5 rounded-full bg-white/15" />
                <span className="ml-2 font-mono text-[11px] text-white/45">your_realm.gno</span>
              </div>
              <TypedCode run={inView} />
            </div>
          )}
          {tab.id === "sender" && <SenderVisual />}
          {tab.id === "refund" && <LedgerVisual />}
          {tab.id === "activity" && <FeedVisual active={inView} />}
        </div>
        <div key={`${tab.id}-card`} className="panel-in m-3 flex flex-col justify-between bg-white p-6 [animation-delay:80ms] sm:m-4">
          <div>
            <h3 className="text-2xl font-medium tracking-[-0.025em]">{tab.title}</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">{tab.text}</p>
          </div>
          <div className="mt-8 border-t border-line pt-4">
            <p className="tnum text-[40px] font-medium leading-none tracking-[-0.04em]">{tab.fig}</p>
            <p className="mt-2 font-mono text-[11px] uppercase text-muted">{tab.figLabel}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- big live numbers ----------

function Metric({ value, label, live, fmt }: { value: number | undefined; label: string; live?: boolean; fmt: (n: number) => string }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const v = useCountUp(value, inView, 1600);
  return (
    <div ref={ref} className="flex min-h-32 flex-col justify-end border-l border-line-strong px-4 pb-1 sm:min-h-48 sm:px-6">
      <p className="tnum text-[clamp(34px,5.4vw,76px)] font-medium leading-none tracking-[-0.045em]">
        {v === undefined ? <span className="skeleton inline-block h-[0.9em] w-32 align-middle" /> : fmt(v)}
      </p>
      <p className="mt-4 flex items-center gap-2 font-mono text-[11px] uppercase text-muted">
        {live && (
          <span className="relative inline-flex size-1.5 rounded-full bg-payment">
            <span className="absolute inset-0 animate-ping rounded-full bg-payment/60" />
          </span>
        )}
        {label}
      </p>
    </div>
  );
}

export function Metrics() {
  const stats = useLoad("rpc", () => crier.stats(), []);
  const refunded = useLoad("indexer", () => refundedTotal(), []);
  const head = useLoad("indexer", () => indexer.latestHeight(), []);
  const [height, setHeight] = useState<number | undefined>();
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => {
    if (head.data) setHeight(head.data);
    timer.current = setInterval(() => {
      if (document.hidden) return;
      indexer.latestHeight().then(setHeight, () => {});
    }, 6000);
    return () => clearInterval(timer.current);
  }, [head.data]);
  const int = (n: number) => Math.round(n).toLocaleString();
  const cells = useMemo(
    () => [
      { label: "notices sent", value: stats.data?.sent, live: true, fmt: int },
      { label: "in inboxes now", value: stats.data?.live, live: true, fmt: int },
      { label: "GNOT refunded to readers", value: refunded.data ? refunded.data.ugnot : undefined, live: true, fmt: (n: number) => gnot(Math.round(n), { unit: false, digits: 3 }) },
      { label: "realms readable, no integration", value: coverage.realmsWithAddress, fmt: int },
    ],
    [stats.data, refunded.data],
  );
  return (
    <div>
      <div className="grid grid-cols-2 gap-y-10 lg:grid-cols-4">
        {cells.map((c) => (
          <Metric key={c.label} {...c} />
        ))}
      </div>
      <p className="mt-6 font-mono text-[11px] text-faint">
        {stats.error ? "RPC unavailable right now. " : ""}Read live from {net.chainId}
        {height ? ` · block #${height.toLocaleString()}` : ""}
      </p>
    </div>
  );
}

export { Reveal };

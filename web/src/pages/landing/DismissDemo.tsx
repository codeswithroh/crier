// Try read-to-earn: dismiss notices and watch the balance go up.
// Fee and refunds are the measured onyx-1 numbers (spikes/refund-onyx-2026-12-06.md).
import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import type { Kind } from "@crier/js";
import { KindChip } from "../../components/KindChip.tsx";
import { useCountUp } from "./motion.tsx";

const FEE = 7_300; // ugnot, ~7.3M gas at the minimum price
const START = 12_500_000;

const SEED: { id: number; kind: Kind; from: string; title: string; refund: number }[] = [
  { id: 1, kind: "action", from: "questboard v3", title: "Quest #4 was claimed. Approve to pay 0.5 GNOT", refund: 34_200 },
  { id: 2, kind: "payment", from: "circle v3", title: "Round 3 paid you 15 GNOT", refund: 30_900 },
  { id: 3, kind: "governance", from: "gov/dao", title: "Proposal 12 opened. Voting ends Friday", refund: 28_100 },
  { id: 4, kind: "action", from: "circle v3", title: "Your turn: round 4 is due, 5 GNOT", refund: 25_800 },
];

const g = (ugnot: number, d = 4) => (ugnot / 1_000_000).toFixed(d);

export function DismissDemo() {
  const [items, setItems] = useState(SEED);
  const [gone, setGone] = useState<Set<number>>(new Set());
  const [balance, setBalance] = useState(START);
  const [floats, setFloats] = useState<{ id: number; net: number }[]>([]);
  const [log, setLog] = useState<{ id: number; from: string; refund: number }[]>([]);
  const shown = useCountUp(balance, true, 900) ?? START;

  const dismiss = (id: number) => {
    const n = items.find((i) => i.id === id);
    if (!n || gone.has(id)) return;
    const net = n.refund - FEE;
    setGone((s) => new Set(s).add(id));
    setBalance((b) => b + net);
    setLog((l) => [{ id: n.id, from: n.from, refund: n.refund }, ...l]);
    const fid = Date.now() + id;
    setFloats((f) => [...f, { id: fid, net }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.id !== fid)), 1300);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 520);
  };

  const reset = () => {
    setItems(SEED);
    setGone(new Set());
    setBalance(START);
    setLog([]);
  };

  const earned = balance - START;
  return (
    <div className="grid overflow-hidden rounded-[20px] border border-line bg-white shadow-[var(--shadow-card)] lg:grid-cols-[1fr_1.25fr]">
      <div className="relative flex flex-col justify-between gap-6 bg-ink p-6 text-white sm:p-8">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-white/50">Your wallet · onyx-1</p>
          <p className="tnum mt-3 text-[clamp(40px,6vw,64px)] font-medium leading-none tracking-[-0.04em]">
            {g(shown, 4)}
            <span className="ml-2 text-lg font-normal text-white/50">GNOT</span>
          </p>
          <div className="relative h-0">
            {floats.map((f) => (
              <span key={f.id} className="float-up tnum absolute left-0 top-2 font-mono text-sm font-semibold text-[#7ee2b1]">
                +{g(f.net)} net
              </span>
            ))}
          </div>
        </div>
        <ol className="min-h-[132px] space-y-1.5 font-mono text-[12px]" aria-label="Transactions">
          {log.length === 0 ? (
            <li className="text-white/40">No transactions yet. Dismiss a notice →</li>
          ) : (
            log.map((t) => (
              <li key={t.id} className="notice-in flex items-center justify-between gap-3 border-b border-white/10 pb-1.5">
                <span className="truncate text-white/70">Dismiss · {t.from}</span>
                <span className="tnum shrink-0">
                  <span className="text-white/40">−{g(FEE)}</span> <span className="text-[#7ee2b1]">+{g(t.refund)}</span>
                </span>
              </li>
            ))
          )}
        </ol>
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/10 text-sm">
          {[
            ["fee per dismiss", `−${g(FEE)}`],
            ["refund", "+0.026 to +0.034"],
            ["you're up", `${earned >= 0 ? "+" : ""}${g(earned)}`],
          ].map(([k, v]) => (
            <div key={k} className="bg-ink px-3 py-3">
              <dd className="tnum font-mono text-[13px] font-medium">{v}</dd>
              <dt className="mt-1 text-[11px] text-white/50">{k}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div className="p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between px-1">
          <p className="text-sm font-medium">
            Inbox <span className="tnum text-muted">· {items.filter((i) => !gone.has(i.id)).length} unread</span>
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-bg hover:text-ink"
          >
            <RotateCcw className="size-3.5" /> Reset
          </button>
        </div>
        {items.length === 0 ? (
          <div className="grid place-items-center rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
            <p className="text-lg font-medium">Inbox clear.</p>
            <p className="tnum mt-1 text-sm text-muted">You came out {g(earned)} GNOT ahead for reading your mail.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {items.map((n) => (
              <li key={n.id} className="collapse-row" data-gone={gone.has(n.id)}>
                <div className="min-h-0">
                  <div className="group flex items-center gap-3 rounded-2xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-bg/60 sm:p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <KindChip kind={n.kind} />
                        <span className="truncate font-mono text-[11px] text-faint">{n.from}</span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium">{n.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismiss(n.id)}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line-strong bg-white px-3 text-xs font-semibold transition-all hover:-translate-y-px hover:border-payment hover:text-payment active:translate-y-0"
                    >
                      <Check className="size-3.5" /> Dismiss
                      <span className="tnum font-mono text-payment">+{g(n.refund, 3)}</span>
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 px-1 text-xs text-faint">Refunds and fee from 7 real dismissals on onyx-1, at 1 ugnot per 1,000 gas.</p>
      </div>
    </div>
  );
}

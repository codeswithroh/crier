import { ArrowUpRight, Check } from "lucide-react";
import { KindChip } from "../../components/KindChip.tsx";

// Static illustration of the inbox. Real notices live in /app.
const CARDS = [
  { kind: "action", title: "Quest #4 was claimed. Approve to pay 0.5 GNOT", from: "questboard", badge: "community", refund: "0.021", when: "2 min ago" },
  { kind: "action", title: "Round 3 of 'Friday circle' is due: 5 GNOT", from: "circle", badge: "community", refund: "0.023", when: "1 h ago" },
  { kind: "payment", title: "Quest #2 approved, 3 GNOT paid to you", from: "questboard", badge: "community", refund: "0.022", when: "3 h ago" },
] as const;

export function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:mr-0" aria-hidden="true">
      <div className="absolute -inset-6 -z-10 rounded-[32px] bg-[radial-gradient(ellipse_at_top,rgb(229_81_47/0.12),transparent_65%)]" />
      <div className="space-y-3">
        {CARDS.map((c, i) => (
          <div key={c.title} className={`card p-4 ${i === 1 ? "sm:-translate-x-[18px]" : ""}`}>
            <div className="flex items-center gap-2">
              <KindChip kind={c.kind} />
              <span className="ml-auto text-[11px] text-faint">{c.when}</span>
            </div>
            <p className="mt-2 text-sm font-semibold">{c.title}</p>
            <div className="mt-3 flex items-center gap-2 text-xs text-muted">
              <span className="font-medium text-ink">{c.from}</span>
              <span className="rounded-full border border-line-strong px-1.5 py-px text-[10.5px] font-semibold">{c.badge}</span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 font-semibold text-ink">
                <Check className="size-3" /> Dismiss <span className="font-mono text-payment">+{c.refund}</span>
              </span>
              {i === 0 && (
                <span className="hidden items-center gap-0.5 rounded-lg bg-ink px-2 py-1 font-semibold text-white sm:inline-flex">
                  Open <ArrowUpRight className="size-3" />
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

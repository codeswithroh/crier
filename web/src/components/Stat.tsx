import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Tone = "plain" | "bell" | "ink" | "payment";

const TONES: Record<Tone, string> = {
  plain: "card text-ink",
  bell: "rounded-[18px] bg-bell text-white shadow-[0_10px_30px_-12px_rgb(204_65_25/0.7)]",
  ink: "rounded-[18px] bg-ink text-white shadow-[0_10px_30px_-12px_rgb(23_23_27/0.6)]",
  payment: "rounded-[18px] bg-payment text-white shadow-[0_10px_30px_-12px_rgb(4_120_87/0.6)]",
};

export function Stat({
  label,
  value,
  unit,
  caption,
  icon: Icon,
  tone = "plain",
  loading,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  caption?: ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  loading?: boolean;
}) {
  const sub = tone === "plain" ? "text-muted" : "text-white/90";
  return (
    <div className={`${TONES[tone]} flex min-h-[118px] flex-col justify-between p-4 sm:p-5`}>
      <div className={`flex items-center justify-between text-xs font-medium ${sub}`}>
        <span>{label}</span>
        {Icon && <Icon className="size-4" />}
      </div>
      {loading ? (
        <div className={`mt-3 h-8 w-20 ${tone === "plain" ? "skeleton" : "rounded-lg bg-white/20"}`} />
      ) : (
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="tnum text-[28px] font-semibold leading-none tracking-tight sm:text-[32px]">{value}</span>
          {unit && <span className={`text-sm font-medium ${sub}`}>{unit}</span>}
        </div>
      )}
      {caption && <p className={`mt-2 text-xs leading-snug ${sub}`}>{caption}</p>}
    </div>
  );
}

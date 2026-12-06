import { kindMeta } from "../lib/kinds.ts";

export function KindChip({ kind }: { kind: string }) {
  const m = kindMeta(kind);
  const Icon = m.icon;
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: m.soft, color: m.ink }}>
      <Icon className="size-3" strokeWidth={2.4} />
      {m.label}
    </span>
  );
}

export function KindDot({ kind }: { kind: string }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: kindMeta(kind).color }} />;
}

export function NewChip() {
  return <span className="rounded-full bg-bell px-1.5 py-px text-[10px] font-bold tracking-wide text-white">NEW</span>;
}

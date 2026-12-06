import type { ReactNode } from "react";

export interface BarRow {
  key: string;
  label: ReactNode;
  value: number;
  color?: string;
  right?: ReactNode;
}

/** Horizontal bars, scaled to the largest value. */
export function BarList({ rows, max }: { rows: BarRow[]; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <div className="min-w-0 flex-1 truncate">{r.label}</div>
            <div className="tnum shrink-0 font-mono text-xs text-muted">{r.right ?? r.value.toLocaleString()}</div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#F0EEE9]">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${Math.max(2, (r.value / top) * 100)}%`, background: r.color ?? "var(--color-ink)" }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

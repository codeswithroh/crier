import { ago } from "@crier/js";

/** "4 min ago" when the block time is known, else "#1,234,567". */
export function whenLabel(times: Map<number, number>, height: number): string {
  if (height === 0) return "genesis";
  const t = times.get(height);
  return t ? ago(t) : `#${height.toLocaleString()}`;
}

export function dayLabel(ms: number | undefined): string {
  if (!ms) return "Time not indexed yet";
  const d = new Date(ms);
  const today = new Date();
  const y = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export function clock(ms: number | undefined): string {
  return ms ? new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) : "";
}

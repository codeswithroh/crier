import { UGNOT } from "./config.ts";

/** 24000 -> "0.024 GNOT"; keeps up to 6 decimals, trims zeros. */
export function gnot(ugnot: number | bigint, opts: { unit?: boolean; digits?: number } = {}): string {
  const n = Number(ugnot) / UGNOT;
  const digits = opts.digits ?? (Math.abs(n) >= 100 ? 2 : Math.abs(n) >= 1 ? 3 : 6);
  const s = n.toFixed(digits).replace(/\.?0+$/, "");
  return opts.unit === false ? s : `${s} GNOT`;
}

/** "g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn" -> "g1ck7n…qjtn". */
export function shortAddr(a: string): string {
  return a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}

/** "gno.land/r/g1abc…/questboard/v1" -> "r/g1abc…xyz/questboard/v1". */
export function shortPath(p: string): string {
  const s = p.replace(/^gno\.land\//, "");
  return s.replace(/g1[0-9a-z]{38}/g, (a) => shortAddr(a));
}

/** Relative time: "just now", "4 min ago", "3 h ago", "2 d ago". */
export function ago(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

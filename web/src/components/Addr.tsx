import { shortAddr } from "@crier/js";

export function Addr({ addr, nameOf, className = "" }: { addr: string; nameOf?: (a: string) => string | undefined; className?: string }) {
  const n = nameOf?.(addr);
  return (
    <span title={addr} className={`font-mono text-[12.5px] ${className}`}>
      {n ? `@${n}` : shortAddr(addr)}
    </span>
  );
}

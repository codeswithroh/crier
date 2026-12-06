import type { ReactNode } from "react";
import { shortAddr } from "@crier/js";
import { useAccount } from "../lib/account.tsx";

export function PageTitle({ title, right }: { title: string; right?: ReactNode }) {
  const acc = useAccount();
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight sm:text-2xl">{title}</h1>
        <p className="mt-0.5 font-mono text-xs text-muted lg:hidden">
          {acc.name ? `@${acc.name} · ` : ""}
          {shortAddr(acc.address)}
        </p>
      </div>
      {right}
    </div>
  );
}

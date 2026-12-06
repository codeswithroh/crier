import { useContext } from "react";
import { useLocation } from "react-router";
import { shortAddr } from "@crier/js";
import { Brand } from "../../components/Brand.tsx";
import { Lookup } from "../../components/Lookup.tsx";
import { ConnectButton } from "../../components/ConnectButton.tsx";
import { CopyButton } from "../../components/CopyButton.tsx";
import { AccountCtx } from "../../lib/account.tsx";
import { sectionOf } from "../../lib/nav.ts";

export function TopBar() {
  const acc = useContext(AccountCtx);
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-3 sm:px-6">
        <div className="md:hidden">
          <Brand to="/" />
        </div>
        {acc && (
          <div className="hidden min-w-0 items-center gap-2 lg:flex">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-white font-mono text-xs font-semibold ring-1 ring-line">
              {(acc.name ?? acc.address.slice(2, 4)).slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold">{acc.name ? `@${acc.name}` : "Inbox"}</p>
              <p className="flex items-center gap-1 font-mono text-[11.5px] text-muted">
                {shortAddr(acc.address)}
                <CopyButton text={acc.address} label="" className="!px-1 !py-0 text-faint hover:text-ink" />
              </p>
            </div>
          </div>
        )}
        <div className="ml-auto hidden w-full max-w-sm sm:block">
          <Lookup section={sectionOf(pathname)} />
        </div>
        <div className="ml-auto sm:ml-0">
          <ConnectButton currentAddress={acc?.address} />
        </div>
      </div>
      <div className="px-4 pb-3 sm:hidden">
        <Lookup section={sectionOf(pathname)} />
      </div>
    </header>
  );
}

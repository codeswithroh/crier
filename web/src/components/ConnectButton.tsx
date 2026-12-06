import { Link, useNavigate } from "react-router";
import { Wallet, Loader2 } from "lucide-react";
import { shortAddr } from "@crier/js";
import { useWallet } from "../lib/wallet.tsx";

export function ConnectButton({ currentAddress }: { currentAddress?: string }) {
  const w = useWallet();
  const nav = useNavigate();
  if (w.address) {
    const mine = w.address === currentAddress;
    return (
      <Link
        to={`/app/${w.address}`}
        title={mine ? "Connected: you can sign writes for this inbox" : "Connected. Open your own inbox"}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-medium"
      >
        <span className="size-2 rounded-full bg-payment" />
        <span className="font-mono text-[12.5px]">{shortAddr(w.address)}</span>
        {!mine && <span className="hidden text-xs text-muted lg:inline">your inbox</span>}
      </Link>
    );
  }
  return (
    <div className="flex flex-col items-end">
      <button
        onClick={async () => {
          const a = await w.connect();
          if (a) nav(`/app/${a}`);
        }}
        disabled={w.connecting}
        title={w.installed ? "Connect the Adena wallet" : "Adena extension not detected"}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-3.5 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-60"
      >
        {w.connecting ? <Loader2 className="size-4 animate-spin" /> : <Wallet className="size-4" />}
        <span className="hidden sm:inline">Connect Adena</span>
        <span className="sm:hidden">Connect</span>
      </button>
      {w.error && (
        <span className="mt-1 max-w-56 text-right text-[11px] text-bell">
          {w.error}
          {!w.installed && (
            <>
              {" · "}
              <a className="underline" href="https://www.adena.app/" target="_blank" rel="noreferrer">
                get Adena
              </a>
            </>
          )}
        </span>
      )}
    </div>
  );
}

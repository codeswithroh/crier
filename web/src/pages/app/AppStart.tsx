import { Link, useNavigate } from "react-router";
import { ArrowRight, Wallet } from "lucide-react";
import { shortAddr } from "@crier/js";
import { Brand, BellMark } from "../../components/Brand.tsx";
import { Lookup } from "../../components/Lookup.tsx";
import { DEMO_ADDRESS, net } from "../../lib/chain.ts";
import { prefs } from "../../lib/storage.ts";
import { useWallet } from "../../lib/wallet.tsx";

export function AppStart() {
  const last = prefs.lastWho();
  const w = useWallet();
  const nav = useNavigate();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Brand />
        <Link to="/" className="text-sm font-medium text-muted hover:text-ink">
          What is Crier?
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 pb-24">
        <div className="card p-6 sm:p-8">
          <BellMark className="size-11" ring />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">Whose inbox?</h1>
          <p className="mt-1.5 text-sm text-muted">Any address on {net.name} ({net.chainId}) is readable. Connect Adena to dismiss and mute.</p>
          <div className="mt-6">
            <Lookup size="lg" autoFocus />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Link
              to={`/app/${DEMO_ADDRESS}`}
              className="flex items-center justify-between rounded-xl bg-bell px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-12px_rgb(204_65_25/0.7)] hover:brightness-105"
            >
              Try the demo inbox <ArrowRight className="size-4" />
            </Link>
            <button
              onClick={async () => {
                const a = await w.connect();
                if (a) nav(`/app/${a}`);
              }}
              className="flex items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold hover:border-line-strong"
            >
              Connect Adena <Wallet className="size-4" />
            </button>
          </div>
          {w.error && <p className="mt-2 text-xs text-bell">{w.error}</p>}
          {last && last !== DEMO_ADDRESS && (
            <Link to={`/app/${encodeURIComponent(last)}`} className="mt-5 block text-xs text-muted hover:text-ink">
              Last viewed: <span className="font-mono">{last.startsWith("g1") ? shortAddr(last) : last}</span> →
            </Link>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-faint">
          Demo inbox: <span className="font-mono">{shortAddr(DEMO_ADDRESS)}</span>, a test wallet that receives notices from Questboard and Circle.
        </p>
      </main>
    </div>
  );
}

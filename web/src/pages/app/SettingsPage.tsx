import { useEffect, useState } from "react";
import { BellOff, BellRing, Link2, Link2Off, MonitorSmartphone, Send, Sparkles } from "lucide-react";
import { POLL_MS, useAccount } from "../../lib/account.tsx";
import { prefs } from "../../lib/storage.ts";
import { sha256Hex } from "../../lib/extra.ts";
import { Card, CardHead } from "../../components/Card.tsx";
import { Sender } from "../../components/TrustBadge.tsx";
import { WriteAction } from "../../components/WriteAction.tsx";
import { EmptyState, ErrorState, SkeletonRows } from "../../components/States.tsx";
import { PageTitle } from "../../components/PageTitle.tsx";

export function SettingsPage() {
  return (
    <>
      <PageTitle title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <MutedCard />
        <TelegramCard />
        <BrowserCard />
        <SeenCard />
      </div>
    </>
  );
}

function MutedCard() {
  const acc = useAccount();
  const muted = acc.inbox.data?.muted ?? [];
  return (
    <Card>
      <CardHead title="Muted senders" hint="Stored on chain in your inbox. New notices from them are dropped, and their events hide in Activity." />
      {acc.inbox.error ? (
        <ErrorState compact source="rpc" error={acc.inbox.error} retry={acc.inbox.reload} />
      ) : !acc.inbox.data ? (
        <SkeletonRows n={2} h="h-10" />
      ) : muted.length === 0 ? (
        <EmptyState icon={BellOff} title="No muted senders" text="Use Mute sender on any notice in the inbox." />
      ) : (
        <ul className="divide-y divide-line">
          {muted.map((m) => (
            <li key={m} className="flex items-center justify-between gap-3 py-2.5">
              <Sender from={m} nameOf={acc.nameOf} />
              <WriteAction
                id={`unmute:${m}`}
                formArgs={{ sender: m }}
                spec={{ func: "Unmute", args: [m], gasWanted: 10_000_000, done: "Sender unmuted", landed: (ib) => !ib.muted.includes(m) }}
                className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold hover:border-line-strong"
              >
                Unmute
              </WriteAction>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function TelegramCard() {
  const acc = useAccount();
  const [code, setCode] = useState("");
  const [hash, setHash] = useState("");
  useEffect(() => {
    let live = true;
    if (code.trim()) void sha256Hex(code.trim()).then((h) => live && setHash(h));
    else setHash("");
    return () => {
      live = false;
    };
  }, [code]);
  const bound = acc.inbox.data?.channel;
  return (
    <Card>
      <CardHead
        title="Telegram"
        hint="Only sha256(code) goes on chain. No chat id, no handle."
        right={
          bound ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-payment/10 px-2 py-0.5 text-[11px] font-semibold text-payment">
              <Link2 className="size-3" /> bound
            </span>
          ) : (
            <span className="rounded-full bg-bg px-2 py-0.5 text-[11px] font-semibold text-muted ring-1 ring-line">not bound</span>
          )
        }
      />
      <ol className="space-y-3 text-sm">
        <Step n={1}>
          Run the bridge from <span className="font-mono text-[12.5px]">bridge/</span> with your bot token (see its README).
        </Step>
        <Step n={2}>
          Send <span className="font-mono text-[12.5px]">/start</span> to your bot. It replies with a one-time code. Paste it here:
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="one-time code"
            spellCheck={false}
            aria-label="One-time code from the bot"
            className="mt-2 h-9 w-full rounded-lg border border-line px-3 font-mono text-[12.5px] outline-none transition focus:border-ink/40 focus:ring-4 focus:ring-bell/15"
          />
          {hash && <p className="mt-1 break-all font-mono text-[10.5px] text-faint">sha256 {hash}</p>}
        </Step>
        <Step n={3}>
          Sign <span className="font-mono text-[12.5px]">BindChannel</span> with the commitment.
          <div className="mt-2 flex flex-wrap gap-2">
            {hash ? (
              <WriteAction
                id="bind"
                formArgs={{ commitment: hash }}
                spec={{ func: "BindChannel", args: [hash], gasWanted: 10_000_000, done: "Telegram bound", landed: (ib) => ib.channel === hash }}
                className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Send className="size-3.5" /> Bind channel
              </WriteAction>
            ) : (
              <span className="rounded-lg bg-bg px-3 py-1.5 text-xs text-faint ring-1 ring-line">paste a code first</span>
            )}
            {bound && (
              <WriteAction
                id="unbind"
                formArgs={{}}
                spec={{ func: "UnbindChannel", args: [], gasWanted: 10_000_000, done: "Telegram unbound", landed: (ib) => !ib.channel }}
                className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold"
              >
                <Link2Off className="size-3.5" /> Unbind
              </WriteAction>
            )}
          </div>
        </Step>
      </ol>
      {bound && <p className="mt-3 break-all font-mono text-[10.5px] text-faint">on chain: {bound}</p>}
    </Card>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-bold text-white">{n}</span>
      <div className="min-w-0 flex-1 pt-0.5 text-muted">{children}</div>
    </li>
  );
}

function BrowserCard() {
  const acc = useAccount();
  const supported = typeof window !== "undefined" && "Notification" in window;
  const [on, setOn] = useState(() => prefs.notify() && supported && Notification.permission === "granted");
  const [perm, setPerm] = useState(supported ? Notification.permission : "denied");
  const toggle = async () => {
    if (!supported) return;
    if (on) {
      prefs.setNotify(false);
      setOn(false);
      return;
    }
    const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    setPerm(p);
    const ok = p === "granted";
    prefs.setNotify(ok);
    setOn(ok);
    if (ok) new Notification("Crier notifications on", { body: "You will get one when a realm names this address, while this tab is open.", icon: "/favicon.svg" });
  };
  return (
    <Card>
      <CardHead title="Browser notifications" hint="Only while this tab is open. Crier has no server to push from." />
      <div className="flex items-center gap-4">
        <div className={`grid size-11 shrink-0 place-items-center rounded-2xl ${on ? "bg-bell text-white" : "bg-bg text-muted ring-1 ring-line"}`}>
          {on ? <BellRing className="size-5" /> : <MonitorSmartphone className="size-5" />}
        </div>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">{on ? "On for this browser" : "Off"}</p>
          <p className="text-xs text-muted">
            {!supported
              ? "This browser has no Notification API."
              : perm === "denied"
                ? "Blocked in browser settings for this site."
                : `Source: the tx-indexer, checked every ${POLL_MS / 1000} s${acc.live === "error" ? " (unreachable now)" : ""}.`}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={on}
          aria-label="Browser notifications"
          disabled={!supported || perm === "denied"}
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-40 ${on ? "bg-bell" : "bg-line-strong"}`}
        >
          <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
        </button>
      </div>
    </Card>
  );
}

function SeenCard() {
  const acc = useAccount();
  return (
    <Card>
      <CardHead title="Since your last visit" hint="Kept in this browser's storage, per address. Another device has its own." />
      <div className="flex items-center gap-4">
        <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-bell-soft text-bell">
          <Sparkles className="size-5" />
        </div>
        <div className="flex-1">
          <p className="tnum text-2xl font-semibold leading-none">{acc.newCount}</p>
          <p className="mt-1 text-xs text-muted">items marked NEW</p>
        </div>
        <button onClick={acc.markSeen} disabled={!acc.newCount} className="rounded-xl border border-line px-3 py-2 text-xs font-semibold disabled:opacity-40">
          Mark all seen
        </button>
      </div>
    </Card>
  );
}

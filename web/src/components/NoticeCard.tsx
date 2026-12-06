import { ArrowUpRight, BellOff, Check } from "lucide-react";
import { DISMISS_GAS_WANTED, gnot, linkUrl, refundEstimate, type Notice } from "@crier/js";
import { useAccount } from "../lib/account.tsx";
import { net } from "../lib/chain.ts";
import { kindMeta } from "../lib/kinds.ts";
import { whenLabel } from "../lib/time.ts";
import { KindChip, NewChip } from "./KindChip.tsx";
import { Sender } from "./TrustBadge.tsx";
import { WriteAction } from "./WriteAction.tsx";

export function NoticeCard({ n, muted }: { n: Notice; muted: boolean }) {
  const acc = useAccount();
  const refund = refundEstimate(n);
  const isNew = acc.isNewNotice(n);
  return (
    <article className="card relative overflow-hidden p-4 sm:p-5">
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: kindMeta(n.kind).color }} />
      <div className="flex flex-wrap items-center gap-2">
        <KindChip kind={n.kind} />
        {isNew && <NewChip />}
        <span className="ml-auto text-xs text-faint" title={`block ${n.height.toLocaleString()}`}>
          #{n.id} · {whenLabel(acc.times, n.height)}
        </span>
      </div>
      <h3 className="mt-2.5 text-[15px] font-semibold leading-snug">{n.title}</h3>
      {n.body && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted">{n.body}</p>}
      <div className="mt-3 flex min-w-0 items-center gap-1.5 text-xs text-muted">
        <span className="shrink-0">from</span>
        <Sender from={n.from} nameOf={acc.nameOf} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {n.link && (
          <a
            href={linkUrl(net, n.link)}
            target="_blank"
            rel="noreferrer"
            title={n.link}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-ink/90"
          >
            Open <ArrowUpRight className="size-3.5" />
          </a>
        )}
        <WriteAction
          id={`dismiss:${n.id}`}
          formArgs={{ id: n.id }}
          spec={{
            func: "Dismiss",
            args: [String(n.id)],
            gasWanted: DISMISS_GAS_WANTED,
            done: `Dismissed #${n.id}, ~${gnot(refund)} back`,
            landed: (ib) => !ib.notices.some((x) => x.id === n.id),
          }}
          className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold hover:border-line-strong"
        >
          <Check className="size-3.5" /> Dismiss
          <span className="tnum font-mono text-[11px] text-payment">+{gnot(refund, { unit: false })}</span>
        </WriteAction>
        {!muted ? (
          <WriteAction
            id={`mute:${n.from}`}
            formArgs={{ sender: n.from }}
            spec={{
              func: "Mute",
              args: [n.from],
              gasWanted: 10_000_000,
              done: "Sender muted",
              landed: (ib) => ib.muted.includes(n.from),
            }}
            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-bg hover:text-ink"
          >
            <BellOff className="size-3.5" /> Mute sender
          </WriteAction>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 text-xs text-faint">
            <BellOff className="size-3.5" /> sender muted
          </span>
        )}
      </div>
    </article>
  );
}

import type { ReactNode } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { actionUrl, shortAddr } from "@crier/js";
import { useAccount, type WriteSpec } from "../lib/account.tsx";
import { useWallet } from "../lib/wallet.tsx";
import { net } from "../lib/chain.ts";

/**
 * A Crier write. Signs through Adena when the connected wallet owns this
 * inbox; otherwise links to gnoweb's form for the same call, prefilled.
 */
export function WriteAction({
  id,
  spec,
  formArgs,
  children,
  className = "",
  onClick,
}: {
  id: string;
  spec: WriteSpec;
  formArgs: Record<string, string | number>;
  children: ReactNode;
  className?: string;
  /** Replaces the direct write (used to ask for confirmation first). */
  onClick?: () => void;
}) {
  const acc = useAccount();
  const wallet = useWallet();
  const busy = acc.pending.has(id);
  const cls = `inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60 ${className}`;

  if (acc.canSign) {
    return (
      <button type="button" disabled={busy} className={cls} onClick={onClick ?? (() => void acc.write(id, spec))}>
        {busy && <Loader2 className="size-3.5 animate-spin" />}
        {children}
      </button>
    );
  }
  const why = !wallet.address
    ? `Read-only view. Opens the ${spec.func} form on gnoweb; sign it with ${shortAddr(acc.address)}. Connect Adena as that address to sign here.`
    : `Connected wallet ${shortAddr(wallet.address)} does not own this inbox. Opens the ${spec.func} form on gnoweb.`;
  return (
    <a href={actionUrl(net, net.crier, spec.func, formArgs)} target="_blank" rel="noreferrer" title={why} className={cls}>
      {children}
      <ExternalLink className="size-3 opacity-60" />
    </a>
  );
}

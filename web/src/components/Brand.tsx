import { Link } from "react-router";

/** A town crier's hand bell: wooden handle, brass bell, red clapper. */
export function BellMark({ className = "size-7", ring = false }: { className?: string; ring?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#17171B" />
      <g className={ring ? "origin-[16px_7px] animate-ring" : undefined}>
        <rect x="14.3" y="4.5" width="3.4" height="6" rx="1.7" fill="#E5512F" />
        <path d="M16 9.2c-4 0-6.6 3-6.6 7v3.6L7.6 22.6c-.3.5 0 1.1.6 1.1h15.6c.6 0 .9-.6.6-1.1l-1.8-2.8v-3.6c0-4-2.6-7-6.6-7Z" fill="#F6F5F2" />
        <circle cx="16" cy="26" r="1.9" fill="#E5512F" />
      </g>
    </svg>
  );
}

export function Brand({ to = "/", ring = false }: { to?: string; ring?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="Crier home">
      <BellMark ring={ring} />
      <span className="text-[17px] font-semibold tracking-tight">Crier</span>
    </Link>
  );
}

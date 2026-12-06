import { useState } from "react";
import { useNavigate } from "react-router";
import { Search } from "lucide-react";

/** Address or @name input. Navigates to /app/<who>/<section>. */
export function Lookup({ section = "", size = "md", autoFocus }: { section?: string; size?: "md" | "lg"; autoFocus?: boolean }) {
  const [v, setV] = useState("");
  const nav = useNavigate();
  const lg = size === "lg";
  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        const who = v.trim();
        if (!who) return;
        nav(`/app/${encodeURIComponent(who)}${section ? `/${section}` : ""}`);
        setV("");
      }}
    >
      <Search className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-faint ${lg ? "left-4 size-5" : "left-3 size-4"}`} />
      <input
        value={v}
        autoFocus={autoFocus}
        onChange={(e) => setV(e.target.value)}
        placeholder="g1… address or @name"
        aria-label="Look up an address or @name"
        spellCheck={false}
        autoCapitalize="off"
        className={`w-full rounded-xl border border-line bg-white font-mono text-ink outline-none transition placeholder:font-sans placeholder:text-faint focus:border-ink/40 focus:ring-4 focus:ring-bell/15 ${
          lg ? "h-13 pl-12 pr-28 text-[15px]" : "h-10 pl-9 pr-3 text-sm"
        }`}
      />
      {lg && (
        <button className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90">
          Look up
        </button>
      )}
    </form>
  );
}

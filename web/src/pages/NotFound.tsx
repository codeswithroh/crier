import { Link } from "react-router";
import { BellMark } from "../components/Brand.tsx";

export function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <BellMark className="mx-auto size-10" />
        <h1 className="mt-4 text-lg font-semibold">Nothing at this path</h1>
        <p className="mt-1 text-sm text-muted">Inboxes live at /app/g1… or /app/@name.</p>
        <Link to="/app" className="mt-5 inline-block rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">
          Open the dashboard
        </Link>
      </div>
    </main>
  );
}

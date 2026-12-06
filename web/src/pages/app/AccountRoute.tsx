import { useEffect } from "react";
import { Link, Outlet, useLocation, useParams } from "react-router";
import { SearchX, UserX } from "lucide-react";
import { AccountProvider, useAccount, useResolve } from "../../lib/account.tsx";
import { prefs } from "../../lib/storage.ts";
import { sectionOf } from "../../lib/nav.ts";
import { MobileTabs, Sidebar } from "../../components/Sidebar.tsx";
import { TopBar } from "./TopBar.tsx";
import { ErrorState, EmptyState } from "../../components/States.tsx";
import { DEMO_ADDRESS } from "../../lib/chain.ts";

export function AccountRoute() {
  const { who = "" } = useParams();
  const res = useResolve(who);
  const base = `/app/${encodeURIComponent(decodeURIComponent(who))}`;

  useEffect(() => {
    if (res.data) prefs.setLastWho(decodeURIComponent(who));
  }, [res.data, who]);

  if (!res.data) {
    return (
      <Frame base={base} badges={{}}>
        <TopBar />
        <div className="mx-auto max-w-lg px-4 pt-16">
          {res.error ? (
            res.error.startsWith("Invalid: ") ? (
              <div className="card">
                <EmptyState
                  icon={SearchX}
                  title="Not an address or name"
                  text={res.error.slice(9)}
                  action={
                    <Link to={`/app/${DEMO_ADDRESS}`} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">
                      Try the demo inbox
                    </Link>
                  }
                />
              </div>
            ) : res.error.startsWith("No address") ? (
              <div className="card">
                <EmptyState
                  icon={UserX}
                  title={`@${decodeURIComponent(who).replace(/^@/, "")} is not registered`}
                  text="Names come from r/sys/users. Try a g1 address instead."
                  action={
                    <Link to={`/app/${DEMO_ADDRESS}`} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">
                      Try the demo inbox
                    </Link>
                  }
                />
              </div>
            ) : (
              <ErrorState source="rpc" error={res.error} retry={res.reload} />
            )
          ) : (
            <div className="skeleton h-40" />
          )}
        </div>
      </Frame>
    );
  }

  return (
    <AccountProvider key={res.data.address} who={who} address={res.data.address} name={res.data.name}>
      <Shell base={base} />
    </AccountProvider>
  );
}

function Shell({ base }: { base: string }) {
  const acc = useAccount();
  const { pathname } = useLocation();
  const badges = { inbox: acc.inbox.data?.unread ?? 0 };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [sectionOf(pathname)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Frame base={base} badges={badges}>
      <TopBar />
      <main className="mx-auto w-full max-w-[1320px] px-4 pb-28 pt-5 sm:px-6 md:pb-12">
        <Outlet />
      </main>
    </Frame>
  );
}

function Frame({ base, badges, children }: { base: string; badges: Record<string, number>; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar base={base} badges={badges} />
      <div className="min-w-0 flex-1">{children}</div>
      <MobileTabs base={base} badges={badges} />
    </div>
  );
}

// Everything the dashboard knows about one address: inbox (RPC), activity,
// refunds and block times (indexer), names, "since last visit" markers and the
// live subscription. Pages read it through useAccount().
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  call,
  adena,
  isAddress,
  namespaceOf,
  type ActivityItem,
  type Inbox,
  type Notice,
} from "@crier/js";
import { realmName } from "./realm.ts";
import { crier, indexer, names, net, sleep } from "./chain.ts";
import { useLoad, type Load } from "./useLoad.ts";
import { useWallet } from "./wallet.tsx";
import { prefs, seenStore, type Seen } from "./storage.ts";
import { txUrl } from "./extra.ts";
import { useToast } from "./toast.tsx";

export interface WriteSpec {
  func: "Dismiss" | "DismissAll" | "Mute" | "Unmute" | "UnbindChannel" | "BindChannel";
  args: string[];
  gasWanted: number;
  /** Short past-tense label for the toast: "Dismissed #12". */
  done: string;
  /** Inbox state that proves the write landed (RPC nodes lag a few seconds). */
  landed: (ib: Inbox) => boolean;
}

export interface Account {
  who: string;
  address: string;
  name: string | null;
  inbox: Load<Inbox>;
  activity: Load<ActivityItem[]>;
  refunds: Load<{ ugnot: number; bytes: number; txs: number }>;
  head: Load<{ height: number; time: number | undefined }>;
  times: Map<number, number>;
  /** Re-render key for name lookups. */
  nameOf: (addr: string) => string | undefined;
  isNewNotice: (n: Notice) => boolean;
  isNewActivity: (a: ActivityItem) => boolean;
  newCount: number;
  markSeen: () => void;
  /** Connected Adena address owns this inbox, so writes can be signed here. */
  canSign: boolean;
  pending: Set<string>;
  write: (key: string, spec: WriteSpec) => Promise<boolean>;
  live: "off" | "on" | "error";
  liveCount: number;
}

export const AccountCtx = createContext<Account | null>(null);
const Ctx = AccountCtx;

/** How often the dashboard asks the indexer for new events. */
export const POLL_MS = 8000;

export function useAccount(): Account {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAccount outside AccountProvider");
  return v;
}

/** Resolve "/app/:who" (address, @name or name) to an address. */
export function useResolve(who: string) {
  return useLoad(
    "rpc",
    async () => {
      const w = decodeURIComponent(who).trim();
      if (isAddress(w)) return { address: w, name: await names.nameOf(w) };
      // Reject input that can be neither, without a round trip to r/sys/users.
      // Patterns are r/sys/users' own reAddressLookalike and reName.
      if (/^g1[a-z0-9]{20,}$/i.test(w)) throw new Error(`Invalid: "${w.slice(0, 48)}" is not a valid g1 address (40 characters, bech32)`);
      if (!/^@?[a-z][a-z0-9]*([_-][a-z0-9]+)*$/i.test(w)) throw new Error(`Invalid: "${w.slice(0, 48)}" is neither a g1 address nor a username`);
      const r = await names.resolve(w);
      if (!r) throw new Error(`No address is registered as @${w.replace(/^@/, "")} in r/sys/users`);
      return r;
    },
    [who],
  );
}

export function AccountProvider({ who, address, name, children }: { who: string; address: string; name: string | null; children: ReactNode }) {
  const wallet = useWallet();
  const toast = useToast();
  const [namesVersion, setNamesVersion] = useState(0);
  const [times, setTimes] = useState<Map<number, number>>(new Map());
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [live, setLive] = useState<Account["live"]>("off");
  const [liveCount, setLiveCount] = useState(0);

  const inbox = useLoad("rpc", () => crier.inbox(address), [address]);
  const activity = useLoad("indexer", () => indexer.activity(address, { limit: 60 }), [address]);
  const refunds = useLoad("indexer", () => indexer.refunds(address, net.crier), [address]);
  const head = useLoad(
    "indexer",
    async () => {
      const height = await indexer.latestHeight();
      const t = await indexer.blockTimes([height]).catch(() => new Map<number, number>());
      return { height, time: t.get(height) };
    },
    [],
  );

  // Poll the indexer head so "freshness" stays honest.
  useEffect(() => {
    const t = setInterval(() => void head.reload(), 20_000);
    return () => clearInterval(t);
  }, [head.reload]);

  // Block times and names for everything on screen.
  useEffect(() => {
    const heights = [...(inbox.data?.notices.map((n) => n.height) ?? []), ...(activity.data?.map((a) => a.height) ?? [])];
    const todo = heights.filter((h) => !times.has(h));
    if (todo.length) {
      indexer
        .blockTimes(todo.slice(0, 200))
        .then((m) => setTimes((old) => new Map([...old, ...m])))
        .catch(() => {});
    }
    const addrs = new Set<string>();
    for (const n of inbox.data?.notices ?? []) addrs.add(n.fromCode ? namespaceOf(n.from) : n.from);
    for (const m of inbox.data?.muted ?? []) addrs.add(m.includes("/") ? namespaceOf(m) : m);
    for (const a of activity.data ?? []) {
      addrs.add(namespaceOf(a.pkgPath));
      for (const at of a.attrs) if (isAddress(at.value)) addrs.add(at.value);
    }
    void names.warm(addrs).then(() => setNamesVersion((v) => v + 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inbox.data, activity.data]);

  const nameOf = useCallback((a: string) => names.cachedName(a), [namesVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- since your last visit (O5) ----
  const [baseline, setBaseline] = useState<Seen | null>(null);
  const baselineSet = useRef<string | null>(null);
  useEffect(() => {
    if (!inbox.data || !activity.data || baselineSet.current === address) return;
    baselineSet.current = address;
    const current: Seen = {
      id: Math.max(0, ...inbox.data.notices.map((n) => n.id)),
      height: Math.max(0, ...inbox.data.notices.map((n) => n.height), ...activity.data.map((a) => a.height)),
    };
    // Keep the baseline for this tab session so a reload does not wipe the markers.
    const sessKey = `crier:baseline:${address}`;
    const sess = sessionStorage.getItem(sessKey);
    const prev = sess ? (JSON.parse(sess) as Seen) : seenStore.get(address);
    const base = prev ?? current;
    sessionStorage.setItem(sessKey, JSON.stringify(base));
    setBaseline(base);
    seenStore.set(address, current);
  }, [inbox.data, activity.data, address]);

  const isNewNotice = useCallback((n: Notice) => !!baseline && n.id > baseline.id, [baseline]);
  const isNewActivity = useCallback((a: ActivityItem) => !!baseline && a.height > baseline.height, [baseline]);
  const newCount = useMemo(
    () => (inbox.data?.notices.filter(isNewNotice).length ?? 0) + (activity.data?.filter((a) => a.pkgPath !== net.crier && isNewActivity(a)).length ?? 0),
    [inbox.data, activity.data, isNewNotice, isNewActivity],
  );
  const markSeen = useCallback(() => {
    const current: Seen = {
      id: Math.max(0, ...(inbox.data?.notices.map((n) => n.id) ?? [])),
      height: Math.max(0, ...(inbox.data?.notices.map((n) => n.height) ?? []), ...(activity.data?.map((a) => a.height) ?? [])),
    };
    seenStore.set(address, current);
    sessionStorage.setItem(`crier:baseline:${address}`, JSON.stringify(current));
    setBaseline(current);
  }, [inbox.data, activity.data, address]);

  // ---- live feed (O4) ----
  // The indexer's websocket answers 403 to any request carrying a browser
  // Origin header (checked 2026-12-06: localhost and onyx.testnets.gno.land
  // both refused; no Origin gets 101). So in the browser we poll the same
  // filtered query. Indexer.subscribe still works from Node (bridge, MCP).
  const reloadInbox = inbox.reload;
  const setActivity = activity.set;
  const activityRef = useRef(activity.data);
  activityRef.current = activity.data;
  useEffect(() => {
    let stopped = false;
    const onItem = (item: ActivityItem) => {
      setLiveCount((c) => c + 1);
      if (prefs.notify() && "Notification" in window && Notification.permission === "granted") {
        const isNotice = item.pkgPath === net.crier && item.type === "Noticed";
        new Notification(isNotice ? "New notice on Crier" : `${realmName(item.pkgPath)}: ${item.type}`, {
          body: isNotice ? `From ${item.attrs.find((a) => a.key === "from")?.value ?? "a realm"}` : `You are "${item.roles.join(", ")}" in this event`,
          tag: item.key,
          icon: "/favicon.svg",
        });
      }
    };
    const tick = async () => {
      const known = activityRef.current;
      if (!known) return; // first load not done yet
      try {
        const latest = await indexer.activity(address, { limit: 15 });
        if (stopped) return;
        setLive("on");
        const seen = new Set(known.map((a) => a.key));
        const fresh = latest.filter((a) => !seen.has(a.key));
        if (!fresh.length) return;
        setActivity([...fresh, ...known]);
        fresh.forEach(onItem);
        if (fresh.some((a) => a.pkgPath === net.crier)) void reloadInbox();
      } catch {
        if (!stopped) setLive("error");
      }
    };
    // First check as soon as the first activity read has landed, then every POLL_MS.
    let first: ReturnType<typeof setTimeout>;
    const kick = () => {
      if (stopped) return;
      if (!activityRef.current) first = setTimeout(kick, 1000);
      else void tick();
    };
    first = setTimeout(kick, 1000);
    const t = setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(t);
    };
  }, [address, reloadInbox, setActivity]);

  // ---- writes ----
  const canSign = !!wallet.address && wallet.address === address && !!adena();

  const write = useCallback(
    async (key: string, spec: WriteSpec) => {
      if (!wallet.address) return false;
      setPending((s) => new Set(s).add(key));
      try {
        const res = await call(net, wallet.address, net.crier, spec.func, spec.args, spec.gasWanted);
        toast({ tone: "ok", text: `${spec.done} at block ${res.height.toLocaleString()}`, href: txUrl(res.hash) });
        // Nodes behind the public RPC lag each other; read until the change shows.
        for (let i = 0; i < 8; i++) {
          await sleep(i === 0 ? 800 : 1500);
          const ib = await crier.inbox(address).catch(() => null);
          if (ib && spec.landed(ib)) {
            inbox.set(ib);
            break;
          }
        }
        void refunds.reload();
        void activity.reload();
        return true;
      } catch (e) {
        toast({ tone: "error", text: `${spec.func} failed: ${e instanceof Error ? e.message : String(e)}` });
        return false;
      } finally {
        setPending((s) => {
          const n = new Set(s);
          n.delete(key);
          return n;
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wallet.address, address, toast],
  );

  const value: Account = {
    who,
    address,
    name,
    inbox,
    activity,
    refunds,
    head,
    times,
    nameOf,
    isNewNotice,
    isNewActivity,
    newCount,
    markSeen,
    canSign,
    pending,
    write,
    live,
    liveCount,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

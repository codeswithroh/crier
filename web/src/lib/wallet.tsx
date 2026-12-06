import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { adena, connect as connectAdena } from "@crier/js";
import { net } from "./chain.ts";

interface WalletState {
  address: string | undefined;
  connecting: boolean;
  error: string | undefined;
  installed: boolean;
  connect: () => Promise<string | undefined>;
  disconnect: () => void;
}

const Ctx = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string>();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string>();
  const [installed, setInstalled] = useState(() => !!adena());

  // Adena injects itself after page load; look again for a few seconds.
  useEffect(() => {
    if (installed) return;
    const t = setInterval(() => adena() && setInstalled(true), 500);
    const stop = setTimeout(() => clearInterval(t), 4000);
    return () => {
      clearInterval(t);
      clearTimeout(stop);
    };
  }, [installed]);

  useEffect(() => {
    adena()?.On?.("changedAccount", (v) => {
      if (typeof v === "string") setAddress(v);
    });
  }, [installed]);

  const connect = useCallback(async () => {
    setError(undefined);
    if (!adena()) {
      setError("Adena is not installed in this browser");
      return undefined;
    }
    setConnecting(true);
    try {
      const a = await connectAdena(net);
      setAddress(a);
      return a;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setConnecting(false);
    }
  }, []);

  return (
    <Ctx.Provider value={{ address, connecting, error, installed, connect, disconnect: () => setAddress(undefined) }}>
      {children}
    </Ctx.Provider>
  );
}

export function useWallet(): WalletState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
}

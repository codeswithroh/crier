import { useCallback, useEffect, useRef, useState } from "react";
import type { Source } from "./chain.ts";

export interface Load<T> {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  source: Source;
  reload: () => Promise<void>;
  /** Replace data without a network call (after a write). */
  set: (v: T) => void;
}

/**
 * Run an async read, keep the last good value while reloading, and expose
 * which backend it hit. `deps` restart the read.
 */
export function useLoad<T>(source: Source, fn: () => Promise<T>, deps: unknown[]): Load<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const gen = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = useCallback(async () => {
    const g = ++gen.current;
    setLoading(true);
    try {
      const v = await fnRef.current();
      if (g !== gen.current) return;
      setData(v);
      setError(undefined);
    } catch (e) {
      if (g !== gen.current) return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (g === gen.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setData(undefined);
    setError(undefined);
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading, source, reload, set: setData };
}

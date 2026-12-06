// Small typed wrappers around localStorage. Everything here is per device.

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private mode or full: markers just reset */
  }
}

/** Highest notice id and block height seen for an address (O5). */
export interface Seen {
  id: number;
  height: number;
}

export const seenStore = {
  get: (addr: string) => read<Seen | null>(`crier:seen:${addr}`, null),
  set: (addr: string, v: Seen) => write(`crier:seen:${addr}`, v),
};

export const prefs = {
  notify: () => read<boolean>("crier:notify", false),
  setNotify: (on: boolean) => write("crier:notify", on),
  lastWho: () => read<string | null>("crier:last", null),
  setLastWho: (who: string) => write("crier:last", who),
};

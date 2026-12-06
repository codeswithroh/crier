// Bridge state in one JSON file. Writes go to a temp file and are renamed
// into place, so a crash mid-write leaves the previous state intact.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface Binding {
  chatId: number;
  /** sha256 hex the address put on chain with BindChannel. */
  commitment: string;
  since: number;
}

export interface Pending {
  chatId: number;
  createdAt: number;
}

export interface State {
  /** Highest block height whose Crier events are fully handled. 0 = not started. */
  cursor: number;
  /**
   * Events already handled at the block after the cursor, when a poll
   * failed partway through that block. Lets the retry skip them.
   */
  done?: { height: number; count: number };
  /** Telegram getUpdates offset. */
  tgOffset: number;
  /** commitment -> chat waiting for that BindChannel. */
  pending: Record<string, Pending>;
  /** address -> chat. One chat per address, as the realm keeps one channel per inbox. */
  bindings: Record<string, Binding>;
}

export const emptyState = (): State => ({ cursor: 0, tgOffset: 0, pending: {}, bindings: {} });

export interface Store {
  state: State;
  save(): void;
}

export class FileStore implements Store {
  state: State;
  readonly file: string;

  constructor(dir: string) {
    this.file = join(dir, "state.json");
    this.state = FileStore.read(this.file);
  }

  static read(file: string): State {
    try {
      return { ...emptyState(), ...(JSON.parse(readFileSync(file, "utf8")) as Partial<State>) };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return emptyState();
      throw new Error(`cannot read ${file}: ${(e as Error).message}`);
    }
  }

  save(): void {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    renameSync(tmp, this.file);
  }
}

export class MemoryStore implements Store {
  state = emptyState();
  saves = 0;
  save(): void {
    this.saves++;
  }
}

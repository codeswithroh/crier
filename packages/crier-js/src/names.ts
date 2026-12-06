// Name <-> address lookups through r/sys/users, with a small cache.

import { isAddress } from "./crier.ts";
import type { GnoRpc } from "./rpc.ts";

const USERS = "gno.land/r/sys/users";

/** Pull (address, name) out of a qeval'd *users.UserData, or null for nil. */
export function parseUserData(out: string): { address: string; name: string } | null {
  const m = /\("(g1[0-9a-z]{38})" \.uverse\.address\),\("([^"]+)" string\)/.exec(out);
  return m ? { address: m[1]!, name: m[2]! } : null;
}

export class Names {
  private byAddr = new Map<string, string | null>();
  private byName = new Map<string, string | null>();

  constructor(private readonly rpc: GnoRpc) {}

  /** Cached name for an address, without a network call. */
  cachedName(address: string): string | undefined {
    return this.byAddr.get(address) ?? undefined;
  }

  async nameOf(address: string): Promise<string | null> {
    if (this.byAddr.has(address)) return this.byAddr.get(address)!;
    let name: string | null = null;
    try {
      name = parseUserData(await this.rpc.qeval(USERS, `ResolveAddress("${address}")`))?.name ?? null;
    } catch {
      name = null;
    }
    this.byAddr.set(address, name);
    if (name) this.byName.set(name, address);
    return name;
  }

  async addressOf(name: string): Promise<string | null> {
    name = name.replace(/^@/, "").trim();
    if (this.byName.has(name)) return this.byName.get(name)!;
    let addr: string | null = null;
    try {
      addr = parseUserData(await this.rpc.qeval(USERS, `ResolveName("${name.replace(/"/g, "")}")`))?.address ?? null;
    } catch {
      addr = null;
    }
    this.byName.set(name, addr);
    if (addr) this.byAddr.set(addr, name);
    return addr;
  }

  /** Accept "g1…", "@name" or "name"; return the address and a display label. */
  async resolve(who: string): Promise<{ address: string; name: string | null } | null> {
    who = who.trim();
    if (isAddress(who)) return { address: who, name: await this.nameOf(who) };
    const address = await this.addressOf(who);
    return address ? { address, name: who.replace(/^@/, "") } : null;
  }

  /** Look up many addresses at once (deduplicated, in parallel). */
  async warm(addresses: Iterable<string>): Promise<void> {
    const todo = [...new Set(addresses)].filter((a) => isAddress(a) && !this.byAddr.has(a));
    await Promise.all(todo.map((a) => this.nameOf(a)));
  }
}

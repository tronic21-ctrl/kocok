// Keputusan keeper, fungsi murni tanpa jaringan dan tanpa LLM: grup mana yang boleh di-draw sekarang.
import { Status, type GroupState } from "../kocok.ts";

export interface DrawCandidate {
  groupId: bigint;
  round: number;
}

/** Kontrak menerima draw kalau status Active dan block.timestamp > revealDeadline. */
export function decide(groups: GroupState[], chainTime: bigint): DrawCandidate[] {
  return groups
    .filter((g) => g.status === Status.Active && chainTime > g.revealDeadline)
    .sort((a, b) => (a.revealDeadline < b.revealDeadline ? -1 : a.revealDeadline > b.revealDeadline ? 1 : 0))
    .map((g) => ({ groupId: g.id, round: g.round }));
}

/** Rem pengaman: maksimal `limit` transaksi dalam jendela `windowMs`. */
export class RateLimit {
  private sent: number[] = [];
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(limit: number, windowMs: number) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  allow(now: number): boolean {
    this.sent = this.sent.filter((t) => now - t < this.windowMs);
    return this.sent.length < this.limit;
  }

  record(now: number): void {
    this.sent.push(now);
  }
}

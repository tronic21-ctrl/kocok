// Bentuk data grup dan anggota seperti yang dibaca dari kontrak.
import type { Address, Hex } from "viem";

export const STATUS = { None: 0, Open: 1, Active: 2, Completed: 3 } as const;

export interface Grup {
  id: bigint;
  creator: Address;
  size: number;
  round: number;
  unwonActive: number;
  feeBps: number;
  status: number;
  contribution: bigint;
  minCollateral: bigint;
  contributeDeadline: bigint;
  revealDeadline: bigint;
  pot: bigint;
  coverageBps: number;
  deferredCount: number;
  uncoveredDebt: bigint;
  members: Address[];
  period: bigint | undefined; // dari event GroupCreated, tidak ada di getGroup
  revealWindow: bigint | undefined;
}

export interface Anggota {
  address: Address;
  joined: boolean;
  won: boolean;
  expelled: boolean;
  wonRound: number;
  lastPaidRound: number;
  commitRound: number;
  revealedRound: number;
  deferredRound: number;
  missCount: number;
  collateral: bigint;
  withheld: bigint;
  claimable: bigint;
  debt: bigint;
  credit: bigint;
  commitment: Hex;
}

/** Satu undian dari event Drawn. Pot putaran itu = bisaDitarik + ditahan + upah. */
export interface Undian {
  putaran: number;
  pemenang: Address;
  bisaDitarik: bigint;
  ditahan: bigint;
  upah: bigint;
  /** true kalau tidak ada yang membuka amplop dan kontrak memakai cara cadangan (blockhash). */
  cadangan: boolean;
}

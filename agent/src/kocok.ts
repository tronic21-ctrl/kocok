// Pembacaan status Kocok dari chain. Dipakai indexer dan keeper. Hanya baca.
import type { Address, PublicClient } from "viem";
import { kocokAbi } from "./abi.ts";

export const Status = { None: 0, Open: 1, Active: 2, Completed: 3 } as const;

export interface GroupState {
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
}

export interface MemberState {
  address: Address;
  position: number;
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
}

export async function readGroupCount(client: PublicClient, kocok: Address, blockNumber?: bigint): Promise<bigint> {
  return client.readContract({ address: kocok, abi: kocokAbi, functionName: "groupCount", blockNumber });
}

export async function readGroup(client: PublicClient, kocok: Address, id: bigint, blockNumber?: bigint): Promise<GroupState> {
  const [creator, size, round, unwonActive, feeBps, status, contribution, minCollateral, cdl, rdl, pot] =
    await client.readContract({ address: kocok, abi: kocokAbi, functionName: "getGroup", args: [id], blockNumber });
  return {
    id,
    creator,
    size,
    round,
    unwonActive,
    feeBps,
    status,
    contribution,
    minCollateral,
    contributeDeadline: cdl,
    revealDeadline: rdl,
    pot,
  };
}

/** Status lengkap satu grup, termasuk angka yang tidak ada di getGroup. owedRounds sengaja tidak dipakai:
 *  fungsi itu mengembalikan 0 untuk anggota antrean, padahal utangnya masih ada di debt.
 *  `blockNumber` = baca keadaan di blok itu (indexer: blok yang sama dengan event terakhir yang dibaca). */
export async function readGroupFull(client: PublicClient, kocok: Address, id: bigint, blockNumber?: bigint) {
  const base = { address: kocok, abi: kocokAbi, blockNumber } as const;
  const [group, coverageBps, deferredCount, uncoveredDebt, addresses] = await Promise.all([
    readGroup(client, kocok, id, blockNumber),
    client.readContract({ ...base, functionName: "getCoverageBps", args: [id] }),
    client.readContract({ ...base, functionName: "getDeferredCount", args: [id] }),
    client.readContract({ ...base, functionName: "getUncoveredDebt", args: [id] }),
    client.readContract({ ...base, functionName: "getMembers", args: [id] }),
  ]);
  const members: MemberState[] = [];
  for (const [position, address] of addresses.entries()) {
    const m = await client.readContract({ ...base, functionName: "getMember", args: [id, address] });
    members.push({
      address,
      position,
      won: m.won,
      expelled: m.expelled,
      wonRound: m.wonRound,
      lastPaidRound: m.lastPaidRound,
      commitRound: m.commitRound,
      revealedRound: m.revealedRound,
      deferredRound: m.deferredRound,
      missCount: m.missCount,
      collateral: m.collateral,
      withheld: m.withheld,
      claimable: m.claimable,
      debt: m.debt,
      credit: m.credit,
    });
  }
  return { group, coverageBps, deferredCount, uncoveredDebt, members };
}

export type GroupFull = Awaited<ReturnType<typeof readGroupFull>>;

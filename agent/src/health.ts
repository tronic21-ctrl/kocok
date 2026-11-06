// Pemeriksaan untuk /health di layanan baca. Dihitung dari data chain, jadi tetap jalan walau keeper mati.
import { formatUnits } from "viem";
import type { GroupRow } from "./indexer/queries.ts";

/** Grup Active yang revealDeadline-nya sudah lewat lebih dari `graceSeconds` tapi belum di-draw. */
export function overdueDraws(groups: GroupRow[], chainTime: number, graceSeconds: number) {
  return groups
    .filter((g) => g.status === 2 && chainTime > g.revealDeadline + graceSeconds)
    .map((g) => ({ groupId: g.id, round: g.round, lewatDetik: chainTime - g.revealDeadline }));
}

/** Status fee QUSDC yang menumpuk di wallet keeper (kontrak mengirim fee draw ke msg.sender). */
export function keeperFeeStatus(address: string, balance: bigint, limit: bigint) {
  return {
    alamat: address,
    saldoQusdc: formatUnits(balance, 6),
    batasQusdc: formatUnits(limit, 6),
    lewatBatas: balance > limit,
  };
}

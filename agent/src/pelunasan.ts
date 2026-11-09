// Buku besar grup untuk rincian pelunasan di Telegram (D1, D3), dari event yang disimpan indexer.
// Hitungannya di frontend/src/logika/bukubesar.ts (sama dengan aplikasi), dan selalu dicocokkan dengan baris anggota
// indexer. Kalau tidak cocok, rincian() mengembalikan null: tampilkan total saja.
import { bukuCocok, putarBukuBesar, rincianPenarikan, type BukuBesar } from "../../frontend/src/logika/bukubesar.ts";
import type { Db } from "./indexer/db.ts";
import { listGroupEvents, type GroupRow, type MemberRow } from "./indexer/queries.ts";

export interface BukuGrup {
  buku: BukuBesar;
  cocok: boolean;
  /** Rincian yang bisa ditarik untuk alamat ini, atau null kalau buku besar tidak cocok atau tidak ada rincian. */
  rincian: (alamat: string) => [string, bigint][] | null;
}

/** Hanya untuk grup yang sudah selesai, karena pelunasan terjadi saat grup selesai. */
export function bukuGrup(db: Db, g: GroupRow, members: MemberRow[]): BukuGrup | undefined {
  if (g.status !== 3) return undefined;
  const buku = putarBukuBesar(
    listGroupEvents(db, g.id).map((e) => ({ nama: e.name, args: e.args })),
    BigInt(g.contribution),
  );
  const cocok = bukuCocok(
    buku,
    members.map((m) => ({ address: m.address, collateral: BigInt(m.collateral), withheld: BigInt(m.withheld), claimable: BigInt(m.claimable) })),
  );
  return { buku, cocok, rincian: (alamat) => (cocok ? (rincianPenarikan(buku, alamat) ?? null) : null) };
}

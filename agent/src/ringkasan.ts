// Ringkasan angka resmi satu anggota, dihitung deterministik dari data indexer. Dipakai /status dan sebagai
// "angka resmi" yang selalu tampil sebelum penjelasan AI.
import type { Db } from "./indexer/db.ts";
import { getGroupRow, listMemberships, type GroupRow, type MemberRow } from "./indexer/queries.ts";
import { qusdc } from "./format.ts";
import { bisaDitarik, kalimatTertunda } from "../../frontend/src/logika/uang.ts";
import { keadaanUang, rincianSisaAkhir } from "./pengingat/jadwal.ts";

const STATUS = ["-", "menunggu anggota penuh", "berjalan", "selesai"];

/** Grup selesai: total yang bisa ditarik sekaligus, sama dengan tombol Tarik semua sisa uang di aplikasi. */
function sisaSelesai(m: MemberRow): string {
  const { total, rincian } = rincianSisaAkhir(m);
  return `- Bisa ditarik sekarang: ${qusdc(total)}${rincian ? ` (${rincian})` : ""}`;
}

/** Grup berjalan: angka dari bisaDitarik (D2), dengan alasan kalau hadiah tertunda. */
function sisaBerjalan(g: GroupRow, m: MemberRow): string {
  const b = bisaDitarik(g.status, keadaanUang(m));
  return `- Bisa ditarik: ${qusdc(b.jumlah)}${b.tertunda ? ` (${kalimatTertunda(b.tertunda, qusdc)})` : ""}`;
}

export function memberSummary(g: GroupRow, m: MemberRow): string {
  const lines = [
    `Grup #${g.id} (${STATUS[g.status] ?? g.status}), putaran ${g.round} dari ${g.size}`,
    m.won ? `- Sudah dapat giliran di putaran ${m.wonRound}` : m.deferredRound !== 0 ? `- Antre sejak putaran ${m.deferredRound}` : "- Belum dapat giliran",
    `- Jaminan: ${qusdc(m.collateral)}`,
    `- Uang ditahan: ${qusdc(m.withheld)}`,
    g.status === 3 ? sisaSelesai(m) : sisaBerjalan(g, m),
  ];
  // pemenang lama tetap wajib setor, jadi status setoran putaran ini selalu disebut selama grup berjalan
  if (g.status === 2 && !m.expelled) {
    lines.splice(2, 0, `- Setoran putaran ${g.round}: ${m.lastPaidRound === g.round ? "sudah masuk" : "belum masuk"}`);
  }
  if (BigInt(m.debt) > 0n) lines.push(`- Utang ke anggota lain: ${qusdc(m.debt)}`);
  if (BigInt(m.credit) > 0n) lines.push(`- Piutang dari anggota lain: ${qusdc(m.credit)}`);
  if (m.expelled) lines.push("- Dikeluarkan dari grup");
  return lines.join("\n");
}

export function summariesFor(db: Db, addresses: string[]): { group: GroupRow; member: MemberRow; text: string }[] {
  const out = [];
  for (const address of addresses) {
    for (const m of listMemberships(db, address)) {
      const g = getGroupRow(db, m.groupId);
      if (g) out.push({ group: g, member: m, text: memberSummary(g, m) });
    }
  }
  return out;
}

// Ringkasan angka resmi satu anggota, dihitung deterministik dari data indexer. Dipakai /status dan sebagai
// "angka resmi" yang selalu tampil sebelum penjelasan AI.
import type { Db } from "./indexer/db.ts";
import { getGroupRow, listMembers, listMemberships, type GroupRow, type MemberRow } from "./indexer/queries.ts";
import { qusdc } from "./format.ts";
import { bisaDitarik, kalimatTertunda } from "../../frontend/src/logika/uang.ts";
import { kalimatRincian } from "../../frontend/src/logika/bukubesar.ts";
import { bukuGrup } from "./pelunasan.ts";
import { keadaanUang, rincianSisaAkhir } from "./pengingat/jadwal.ts";

const STATUS = ["-", "menunggu anggota penuh", "berjalan", "selesai"];

/** Grup selesai: total yang bisa ditarik sekaligus, sama dengan tombol Tarik semua sisa uang di aplikasi. */
function sisaSelesai(m: MemberRow, rincianBuku?: [string, bigint][] | null): string {
  const { total, rincian } = rincianSisaAkhir(m);
  // rincian dari buku besar (D3) kalau ada; null = buku besar tidak cocok, total saja
  const teks = rincianBuku === undefined ? rincian : rincianBuku === null ? "" : kalimatRincian(rincianBuku, qusdc);
  return `- Bisa ditarik sekarang: ${qusdc(total)}${teks ? ` (${teks})` : ""}`;
}

/** Grup berjalan: angka dari bisaDitarik (D2), dengan alasan kalau hadiah tertunda. */
function sisaBerjalan(g: GroupRow, m: MemberRow): string {
  const b = bisaDitarik(g.status, keadaanUang(m));
  return `- Bisa ditarik sekarang: ${qusdc(b.jumlah)}${b.tertunda ? ` (${kalimatTertunda(b.tertunda, qusdc)})` : ""}`;
}

export function memberSummary(g: GroupRow, m: MemberRow, rincian?: [string, bigint][] | null): string {
  const lines = [
    `Grup #${g.id} (${STATUS[g.status] ?? g.status}), putaran ${g.round} dari ${g.size}`,
    m.won ? `- Sudah dapat giliran di putaran ${m.wonRound}` : m.deferredRound !== 0 ? `- Antre sejak putaran ${m.deferredRound}` : "- Belum dapat giliran",
    `- Jaminan: ${qusdc(m.collateral)}`,
    `- Uang ditahan: ${qusdc(m.withheld)}`,
    g.status === 3 ? sisaSelesai(m, rincian) : sisaBerjalan(g, m),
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
      // grup selesai: rincian pelunasan dari buku besar event grup (D3)
      if (g) out.push({ group: g, member: m, text: memberSummary(g, m, bukuGrup(db, g, listMembers(db, g.id))?.rincian(m.address)) });
    }
  }
  return out;
}

type ItemStatus = { group: GroupRow; member: MemberRow; text: string };

/** Balasan /status: grup selesai yang tidak menyisakan uang untuk alamat ini diringkas jadi satu baris di akhir,
 *  supaya grup lama tidak memenuhi balasan dengan angka 0 (temuan 10 uji C1). */
export function teksStatus(items: ItemStatus[]): string {
  const kosong = (i: ItemStatus) =>
    i.group.status === 3 && BigInt(i.member.collateral) + BigInt(i.member.withheld) + BigInt(i.member.claimable) === 0n;
  const lengkap = items.filter((i) => !kosong(i)).map((i) => i.text);
  // satu chat bisa menautkan beberapa alamat di grup yang sama: setiap grup disebut sekali, urut nomor
  const ids = [...new Set(items.filter(kosong).map((i) => i.group.id))].sort((a, b) => a - b).map((id) => `#${id}`);
  const daftar = ids.length <= 2 ? ids.join(" dan ") : `${ids.slice(0, -1).join(", ")}, dan ${ids.at(-1)}`;
  return [...lengkap, ...(ids.length ? [`Grup selesai tanpa sisa uang: ${daftar}.`] : [])].join("\n\n");
}

// Cara status dan angka uang ditampilkan. Fungsi murni tanpa React, supaya bisa dites tanpa browser. Kalimatnya
// tetap dari src/logika/; di sini hanya dipilih warna dan dipisahkan angka uangnya.
import type { StatusAnggota } from "../logika/tampilan.ts";

/** Tingkat warna status (docs/desain/desain-kocok.md, tabel Status): aman = sudah setor, sudah buka, selesai;
 *  perhatian = belum setor, belum buka, menunggu; bahaya = jaminan terpotong, antre, utang, denda, dikeluarkan. */
export type TingkatStatus = "baik" | "perhatian" | "bahaya" | "biasa";

const KATA_BAHAYA = /antre|dikeluarkan|tidak setor|jaminan|utang|denda/i;

export function tingkatStatus(s: StatusAnggota): TingkatStatus {
  if (s.jenis !== "perhatian") return s.jenis;
  return KATA_BAHAYA.test(s.teks) ? "bahaya" : "perhatian";
}

/** Kata status tanpa tanda "! " di depannya: tanda itu pindah ke dalam titik berwarna, jadi tidak ditulis dua kali. */
export function kataStatus(teks: string): string {
  return teks.replace(/^!\s+/, "");
}

/** Potongan teks dengan angka uang dipisah, supaya angka di tombol memakai DM Sans walau tombolnya memakai Anton.
 *  "Setor 100 MockQUSDC" -> [{teks: "Setor "}, {teks: "100 MockQUSDC", angka: true}]. */
export function pisahAngka(teks: string): { teks: string; angka: boolean }[] {
  const hasil: { teks: string; angka: boolean }[] = [];
  let sisa = 0;
  for (const m of teks.matchAll(/\d[\d.,]*(?:\s+\S*QUSDC)?/g)) {
    if (m.index > sisa) hasil.push({ teks: teks.slice(sisa, m.index), angka: false });
    hasil.push({ teks: m[0], angka: true });
    sisa = m.index + m[0].length;
  }
  if (sisa < teks.length) hasil.push({ teks: teks.slice(sisa), angka: false });
  return hasil;
}

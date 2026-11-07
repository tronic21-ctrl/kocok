// Status setiap anggota untuk daftar. Status tidak pernah dibedakan lewat warna saja:
// yang perlu perhatian selalu diawali "!", dan semua status punya teks.
import { faseGrup, wouldBeFined, type Fase } from "./aturan.ts";
import type { Anggota, Grup } from "./tipe.ts";

export type JenisStatus = "baik" | "perhatian" | "biasa";

export interface StatusAnggota {
  teks: string;
  jenis: JenisStatus;
}

const perhatian = (teks: string): StatusAnggota => ({ teks: `! ${teks}`, jenis: "perhatian" });
const baik = (teks: string): StatusAnggota => ({ teks, jenis: "baik" });
const biasa = (teks: string): StatusAnggota => ({ teks, jenis: "biasa" });

export function statusAnggota(g: Grup, m: Anggota, fase: Fase): StatusAnggota {
  if (m.expelled) return perhatian("Dikeluarkan");
  if (fase === "menunggu-anggota") return biasa("Sudah gabung");
  if (fase === "selesai") return m.won ? biasa(`Dapat giliran putaran ${m.wonRound}`) : biasa("Selesai");
  if (fase === "setor") {
    if (m.lastPaidRound === g.round) return baik("Sudah setor");
    if (m.deferredRound !== 0) return perhatian("Antre, belum setor");
    return perhatian("Belum setor");
  }
  if (fase === "buka") {
    if (m.won) return biasa("Sudah dapat giliran");
    if (m.deferredRound !== 0) return perhatian("Antre");
    if (m.revealedRound === g.round) return baik("Sudah buka");
    if (wouldBeFined(m, g.round)) return perhatian("Belum buka");
    return perhatian("Tidak ikut undian");
  }
  // siap-dikocok
  if (m.won) return biasa("Sudah dapat giliran");
  if (m.revealedRound === g.round) return baik("Ikut undian");
  return perhatian("Tidak ikut undian");
}

/** Judul daftar saat fase buka: "3 dari 4 sudah buka". Penyebutnya hanya yang ikut undian putaran ini,
 *  jadi anggota yang sudah dapat giliran atau antre tidak ditunggu. */
export function ringkasanBuka(g: Grup, anggota: Anggota[]) {
  const ikut = anggota.filter((m) => !m.won && !m.expelled && m.deferredRound === 0 && m.commitRound === g.round);
  const sudah = ikut.filter((m) => m.revealedRound === g.round).length;
  return { sudah, total: ikut.length, judul: `${sudah} dari ${ikut.length} sudah buka` };
}

/** Urutan daftar: "Kamu" selalu paling atas, sisanya mengikuti urutan bergabung. */
export function urutkanAnggota<T extends { address: string }>(daftar: T[], akun: string | undefined): T[] {
  if (!akun) return daftar;
  const a = akun.toLowerCase();
  return [...daftar.filter((m) => m.address.toLowerCase() === a), ...daftar.filter((m) => m.address.toLowerCase() !== a)];
}

export { faseGrup };

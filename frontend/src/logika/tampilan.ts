// Status setiap anggota untuk daftar. Status tidak pernah dibedakan lewat warna saja:
// yang perlu perhatian selalu diawali "!", dan semua status punya teks.
import { faseGrup, jumlahCalon, wouldBeFined, type Fase } from "./aturan.ts";
import type { Anggota, Grup } from "./tipe.ts";

export type JenisStatus = "baik" | "perhatian" | "biasa";

export interface StatusAnggota {
  teks: string;
  jenis: JenisStatus;
}

const perhatian = (teks: string): StatusAnggota => ({ teks: `! ${teks}`, jenis: "perhatian" });
const baik = (teks: string): StatusAnggota => ({ teks, jenis: "baik" });
const biasa = (teks: string): StatusAnggota => ({ teks, jenis: "biasa" });

/** Awal sepertiga terakhir fase setor, saat pengingat kedua Telegram dikirim. */
function mulaiSepertigaAkhir(g: Grup): bigint {
  const period = g.period ?? 0n;
  return g.contributeDeadline - period + (period * 2n) / 3n;
}

/** Calon undian biasa: belum menang, tidak dikeluarkan, tidak antre. Sama dengan _collectCandidates di kontrak. */
function calon(m: Anggota): boolean {
  return !m.won && !m.expelled && m.deferredRound === 0;
}

export type Ramalan = "aman" | "antre" | "keluar" | "menang-antrean" | "antre-lalu-menang";

/**
 * Apa yang akan dilakukan kocok (_settleDues) pada setiap anggota yang belum setor putaran ini, urut seperti
 * g.members (kuota antrean terisi satu per satu): setoran tertutup uang ditahan dan jaminan ("aman"), masuk antrean
 * karena jaminan tidak cukup ("antre"), atau dikeluarkan karena antrean sudah penuh ("keluar").
 */
export function ramalanKocok(g: Grup, anggota: Anggota[]): Ramalan[] {
  let antre = g.deferredCount;
  return anggota.map((m) => {
    if (m.expelled || m.lastPaidRound === g.round) return "aman";
    const dariDitahan = m.withheld < g.contribution ? m.withheld : g.contribution;
    const kurang = g.contribution - dariDitahan;
    if (kurang === 0n || m.collateral >= kurang) return "aman";
    if (m.won || m.deferredRound !== 0) return "aman"; // kekurangannya menjadi utang, tidak antre lagi
    if (antre >= Math.floor(g.size / 2)) return "keluar";
    antre++;
    return "antre";
  });
}

/** true kalau undian putaran ini akan memakai cara cadangan (blockhash): waktu buka sudah habis, masih ada calon
 *  sesudah kocok menutup setoran (D5), dan tidak ada calon yang membuka amplop. Kalau tidak ada calon tersisa,
 *  pemenangnya dari antrean, bukan undian cadangan. */
export function undianCadangan(g: Grup, anggota: Anggota[], fase: Fase): boolean {
  if (fase !== "siap-dikocok") return false;
  const ramalan = ramalanKocok(g, anggota);
  const tersisa = anggota.filter((m, i) => calon(m) && ramalan[i] === "aman");
  return tersisa.length > 0 && !tersisa.some((m) => m.revealedRound === g.round);
}

/** Status semua anggota untuk daftar di layar grup, dengan ramalan kocok dan undian cadangan (D5). */
export function statusDaftarSemua(g: Grup, anggota: Anggota[], fase: Fase, sekarang?: bigint): StatusAnggota[] {
  const ramalan = fase === "buka" || fase === "siap-dikocok" ? ramalanKocok(g, anggota) : anggota.map((): Ramalan => "aman");
  const cadangan = undianCadangan(g, anggota, fase);
  // _nextInQueue: kalau tidak ada calon tersisa, yang paling dulu antre menang; kalau sama, urutan bergabung (urutan
  // g.members). Yang baru masuk antrean di kocok ini (ramalan "antre") dihitung antre sejak putaran ini, jadi baru
  // menang kalau tidak ada yang sudah antre lebih dulu. Labelnya beda: ia masuk antrean dulu, baru dapat giliran (D5).
  if ((fase === "buka" || fase === "siap-dikocok") && !anggota.some((m, i) => calon(m) && ramalan[i] === "aman")) {
    let terpilih = -1;
    let paling = Infinity;
    anggota.forEach((m, i) => {
      if (m.won || m.expelled) return;
      const sejak = m.deferredRound || (ramalan[i] === "antre" ? g.round : 0);
      if (sejak && sejak < paling) {
        paling = sejak;
        terpilih = i;
      }
    });
    if (terpilih >= 0) ramalan[terpilih] = ramalan[terpilih] === "antre" ? "antre-lalu-menang" : "menang-antrean";
  }
  return anggota.map((m, i) => statusAnggota(g, m, fase, cadangan, sekarang, ramalan[i]));
}

/** Status satu anggota untuk daftar di layar grup, termasuk nomor putaran giliran dan undian cadangan
 *  (kalau tidak ada yang membuka amplop, semua calon ikut, jadi tidak ada yang ditandai "Tidak ikut undian"). */
export function statusAnggota(g: Grup, m: Anggota, fase: Fase, cadangan = false, sekarang?: bigint, ramalan: Ramalan = "aman"): StatusAnggota {
  if (m.expelled) return perhatian("Dikeluarkan");
  if (fase === "menunggu-anggota") return biasa("Sudah gabung");
  if (fase === "setor") {
    // pemenang lama tetap wajib setor, jadi status setornya harus terlihat, ditambah putaran gilirannya
    const giliran = m.won ? ` (giliran putaran ${m.wonRound})` : "";
    if (m.lastPaidRound === g.round) return baik(`Sudah setor${giliran}`);
    if (m.deferredRound !== 0) return perhatian("Antre, belum setor");
    // pemenang undian terakhir baru saja melihat ucapan selamat: tanpa "!" sampai sepertiga terakhir fase setor
    if (m.won && m.wonRound === g.round - 1 && sekarang !== undefined && g.period && sekarang < mulaiSepertigaAkhir(g)) {
      return biasa(`Belum setor${giliran}`);
    }
    return perhatian(`Belum setor${giliran}`);
  }
  if (m.won) return biasa(`Sudah dapat giliran (putaran ${m.wonRound})`);
  if (fase === "selesai") return biasa("Selesai");
  if (ramalan === "menang-antrean") {
    return biasa("Dapat giliran putaran ini lewat antrean");
  }
  if (ramalan === "antre-lalu-menang") return biasa("Masuk antrean saat kocok, lalu dapat giliran putaran ini");
  // kocok lebih dulu menutup setoran yang terlewat: yang jaminannya tidak cukup masuk antrean atau dikeluarkan (D5)
  if (ramalan === "antre") return perhatian("Masuk antrean saat kocok (jaminan tidak cukup)");
  if (ramalan === "keluar") return perhatian("Dikeluarkan saat kocok (antrean penuh)");
  if (cadangan && calon(m)) return biasa("Ikut undian cadangan");
  if (fase === "buka") {
    if (m.deferredRound !== 0) return perhatian("Antre");
    if (m.revealedRound === g.round) return baik("Sudah buka");
    if (wouldBeFined(m, g.round)) return jumlahCalon(g) <= 1 ? biasa("Belum buka (tidak wajib)") : perhatian("Belum buka");
    // belum pasti undian biasa: kalau tidak ada yang membuka, yang tidak setor pun ikut undian cadangan
    return perhatian("Tidak menyerahkan amplop");
  }
  // siap-dikocok, undian biasa
  if (m.deferredRound !== 0) return perhatian("Antre, belum dapat giliran putaran ini");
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

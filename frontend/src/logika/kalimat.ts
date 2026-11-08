// Kalimat tentang uang yang harus mengikuti angka sebenarnya. Dipakai frontend dan bot Telegram (agent meng-import
// file ini langsung), jadi sengaja tanpa import apa pun.

export interface UangAnggota {
  won: boolean;
  withheld: bigint;
  collateral: bigint;
}

/**
 * Dari mana setoran yang terlewat diambil, dengan urutan yang sama seperti _settleDues di kontrak:
 * uang yang ditahan dulu, lalu jaminan. Kalau masih kurang, pemenang mendapat utang, sedangkan anggota yang
 * belum menang pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh).
 * Hasilnya tanpa huruf besar di depan dan tanpa titik, supaya bisa disambung ke kalimat lain.
 */
export function sumberSetoranTerlewat(m: UangAnggota, setoran: bigint): string {
  if (m.withheld >= setoran) return "setoran diambil dari uangmu yang ditahan";

  const kurang = setoran - m.withheld;
  if (m.withheld === 0n && m.collateral === 0n) {
    return m.won
      ? "seluruh setoran jadi utangmu, dipotong dari hadiahmu"
      : "jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)";
  }
  const dari =
    m.withheld > 0n
      ? m.collateral > 0n
        ? "setoran diambil dari uangmu yang ditahan, kurangnya dari jaminanmu"
        : "setoran diambil dari uangmu yang ditahan"
      : "setoran diambil dari jaminanmu";
  if (m.collateral >= kurang) return dari;
  return m.won
    ? `${dari}, dan kekurangannya jadi utangmu`
    : `${dari}, tapi tidak cukup, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)`;
}

/** Kalimat setelah menarik hadiah. Bagian yang ditahan hanya disebut kalau memang ada. */
export function akibatTarikHadiah(withheld: bigint): string {
  return withheld > 0n
    ? "Uang giliranmu pindah ke dompetmu. Bagian yang ditahan tetap menjamin setoranmu berikutnya."
    : "Uang giliranmu pindah ke dompetmu.";
}

export const TEKS_UNDIAN_CADANGAN =
  "Tidak ada yang membuka amplop. Undian memakai cara cadangan, dan semua yang belum dapat giliran tetap ikut. " +
  "Cara cadangan ini kurang acak dibanding amplop.";

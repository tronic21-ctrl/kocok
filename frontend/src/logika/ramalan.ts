// Ramalan kocok: apa yang akan dilakukan _settleDues pada setiap anggota sebelum pemenang dipilih. Fungsi murni
// dengan tipe sekecil mungkin, supaya dipakai bersama oleh aplikasi (Anggota) dan bot (baris indexer).

export type Ramalan = "aman" | "antre" | "keluar" | "menang-antrean" | "antre-lalu-menang";

export interface GrupRamalan {
  contribution: bigint;
  deferredCount: number;
  size: number;
  round: number;
  unwonActive: number;
}

export interface AnggotaRamalan {
  won: boolean;
  expelled: boolean;
  lastPaidRound: number;
  deferredRound: number;
  withheld: bigint;
  collateral: bigint;
}

/**
 * Apa yang akan dilakukan kocok (_settleDues) pada setiap anggota yang belum setor putaran ini, urut seperti
 * g.members (kuota antrean terisi satu per satu): setoran tertutup uang ditahan dan jaminan ("aman"), masuk antrean
 * karena jaminan tidak cukup ("antre"), atau dikeluarkan karena antrean sudah penuh ("keluar").
 */
export function ramalanKocok(g: GrupRamalan, anggota: AnggotaRamalan[]): Ramalan[] {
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

/**
 * Jumlah calon undian saat pemenang dipilih: calon sekarang (belum menang, tidak dikeluarkan, tidak antre, sama
 * dengan _collectCandidates) dikurangi yang akan masuk antrean atau dikeluarkan saat kocok menutup setoran.
 * Kalau hanya satu, ia tetap menang walau tidak membuka amplop (undian cadangan dengan satu calon, tanpa denda).
 * Tanpa daftar anggota, atau dengan daftar yang tidak lengkap, hasilnya tidak pernah lebih kecil dari yang sebenarnya.
 */
export function calonSaatKocok(g: GrupRamalan, anggota: AnggotaRamalan[] = []): number {
  const ramalan = ramalanKocok(g, anggota);
  const hilang = anggota.filter((m, i) => !m.won && !m.expelled && m.deferredRound === 0 && ramalan[i] !== "aman").length;
  return g.unwonActive - g.deferredCount - hilang;
}

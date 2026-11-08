// Penjaga urutan pemuatan data. Polling berkala dan pemuatan ulang sesudah transaksi bisa berjalan bersamaan;
// hasil dari pemuatan yang dimulai lebih dulu tidak boleh menimpa hasil pemuatan yang dimulai belakangan,
// supaya panel "Uangku" tidak kembali ke angka sebelum transaksi.
export interface Urutan {
  /** Dipanggil saat pemuatan dimulai. Mengembalikan nomornya. */
  mulai: () => number;
  /** true kalau belum ada pemuatan lain yang dimulai sesudah nomor ini. */
  terbaru: (nomor: number) => boolean;
}

export function buatUrutan(): Urutan {
  let terakhir = 0;
  return {
    mulai: () => ++terakhir,
    terbaru: (nomor) => nomor === terakhir,
  };
}

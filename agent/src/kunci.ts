// Kunci kirim: tugas yang mengirim pesan Telegram dijalankan satu per satu sesuai urutan masuk. Dipakai penautan
// (/bukti) dan loop pengingat, supaya "Tertaut" selalu sampai sebelum pengingat pertama ke alamat itu (temuan 8 uji
// testnet grup 3). Tugas yang gagal tidak menghentikan tugas berikutnya.
export type Kunci = <T>(tugas: () => Promise<T>) => Promise<T>;

export function buatKunci(): Kunci {
  let rantai: Promise<unknown> = Promise.resolve();
  return <T>(tugas: () => Promise<T>): Promise<T> => {
    const hasil = rantai.then(tugas);
    rantai = hasil.catch(() => undefined);
    return hasil;
  };
}

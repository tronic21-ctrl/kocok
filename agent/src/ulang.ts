// Coba ulang untuk balasan bot Telegram. Pesan dari pengguna sudah dianggap diproses (offset getUpdates maju), jadi
// balasan yang gagal karena jaringan sesaat dicoba lagi beberapa kali sebelum menyerah (temuan 11 uji testnet grup 3).
// Kalau Telegram tetap tidak terjangkau, balasan itu hilang; risiko ini dicatat di README bagian 4.
export const JEDA_ULANG_MS = [2_000, 5_000];

export async function cobaUlang<T>(
  tugas: () => Promise<T>,
  jeda: number[] = JEDA_ULANG_MS,
  tidur: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await tugas();
    } catch (err) {
      if (i >= jeda.length) throw err;
      await tidur(jeda[i]!);
    }
  }
}

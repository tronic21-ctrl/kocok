// Peringatan anti situs palsu. Fungsi murni supaya bisa dites.

/** Kalimat "Penting" di dekat tombol amplop. */
export function pesanPenting(situsResmi: string | undefined): string {
  return situsResmi
    ? `Tanda tangani "Amplop Kocok" hanya di ${situsResmi}. Siapa pun yang memegang tanda tangan itu tahu isi amplopmu.`
    : `Tanda tangani "Amplop Kocok" hanya di aplikasi Kocok resmi. Siapa pun yang memegang tanda tangan itu tahu isi amplopmu.`;
}

/** true kalau halaman ini dibuka dari alamat selain situs resmi. Lokal (localhost, IP) tidak diperingatkan. */
export function bukanSitusResmi(situsResmi: string | undefined, hostSekarang: string): boolean {
  if (!situsResmi) return false;
  if (hostSekarang === "localhost" || /^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(hostSekarang) || hostSekarang.startsWith("localhost:")) return false;
  const resmi = situsResmi.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  return hostSekarang.toLowerCase() !== resmi;
}

export const BOT_TELEGRAM = "kocok_arisan_bot";

/** Tautan t.me yang membuka bot dengan perintah /start tautkan_<alamat>, jadi alamat tidak perlu diketik.
 *  Parameter start Telegram hanya boleh huruf, angka, _ dan -, paling panjang 64: "tautkan_" + 42 = 50. */
export function tautanBukaBot(alamat: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(alamat)) throw new Error("Alamat dompet tidak valid");
  return `https://t.me/${BOT_TELEGRAM}?start=tautkan_${alamat}`;
}

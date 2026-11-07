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

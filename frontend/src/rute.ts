// Pembagian rute hash antara landing dan aplikasi. Fungsi murni supaya bisa dites tanpa browser.
//
// Landing: kosong, "#", "#/", dan hash tanpa garis miring ("#cara", "#bukti") untuk lompat ke bagian landing.
// Aplikasi: semua hash yang diawali "#/" selain "#/". Tautan yang sudah beredar (#/grup/N, #/buat, #/tautkan,
// #/token-uji, dan tautan dari bot Telegram) tetap menuju aplikasi. Hash "#/..." yang tidak dikenal jatuh ke beranda
// aplikasi, sama dengan perilaku sebelum ada landing.

/** Beranda aplikasi. Tombol "Buka aplikasi" di landing dan tombol kembali di aplikasi menuju ke sini. */
export const RUTE_APLIKASI = "#/aplikasi";

export type JenisHalaman = "landing" | "aplikasi";

/** Warna bilah browser di HP (meta theme-color), sama dengan latar bilah atas masing-masing halaman. Keduanya krem
 *  (--kocok-krem di src/token.css), karena aplikasi memakai palet yang sama dengan landing. Bawaan index.html sama
 *  dengan warna aplikasi. */
export const WARNA_TEMA: Record<JenisHalaman, string> = {
  landing: "#fff8e8",
  aplikasi: "#fff8e8",
};

export function jenisHalaman(hash: string): JenisHalaman {
  if (hash === "" || hash === "#" || hash === "#/") return "landing";
  return hash.startsWith("#/") ? "aplikasi" : "landing";
}

/** Id bagian landing dari hash seperti "#bukti", atau undefined kalau hash bukan tautan bagian. */
export function bagianLanding(hash: string): string | undefined {
  const cocok = /^#([a-z][a-z0-9-]{0,40})$/.exec(hash);
  return cocok?.[1];
}

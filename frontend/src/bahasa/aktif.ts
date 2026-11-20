// Bahasa tampilan yang sedang dipakai. Satu nilai untuk seluruh aplikasi, sama seperti simbol token di format.ts.
// Bawaannya "id". Bot Telegram meng-import sebagian logika aplikasi (kalimat.ts, bukubesar.ts, masukan.ts, uang.ts)
// dan tidak pernah memanggil aturBahasa, jadi bot selalu berbahasa Indonesia.
// Sengaja tanpa import apa pun, supaya bisa ikut dipakai dari agent.

export type Bahasa = "id" | "en";

export const DAFTAR_BAHASA: readonly Bahasa[] = ["id", "en"];

let aktif: Bahasa = "id";

export function bahasaAktif(): Bahasa {
  return aktif;
}

export function aturBahasa(b: Bahasa): void {
  aktif = b;
}

export function bahasaSah(nilai: unknown): nilai is Bahasa {
  return nilai === "id" || nilai === "en";
}

export const KUNCI_BAHASA = "kocok:bahasa";

type Simpanan = { getItem(k: string): string | null; setItem(k: string, v: string): void };
/** Membaca properti localStorage pun bisa melempar galat (misalnya cookie diblokir), jadi selalu di dalam try. */
const penyimpanan = (): Simpanan | undefined => (globalThis as { localStorage?: Simpanan }).localStorage;

/** Pilihan bahasa yang tersimpan di perangkat ini. Tidak ada deteksi dari bahasa browser (banyak HP di Indonesia
 *  berbahasa Inggris), jadi tanpa pilihan tersimpan selalu "id". localStorage bisa tidak tersedia (mode privat,
 *  diblokir browser): kembali ke "id". */
export function bahasaTersimpan(): Bahasa {
  try {
    const nilai = penyimpanan()?.getItem(KUNCI_BAHASA);
    return bahasaSah(nilai) ? nilai : "id";
  } catch {
    return "id";
  }
}

/** Menyimpan pilihan bahasa. Gagal menyimpan tidak apa-apa: bahasanya tetap berganti untuk kunjungan ini. */
export function simpanBahasa(b: Bahasa): void {
  try {
    penyimpanan()?.setItem(KUNCI_BAHASA, b);
  } catch {
    // penyimpanan tidak tersedia
  }
}

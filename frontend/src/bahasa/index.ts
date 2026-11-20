// Kamus bahasa yang sedang aktif. Dipanggil saat teks dibuat (bukan saat modul dimuat), jadi pergantian bahasa
// langsung berlaku pada render berikutnya.
import { bahasaAktif, type Bahasa } from "./aktif.ts";
import { en } from "./en.ts";
import { id, type Kamus } from "./id.ts";

export const KAMUS: Record<Bahasa, Kamus> = { id, en };

export function kamus(b: Bahasa = bahasaAktif()): Kamus {
  return KAMUS[b];
}

export type { Kamus } from "./id.ts";
export { aturBahasa, bahasaAktif, bahasaSah, bahasaTersimpan, DAFTAR_BAHASA, KUNCI_BAHASA, simpanBahasa, type Bahasa } from "./aktif.ts";

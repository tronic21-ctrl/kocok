// Teks pembaca layar di layar memuat (src/Pemuat.tsx), sebelum bundel landing atau aplikasi selesai diunduh. Terpisah dari
// kamus supaya cangkang tetap kecil; Record<Bahasa, string> membuat bahasa yang hilang gagal di tsc.
import type { Bahasa } from "./aktif.ts";

export const MEMUAT: Record<Bahasa, string> = { id: "Memuat Kocok", en: "Loading Kocok" };

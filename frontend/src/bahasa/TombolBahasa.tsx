// Tombol pilihan bahasa ID / EN, dipakai aplikasi (bilah atas) dan landing (navigasi). Hanya React dan bahasa aktif,
// tanpa kamus aplikasi atau viem, supaya bundel landing tetap ringan. Dua tombol biasa (Tab, lalu Enter atau spasi);
// yang aktif ditandai aria-pressed. Label pembaca layar ditulis dalam bahasanya sendiri.
import { DAFTAR_BAHASA, type Bahasa } from "./aktif.ts";

/** Nama bahasa dalam bahasanya sendiri, untuk pembaca layar. */
export const NAMA_BAHASA: Record<Bahasa, string> = { id: "Bahasa Indonesia", en: "English" };

export function TombolBahasa({ bahasa, ganti, label, kelas }: { bahasa: Bahasa; ganti: (b: Bahasa) => void; label: string; kelas: string }) {
  return (
    <div className={kelas} role="group" aria-label={label}>
      {DAFTAR_BAHASA.map((b) => (
        <button key={b} type="button" lang={b} aria-pressed={bahasa === b} aria-label={NAMA_BAHASA[b]} onClick={() => ganti(b)}>
          {b.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

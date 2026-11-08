// Parser angka masukan, satu-satunya untuk frontend dan agent (bot Telegram meng-import file ini langsung).
// Format Indonesia: titik untuk ribuan, koma untuk desimal. "1.000" = seribu, "100,5" = seratus koma lima.
// Titik hanya sah kalau diikuti tepat 3 angka, supaya "100.5" gaya Inggris tidak diam-diam terbaca 1.005.
// Sengaja tanpa import apa pun, supaya bisa dipakai dari dua paket tanpa node_modules bersama.

export type HasilAngka = { ok: true; nilai: bigint } | { ok: false; pesan: string };

const BENTUK = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/;

/**
 * Membaca teks angka ke bilangan bulat dalam satuan terkecil, yaitu nilai x 10^desimal.
 * Contoh: ("1.000,5", 6) -> 1_000_500_000n, ("0,5", 2) -> 50n, ("5", 0) -> 5n.
 */
export function bacaAngka(teks: string, desimal: number): HasilAngka {
  const t = teks.trim();
  if (t === "") return { ok: false, pesan: "Isi angkanya dulu." };
  if (t.startsWith("-")) return { ok: false, pesan: "Angka tidak boleh minus." };

  const cocok = BENTUK.exec(t);
  if (!cocok) return { ok: false, pesan: pesanSalah(t, desimal) };

  const utuh = cocok[1]!.replace(/\./g, "");
  const pecahan = cocok[2] ?? "";
  if (pecahan.length > desimal) {
    return {
      ok: false,
      pesan: desimal === 0 ? "Tulis angka bulat, tanpa koma." : `Paling banyak ${desimal} angka di belakang koma.`,
    };
  }
  return { ok: true, nilai: BigInt(utuh + pecahan.padEnd(desimal, "0")) };
}

function pesanSalah(t: string, desimal: number): string {
  const titik = t.split(".").length - 1;
  // satu titik tanpa koma, misalnya "100.5" atau "1.00": hampir pasti maksudnya desimal
  if (titik === 1 && !t.includes(",") && /^\d+\.\d+$/.test(t)) {
    if (desimal === 0) return "Tulis angka bulat, tanpa titik atau koma.";
    return `Tulis ${t.replace(".", ",")} untuk desimal. Titik hanya untuk ribuan, misalnya 1.000.`;
  }
  return "Angka belum benar. Pakai titik untuk ribuan dan koma untuk desimal, misalnya 1.000 atau 100,5.";
}

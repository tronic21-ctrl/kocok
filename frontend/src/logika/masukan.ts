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

export const PESAN_DURASI = "Tulis angka dan satuannya: menit, jam, atau hari. Misalnya 2 hari atau 30 menit.";

/** Angka tanpa satuan: aplikasi bertanya, tidak menebak (temuan 8 uji C1: dulu dianggap jam, padahal tombolnya hari). */
export function pesanTanpaSatuan(angka: string): string {
  return `Satuannya menit, jam, atau hari? Tulis misalnya ${angka} jam atau ${angka} hari.`;
}

export type HasilDurasi = { ok: true; detik: bigint } | { ok: false; pesan: string };

const DETIK_PER: Record<string, bigint> = { menit: 60n, mnt: 60n, m: 60n, jam: 3_600n, j: 3_600n, hari: 86_400n };

/**
 * Lama fase dari kolom "Lainnya", selalu dengan satuan: "30 menit", "90mnt", "1 jam", "1,5 jam", "2 hari".
 * Angka tanpa satuan ditolak dengan pertanyaan satuannya. Kesalahan lain memakai satu pesan sederhana.
 */
export function bacaDurasi(teks: string): HasilDurasi {
  const cocok = /^\s*(\S+?)\s*(hari|jam|j|menit|mnt|m)?\.?\s*$/i.exec(teks);
  if (!cocok) return { ok: false, pesan: PESAN_DURASI };
  const h = bacaAngka(cocok[1]!, 2); // nilai x 100
  if (!h.ok || h.nilai === 0n) return { ok: false, pesan: PESAN_DURASI };
  if (!cocok[2]) return { ok: false, pesan: pesanTanpaSatuan(cocok[1]!) };
  return { ok: true, detik: (h.nilai * DETIK_PER[cocok[2].toLowerCase()]!) / 100n };
}

/** Keadaan kolom lama waktu: chip terakhir yang dipilih, isi kolom "Lainnya", dan nilai yang akan dikirim. */
export interface PilihanDurasi {
  chip: bigint;
  lain: string;
  nilai: bigint;
  galat?: string;
}

export function awalDurasi(chip: bigint): PilihanDurasi {
  return { chip, lain: "", nilai: chip };
}

export function pilihChip(chip: bigint): PilihanDurasi {
  return { chip, lain: "", nilai: chip };
}

/**
 * Mengetik di kolom "Lainnya". Kolom dikosongkan: kembali ke chip terakhir (temuan 16 uji testnet grup 3: dulu nilai
 * ketikan tetap terkirim padahal tidak ada chip yang tersorot). Isian salah: nilai tidak berubah dan galat tampil,
 * jadi tombol Buat grup nonaktif sampai isiannya benar.
 */
export function ketikDurasi(s: PilihanDurasi, teks: string): PilihanDurasi {
  if (teks.trim() === "") return { chip: s.chip, lain: teks, nilai: s.chip };
  const h = bacaDurasi(teks);
  if (!h.ok) return { ...s, lain: teks, galat: h.pesan };
  return { chip: s.chip, lain: teks, nilai: h.detik };
}

/** Chip tersorot hanya kalau kolom "Lainnya" kosong, dan itu chip yang nilainya sedang dikirim. */
export function chipTersorot(s: PilihanDurasi, chip: bigint): boolean {
  return s.lain.trim() === "" && s.chip === chip && s.nilai === chip;
}

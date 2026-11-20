// Parser angka masukan, satu-satunya untuk frontend dan agent (bot Telegram meng-import file ini langsung).
// Format Indonesia: titik untuk ribuan, koma untuk desimal. "1.000" = seribu, "100,5" = seratus koma lima.
// Pemisah ribuan hanya sah kalau diikuti tepat 3 angka, supaya "100.5" gaya Inggris tidak diam-diam terbaca 1.005.
// Bahasa Inggris memakai aturan yang sama dengan pemisah ditukar: "1,000" dan "100.5". Bahasanya mengikuti bahasa
// aktif (src/bahasa/aktif.ts); agent tidak pernah mengubahnya, jadi bot selalu membaca format Indonesia.
// Tanpa import paket apa pun, supaya bisa dipakai dari dua paket tanpa node_modules bersama.
import { bahasaAktif, kamus, type Bahasa } from "../bahasa/index.ts";

export type HasilAngka = { ok: true; nilai: bigint } | { ok: false; pesan: string };

const lepas = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Bentuk angka sah untuk satu bahasa: "1.000,5" (id) atau "1,000.5" (en). */
const bentuk = (ribuan: string, desimal: string) => new RegExp(`^(\\d{1,3}(?:${lepas(ribuan)}\\d{3})+|\\d+)(?:${lepas(desimal)}(\\d+))?$`);
const BENTUK: Record<Bahasa, RegExp> = { id: bentuk(".", ","), en: bentuk(",", ".") };

/**
 * Membaca teks angka ke bilangan bulat dalam satuan terkecil, yaitu nilai x 10^desimal.
 * Contoh: ("1.000,5", 6) -> 1_000_500_000n, ("0,5", 2) -> 50n, ("5", 0) -> 5n; ("1,000.5", 6, "en") -> 1_000_500_000n.
 */
export function bacaAngka(teks: string, desimal: number, bahasa: Bahasa = bahasaAktif()): HasilAngka {
  const k = kamus(bahasa);
  const t = teks.trim();
  if (t === "") return { ok: false, pesan: k.masukan.kosong };
  if (t.startsWith("-")) return { ok: false, pesan: k.masukan.minus };

  const cocok = BENTUK[bahasa].exec(t);
  if (!cocok) return { ok: false, pesan: pesanSalah(t, desimal, bahasa) };

  const utuh = cocok[1]!.split(k.angka.ribuan).join("");
  const pecahan = cocok[2] ?? "";
  if (pecahan.length > desimal) {
    return { ok: false, pesan: desimal === 0 ? k.masukan.bulatTanpaDesimal : k.masukan.maksDesimal(desimal) };
  }
  return { ok: true, nilai: BigInt(utuh + pecahan.padEnd(desimal, "0")) };
}

function pesanSalah(t: string, desimal: number, bahasa: Bahasa): string {
  const { angka: p, masukan: m } = kamus(bahasa);
  const ribuan = t.split(p.ribuan).length - 1;
  // satu pemisah ribuan tanpa pemisah desimal, misalnya "100.5" atau "1.00" (Inggris: "100,5"): hampir pasti
  // maksudnya desimal
  if (ribuan === 1 && !t.includes(p.desimal) && new RegExp(`^\\d+${lepas(p.ribuan)}\\d+$`).test(t)) {
    if (desimal === 0) return m.bulatTanpaPemisah;
    return m.pakaiDesimal(t.replace(p.ribuan, p.desimal));
  }
  return m.salah;
}

/** Pesan isian lama waktu yang salah, dalam bahasa Indonesia (dipakai bot dan tes lama). */
export const PESAN_DURASI = kamus("id").masukan.durasi;

/** Angka tanpa satuan: aplikasi bertanya, tidak menebak (temuan 8 uji C1: dulu dianggap jam, padahal tombolnya hari). */
export function pesanTanpaSatuan(angka: string, bahasa: Bahasa = bahasaAktif()): string {
  return kamus(bahasa).masukan.tanpaSatuan(angka);
}

export type HasilDurasi = { ok: true; detik: bigint } | { ok: false; pesan: string };

type Satuan = "menit" | "jam" | "hari";
const DETIK_PER: Record<Satuan, bigint> = { menit: 60n, jam: 3_600n, hari: 86_400n };

/** Satuan dari teks ("jam", "hours", "h") menurut bahasa, atau undefined. */
function satuanDari(teks: string, bahasa: Bahasa): Satuan | undefined {
  const t = teks.toLowerCase();
  const daftar = kamus(bahasa).masukan.satuan;
  return (Object.keys(daftar) as Satuan[]).find((s) => daftar[s].includes(t));
}

/** Angka dan satuan dari kolom "Lainnya": "1,5 jam" -> ["1,5", "jam"]. undefined kalau bentuknya bukan angka lalu kata. */
function pisahDurasi(teks: string): { angka: string; satuan?: string } | undefined {
  const cocok = /^\s*([^\sa-z]+?)\s*([a-z]+)?\.?\s*$/i.exec(teks);
  return cocok ? { angka: cocok[1]!, satuan: cocok[2] } : undefined;
}

/**
 * Lama fase dari kolom "Lainnya", selalu dengan satuan: "30 menit", "90mnt", "1 jam", "1,5 jam", "2 hari"
 * (Inggris: "30 minutes", "1.5 hours", "2 days"). Angka tanpa satuan ditolak dengan pertanyaan satuannya. Kesalahan
 * lain memakai satu pesan sederhana.
 */
export function bacaDurasi(teks: string, bahasa: Bahasa = bahasaAktif()): HasilDurasi {
  const pesan = kamus(bahasa).masukan.durasi;
  const bagian = pisahDurasi(teks);
  const satuan = bagian?.satuan === undefined ? undefined : satuanDari(bagian.satuan, bahasa);
  if (!bagian || (bagian.satuan !== undefined && !satuan)) return { ok: false, pesan };
  const h = bacaAngka(bagian.angka, 2, bahasa); // nilai x 100
  if (!h.ok || h.nilai === 0n) return { ok: false, pesan };
  if (!satuan) return { ok: false, pesan: pesanTanpaSatuan(bagian.angka, bahasa) };
  return { ok: true, detik: (h.nilai * DETIK_PER[satuan]) / 100n };
}

/**
 * Isian angka saat bahasa diganti: nilainya dibaca dengan aturan bahasa saat diketik, lalu ditulis ulang dengan aturan
 * bahasa baru, jadi "1.000" (seribu) menjadi "1,000", bukan dibaca ulang sebagai 1 koma 000. Semua angka di belakang
 * pemisah desimal dipertahankan. Isian kosong atau salah dibiarkan apa adanya.
 */
export function alihBahasaAngka(teks: string, desimal: number, dari: Bahasa, ke: Bahasa): string {
  if (dari === ke) return teks;
  const h = bacaAngka(teks, desimal, dari);
  if (!h.ok) return teks;
  const { ribuan, desimal: koma } = kamus(ke).angka;
  const s = h.nilai.toString().padStart(desimal + 1, "0");
  const utuh = s.slice(0, s.length - desimal).replace(/\B(?=(\d{3})+(?!\d))/g, ribuan);
  const pecahan = desimal ? s.slice(s.length - desimal).replace(/0+$/, "") : "";
  // jumlah angka di belakang pemisah desimal tetap seperti yang diketik ("100,50" -> "100.50")
  const ketik = teks.trim().split(kamus(dari).angka.desimal)[1] ?? "";
  const tulis = ketik.length > pecahan.length ? pecahan.padEnd(ketik.length, "0") : pecahan;
  return tulis ? `${utuh}${koma}${tulis}` : utuh;
}

/** Isian lama waktu "Lainnya" saat bahasa diganti: angka dan satuannya ditulis ulang ("1,5 jam" -> "1.5 hours").
 *  Isian yang tidak terbaca dibiarkan apa adanya. */
export function alihBahasaDurasi(teks: string, dari: Bahasa, ke: Bahasa): string {
  if (dari === ke || !bacaDurasi(teks, dari).ok) return teks;
  const bagian = pisahDurasi(teks)!;
  const satuan = satuanDari(bagian.satuan!, dari)!;
  const angka = alihBahasaAngka(bagian.angka, 2, dari, ke);
  return `${angka} ${kamus(ke).masukan.tulisSatuan[satuan](angka)}`;
}

/** Isian yang disimpan bersama bahasa saat diketik. Ditampilkan lewat isianDalam, supaya pergantian bahasa tidak
 *  pernah mengubah nilai yang sudah diisi. */
export interface IsianBerbahasa {
  teks: string;
  bahasa: Bahasa;
}

/** Teks isian untuk bahasa yang sedang tampil. `desimal` undefined = isian lama waktu (angka dan satuan). */
export function isianDalam(isian: IsianBerbahasa, bahasa: Bahasa, desimal?: number): string {
  return desimal === undefined ? alihBahasaDurasi(isian.teks, isian.bahasa, bahasa) : alihBahasaAngka(isian.teks, desimal, isian.bahasa, bahasa);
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
export function ketikDurasi(s: PilihanDurasi, teks: string, bahasa: Bahasa = bahasaAktif()): PilihanDurasi {
  if (teks.trim() === "") return { chip: s.chip, lain: teks, nilai: s.chip };
  const h = bacaDurasi(teks, bahasa);
  if (!h.ok) return { ...s, lain: teks, galat: h.pesan };
  return { chip: s.chip, lain: teks, nilai: h.detik };
}

/** Chip tersorot hanya kalau kolom "Lainnya" kosong, dan itu chip yang nilainya sedang dikirim. */
export function chipTersorot(s: PilihanDurasi, chip: bigint): boolean {
  return s.lain.trim() === "" && s.chip === chip && s.nilai === chip;
}

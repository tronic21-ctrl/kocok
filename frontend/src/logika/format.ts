// Format angka dan waktu untuk tampilan. Waktu selalu dari blok (bukan jam HP) dan ditampilkan dalam WIT.
// Pemisah ribuan dan desimal, nama hari dan bulan, dan satuan waktu mengikuti bahasa aktif (src/bahasa/).
import { formatUnits, getAddress, isAddress } from "viem";
import { bahasaAktif, kamus, type Bahasa } from "../bahasa/index.ts";
import { bacaAngka } from "./masukan.ts";

export const DESIMAL = 6; // QUSDC dan MockQUSDC

let simbol = "QUSDC";

/** Nama token yang ditampilkan. Di testnet dan anvil selalu "MockQUSDC" (diatur saat aplikasi mulai). */
export function aturSimbolToken(nama: string): void {
  simbol = nama;
}

export function simbolToken(): string {
  return simbol;
}

/** Angka sesuai bahasa, tanpa nol berlebih di belakang pemisah desimal. Indonesia: "1.000" dan "100,5";
 *  Inggris: "1,000" dan "100.5". `desimal` = jumlah desimal satuan terkecil, `maksPecahan` = angka di belakang
 *  pemisah desimal yang ditampilkan (dipotong, tidak dibulatkan). Nilainya bigint, tidak pernah lewat float. */
export function angka(nilai: bigint, desimal = 0, maksPecahan = 2, bahasa: Bahasa = bahasaAktif()): string {
  const pemisah = kamus(bahasa).angka;
  const negatif = nilai < 0n;
  const mutlak = negatif ? -nilai : nilai;
  const [utuh, pecahan = ""] = formatUnits(mutlak, desimal).split(".");
  const ribuan = utuh!.replace(/\B(?=(\d{3})+(?!\d))/g, pemisah.ribuan);
  const sisa = pecahan.slice(0, maksPecahan).replace(/0+$/, "");
  return `${negatif ? "-" : ""}${ribuan}${sisa ? pemisah.desimal + sisa : ""}`;
}

export function qusdc(jumlah: bigint): string {
  return `${angka(jumlah, DESIMAL, 2)} ${simbol}`;
}

/** Seperti qusdc, tapi tanpa memotong desimal. Dipakai di ringkasan sebelum transaksi, supaya angka yang dicek
 *  ketua persis sama dengan yang dikirim ke kontrak. */
export function qusdcLengkap(jumlah: bigint): string {
  return `${angka(jumlah, DESIMAL, DESIMAL)} ${simbol}`;
}

/** Saldo QIE (18 desimal) untuk biaya, misalnya "0,2 QIE". */
export function qie(wei: bigint): string {
  return `${angka(wei, 18, 4)} QIE`;
}

/** Basis poin ke persen, misalnya 6400 menjadi "64%" dan 50 menjadi "0,5%". */
export function persen(bps: number): string {
  return `${angka(BigInt(Math.round(bps)), 2, 2)}%`;
}

/** "100", "1.000", atau "100,5" (Inggris: "1,000", "100.5") dari isian pengguna ke satuan terkecil token.
 *  undefined kalau formatnya salah. Aturannya di masukan.ts, parser yang sama dengan bot Telegram. */
export function bacaJumlah(teks: string, bahasa: Bahasa = bahasaAktif()): bigint | undefined {
  const h = bacaAngka(teks, DESIMAL, bahasa);
  return h.ok ? h.nilai : undefined;
}

export function wit(detikUnix: bigint | number): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jayapura",
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(Number(detikUnix) * 1000)) + " WIT"
  );
}

function bagianWaktu(detikUnix: bigint | number) {
  const w = kamus().waktu;
  const f = new Intl.DateTimeFormat(w.lokal, {
    timeZone: "Asia/Jayapura",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(Number(detikUnix) * 1000));
  const ambil = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return { hari: ambil("weekday"), tanggal: ambil("day"), bulan: ambil("month"), jam: `${ambil("hour")}${w.pemisahJam}${ambil("minute")}` };
}

/** "Sabtu 14.00 WIT", Inggris "Saturday 14:00 WIT" */
export function witPendek(detikUnix: bigint | number): string {
  const w = bagianWaktu(detikUnix);
  return kamus().waktu.pendek(w.hari, w.jam);
}

/** "Sabtu 14 November, pukul 14.00 WIT", Inggris "Saturday 14 November, at 14:00 WIT" */
export function witPanjang(detikUnix: bigint | number): string {
  const w = bagianWaktu(detikUnix);
  return kamus().waktu.panjang(w.hari, w.tanggal, w.bulan, w.jam);
}

/** "3 hari", "1 hari 4 jam", "45 menit"; Inggris "3 days", "1 day 4 hours", "45 minutes". */
export function durasi(detik: bigint | number): string {
  let d = Math.max(0, Math.floor(Number(detik)));
  const hari = Math.floor(d / 86_400);
  d -= hari * 86_400;
  const jam = Math.floor(d / 3_600);
  d -= jam * 3_600;
  const menit = Math.floor(d / 60);
  const w = kamus().waktu;
  const bagian = [];
  if (hari) bagian.push(w.hari(hari));
  if (jam) bagian.push(w.jam(jam));
  if (!hari && menit) bagian.push(w.menit(menit));
  return bagian.length ? bagian.join(" ") : w.kurangSemenit;
}

export function sisaWaktu(batas: bigint, sekarang: bigint): string {
  const w = kamus().waktu;
  return batas > sekarang ? w.lagi(durasi(batas - sekarang)) : w.sudahLewat;
}

/** Alamat singkat, selalu format checksum (temuan 7 uji testnet grup 3: buku besar menyimpan alamat huruf kecil). */
export function singkatAlamat(alamat: string): string {
  const a = isAddress(alamat, { strict: false }) ? getAddress(alamat) : alamat;
  return `${a.slice(0, 6)}...${a.slice(-4)}`;
}

/** Membuang titik (atau tanda baca) di akhir judul langkah, supaya "judul. Keadaan." tidak menjadi "lain.. Menunggu". */
export function tanpaTitikAkhir(teks: string): string {
  return teks.replace(/[.!?]+$/, "");
}

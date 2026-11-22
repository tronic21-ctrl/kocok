// Format angka untuk pesan Telegram, sama dengan frontend (frontend/src/logika/format.ts): titik ribuan,
// koma desimal, tanpa nol berlebih. Simbol token diatur sekali saat layanan mulai, dari NetworkConfig,
// supaya di testnet dan anvil selalu tertulis "MockQUSDC".
import { formatUnits } from "viem";

const DESIMAL_TOKEN = 6; // QUSDC dan MockQUSDC

let simbol = "QUSDC";

export function aturSimbolToken(nama: string): void {
  simbol = nama;
}

export function simbolToken(): string {
  return simbol;
}

/** 1234567 -> "1.234.567", 1500000 dengan 6 desimal -> "1,5". Pecahan dipotong, bukan dibulatkan. */
export function angka(nilai: bigint, desimal = 0, maksPecahan = 2): string {
  const negatif = nilai < 0n;
  const mutlak = negatif ? -nilai : nilai;
  const [utuh, pecahan = ""] = formatUnits(mutlak, desimal).split(".");
  const ribuan = utuh!.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sisa = pecahan.slice(0, maksPecahan).replace(/0+$/, "");
  return `${negatif ? "-" : ""}${ribuan}${sisa ? "," + sisa : ""}`;
}

export function qusdc(jumlah: string | bigint): string {
  return `${angka(BigInt(jumlah), DESIMAL_TOKEN, 2)} ${simbol}`;
}

/** Basis poin ke persen: 6400 -> "64%", 50 -> "0,5%". */
export function persen(bps: number): string {
  return `${angka(BigInt(Math.round(bps)), 2, 2)}%`;
}

/** Tanggal dan jam di satu zona, misalnya { tanggal: "18 Nov", jam: "15.43" }. */
function bagianJam(unixSeconds: number, zona: string): { tanggal: string; jam: string } {
  const bagian = new Intl.DateTimeFormat("id-ID", {
    timeZone: zona,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(unixSeconds * 1000));
  const ambil = (t: string) => bagian.find((p) => p.type === t)?.value ?? "";
  return { tanggal: `${ambil("day")} ${ambil("month")}`, jam: `${ambil("hour")}.${ambil("minute")}` };
}

/**
 * Jam di pesan bot dalam dua zona: WIT (Maluku, pengguna sasaran di Kei dan Kota Tual) dan WIB, misalnya
 * "18 Nov, 12.50 WIT (10.50 WIB)". Kalau tanggal WIB berbeda (lewat tengah malam WIT), tanggalnya ikut disebut:
 * "19 Nov, 01.30 WIT (18 Nov, 23.30 WIB)". Bot tidak tahu zona penerima, jadi dipakai dua zona yang paling banyak
 * dipakai. Zona ditulis eksplisit, jadi hasilnya tidak bergantung pada zona mesin.
 */
export function jamDuaZona(unixSeconds: number): string {
  const timur = bagianJam(unixSeconds, "Asia/Jayapura");
  const barat = bagianJam(unixSeconds, "Asia/Jakarta");
  const wib = barat.tanggal === timur.tanggal ? `${barat.jam} WIB` : `${barat.tanggal}, ${barat.jam} WIB`;
  return `${timur.tanggal}, ${timur.jam} WIT (${wib})`;
}

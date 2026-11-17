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

/** Jam WIT (Maluku), karena pengguna sasaran ada di Kei dan Kota Tual. */
export function wit(unixSeconds: number): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jayapura",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(unixSeconds * 1000)) + " WIT"
  );
}

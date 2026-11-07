// Pengaturan jaringan untuk semua proses agent.
//
// Di WSL ini IPv6 tidak punya rute, dan koneksi IPv4 ke api.telegram.org butuh 0,25 sampai 1,3 detik.
// fetch bawaan Node mencoba IPv4 dan IPv6 bergantian dengan batas 250 ms per percobaan, jadi sering gagal
// ("fetch failed", cause ETIMEDOUT ... ENETUNREACH ...). Solusinya: pakai IPv4 lebih dulu dan matikan
// pemilihan otomatis. Tinjau ulang saat hosting di Lapisan 4 kalau server punya IPv6.
import { setDefaultResultOrder } from "node:dns";
import { setDefaultAutoSelectFamily } from "node:net";

export function aturJaringan(): void {
  setDefaultResultOrder("ipv4first");
  setDefaultAutoSelectFamily(false);
}

/** Pesan error lengkap dengan penyebabnya, termasuk alamat setiap percobaan koneksi. */
export function errorText(err: unknown): string {
  if (!(err instanceof Error)) return String(err).slice(0, 300);
  const parts = [err.message.split("\n")[0]];
  const cause = err.cause as (Error & { code?: string; errors?: (Error & { code?: string; address?: string; port?: number })[] }) | undefined;
  if (cause) {
    parts.push(`cause: ${[cause.code, cause.message].filter(Boolean).join(" ")}`);
    if (Array.isArray(cause.errors)) {
      parts.push(cause.errors.map((e) => `${e.code ?? e.message} ${e.address ?? ""}:${e.port ?? ""}`).join(", "));
    }
  }
  return parts.join(" | ").slice(0, 400);
}

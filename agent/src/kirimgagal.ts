// Satu bentuk catatan untuk setiap kiriman Telegram yang gagal: pengingat, balasan bot, dan alarm admin. Semuanya
// tertulis "kiriman gagal" dengan jenis pesan, grup, putaran (kalau ada), dan alasan, jadi bisa dicari di log dengan
// satu kata. Dulu hanya getUpdates yang gagal tercatat jelas (uji testnet grup 4). Chat ID tidak ditulis ke log.
import { errorText } from "./jaringan.ts";
import type { Logger } from "./log.ts";

export interface KirimanGagal {
  /** Jenis pesan: setor, buka, menang, potong, ..., "balasan bot", "alarm", atau "pulih". */
  jenis: string;
  grup?: number;
  putaran?: number;
  kanal?: string;
}

export function catatKirimanGagal(log: Logger, kiriman: KirimanGagal, err: unknown, tambahan?: Record<string, unknown>): void {
  log.warn("kiriman gagal", { ...kiriman, alasan: errorText(err), ...tambahan });
}

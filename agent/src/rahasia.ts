// Membaca file rahasia untuk proses yang jalan tanpa terminal (service). Lebih ketat dari readSecretFile di telegram.ts:
// file yang bisa dibaca pengguna lain atau milik pengguna lain ditolak, bukan hanya diperingatkan.
import { readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { registerSecret } from "./log.ts";

/** Folder rahasia di luar repo: ~/.config/kocok (izin 700). */
export const SECRET_DIR = join(homedir(), ".config", "kocok");

export function readStrictSecret(path: string): string {
  let st;
  try {
    st = statSync(path);
  } catch {
    throw new Error(`file rahasia tidak ditemukan: ${path}`);
  }
  if (!st.isFile()) throw new Error(`file rahasia harus file biasa: ${path}`);
  const uid = process.getuid?.();
  if (uid !== undefined && st.uid !== uid) throw new Error(`file rahasia bukan milik pengguna ini: ${path}`);
  if ((st.mode & 0o077) !== 0) {
    throw new Error(`file rahasia bisa dibaca pengguna lain (izin ${(st.mode & 0o777).toString(8)}), jalankan chmod 600 ${path}`);
  }
  // hanya satu baris baru di akhir yang dibuang (editor biasanya menambahkannya); spasi di dalam password dipertahankan
  const value = readFileSync(path, "utf8").replace(/\r?\n$/, "");
  if (value.length === 0) throw new Error(`file rahasia kosong: ${path}`);
  registerSecret(value);
  return value;
}

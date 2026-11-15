// Detak jantung keeper: keeper menulis file kecil setiap putaran, layanan membacanya untuk alarm "keeper mati".
// Isinya hanya waktu, pid, dan status RPC, tidak ada rahasia. Keeper tetap tidak meng-import Telegram.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { redact } from "./log.ts";

export interface Heartbeat {
  pid: number;
  network: string;
  keeper: string;
  /** Waktu putaran terakhir selesai, ms jam lokal. */
  at: number;
  /** Waktu putaran terakhir yang berhasil membaca chain. */
  lastOkAt: number | undefined;
  /** Putaran gagal berturut-turut (biasanya RPC). */
  failStreak: number;
  lastError: string | undefined;
}

/** ~/.local/state/kocok/keeper-<jaringan>.json, atau di bawah $XDG_STATE_HOME kalau diisi. */
export function heartbeatPath(network: string, env: Record<string, string | undefined> = process.env): string {
  const base = env.XDG_STATE_HOME || join(homedir(), ".local", "state");
  return join(base, "kocok", `keeper-${network}.json`);
}

/** Ditulis ke file sementara lalu di-rename, supaya pembaca tidak pernah melihat file setengah jadi. */
export function writeHeartbeat(path: string, hb: Heartbeat): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, redact(JSON.stringify(hb)), { mode: 0o600 });
  renameSync(tmp, path);
}

export function readHeartbeat(path: string): Heartbeat | undefined {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as Heartbeat;
  } catch {
    return undefined;
  }
}

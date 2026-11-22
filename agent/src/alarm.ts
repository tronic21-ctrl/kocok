// Alarm ke chat admin Telegram (bukan ke anggota). Dijalankan layanan, karena keeper sengaja tidak memegang token
// Telegram, dan keeper yang mati tidak bisa melapor sendiri.
//
// Kondisi: keeper mati (detak jantung basi), RPC keeper gagal terus, draw terlambat lebih dari 2 menit, saldo QIE
// keeper di bawah ambang, dan RPC layanan gagal terus.
// Tidak dobel: alarm yang sudah terkirim dicatat di tabel meta SQLite, jadi restart layanan tidak mengirim ulang.
// Saat kondisinya hilang, dikirim satu pesan "Pulih". Pesan ditandai terkirim hanya sesudah Telegram menjawab
// berhasil; yang gagal dicoba lagi di siklus berikutnya.
import { formatEther } from "viem";
import type { Heartbeat } from "./detak.ts";
import { getMeta, setMeta, type Db } from "./indexer/db.ts";
import { jamDuaZona } from "./format.ts";
import { catatKirimanGagal, type KirimanGagal } from "./kirimgagal.ts";
import type { Logger } from "./log.ts";

/** Keeper dianggap mati kalau tidak menulis detak jantung selama ini (keeper menulis setiap sekitar 4 detik). */
export const KEEPER_SILENT_MS = 3 * 60_000;
/** RPC dianggap gagal terus kalau tidak ada bacaan berhasil selama ini. */
export const RPC_DOWN_MS = 5 * 60_000;

const META_KEY = "alarmAktif";

export interface AlarmCondition {
  key: string;
  text: string;
}

export interface AlarmInput {
  network: string;
  nowMs: number;
  /** Waktu layanan mulai, acuan kalau keeper belum pernah menulis detak jantung. */
  startedAtMs: number;
  /** undefined = keeper tidak dipantau (layanan dijalankan tanpa --keeper). */
  keeper: { address: string; heartbeat: Heartbeat | undefined } | undefined;
  /** Grup terlambat dari indexer, atau undefined kalau chain tidak terbaca di siklus ini. */
  overdue: { groupId: number; round: number; lewatDetik: number }[] | undefined;
  /** Saldo QIE keeper (wei), atau undefined kalau belum/tidak terbaca. */
  keeperBalanceWei: bigint | undefined;
  minBalanceWei: bigint;
  /** Sejak kapan bacaan chain layanan gagal terus (ms), undefined = sedang baik. */
  rpcFailingSinceMs: number | undefined;
}

export interface AlarmEvaluation {
  active: AlarmCondition[];
  /** Awalan kunci yang tidak bisa dinilai di siklus ini; keadaannya dibiarkan, tidak dianggap pulih. */
  unknown: string[];
}

const menit = (ms: number) => Math.max(1, Math.round(ms / 60_000));

export function evaluateAlarms(input: AlarmInput): AlarmEvaluation {
  const active: AlarmCondition[] = [];
  const unknown: string[] = [];

  if (input.keeper) {
    const hb = input.keeper.heartbeat;
    const lastBeat = hb?.at ?? input.startedAtMs;
    if (input.nowMs - lastBeat > KEEPER_SILENT_MS) {
      active.push({
        key: "keeper-mati",
        text: hb
          ? `Keeper mati atau macet: detak jantung terakhir ${menit(input.nowMs - hb.at)} menit lalu (pid ${hb.pid}). Cek: systemctl --user status kocok-keeper@${input.network}`
          : `Keeper belum pernah berjalan sejak layanan mulai ${menit(input.nowMs - input.startedAtMs)} menit lalu. Cek: systemctl --user status kocok-keeper@${input.network}`,
      });
    } else if (hb && hb.failStreak > 0 && input.nowMs - (hb.lastOkAt ?? input.startedAtMs) > RPC_DOWN_MS) {
      active.push({
        key: "rpc-keeper",
        text: `RPC keeper gagal terus selama ${menit(input.nowMs - (hb.lastOkAt ?? input.startedAtMs))} menit (${hb.failStreak} putaran). Galat terakhir: ${hb.lastError ?? "-"}`,
      });
    }

    if (input.keeperBalanceWei === undefined) unknown.push("saldo-qie");
    else if (input.keeperBalanceWei < input.minBalanceWei) {
      active.push({
        key: "saldo-qie",
        text: `Saldo QIE keeper tinggal ${formatEther(input.keeperBalanceWei)} QIE, di bawah ambang ${formatEther(input.minBalanceWei)} QIE. Isi ulang ke ${input.keeper.address}`,
      });
    }
  }

  if (input.overdue === undefined) unknown.push("draw-terlambat");
  else {
    for (const g of input.overdue) {
      active.push({
        key: `draw-terlambat:${g.groupId}:${g.round}`,
        text: `Draw grup ${g.groupId} putaran ${g.round} terlambat ${menit(g.lewatDetik * 1000)} menit dari batas buka amplop. Anggota bisa menekan Kocok sekarang di aplikasi`,
      });
    }
  }

  if (input.rpcFailingSinceMs !== undefined && input.nowMs - input.rpcFailingSinceMs > RPC_DOWN_MS) {
    active.push({ key: "rpc-layanan", text: `RPC layanan gagal terus selama ${menit(input.nowMs - input.rpcFailingSinceMs)} menit. Indexer dan pengingat berhenti` });
  }
  return { active, unknown };
}

type Stored = Record<string, { since: number; text: string }>;

function load(db: Db): Stored {
  try {
    return JSON.parse(getMeta(db, META_KEY) ?? "{}") as Stored;
  } catch {
    return {};
  }
}

/** Mengirim alarm baru dan pesan pulih, masing-masing sekali. Mengembalikan jumlah pesan yang terkirim. */
export async function processAlarms(
  db: Db,
  evaluation: AlarmEvaluation,
  network: string,
  send: (text: string) => Promise<void>,
  nowMs: number,
  log: Logger,
): Promise<number> {
  const stored = load(db);
  const save = () => setMeta(db, META_KEY, JSON.stringify(stored));
  const activeKeys = new Set(evaluation.active.map((a) => a.key));
  let sent = 0;

  for (const a of evaluation.active) {
    if (stored[a.key]) continue;
    try {
      await send(`ALARM Kocok ${network} - ${a.text}`);
    } catch (err) {
      catatKirimanGagal(log, kirimanAlarm("alarm", a.key), err, { key: a.key, catatan: "dicoba lagi nanti" });
      continue;
    }
    stored[a.key] = { since: nowMs, text: a.text };
    save(); // langsung disimpan: kalau proses mati sesudah ini, alarm yang sama tidak dikirim lagi
    sent++;
    log.warn("alarm admin terkirim", { key: a.key });
  }

  for (const key of Object.keys(stored)) {
    if (activeKeys.has(key)) continue;
    if (evaluation.unknown.some((u) => key === u || key.startsWith(`${u}:`))) continue;
    try {
      await send(`Pulih Kocok ${network} - ${describeRecovery(key)} (alarm sejak ${jamDuaZona(Math.floor(stored[key]!.since / 1000))})`);
    } catch (err) {
      catatKirimanGagal(log, kirimanAlarm("pulih", key), err, { key, catatan: "dicoba lagi nanti" });
      continue;
    }
    delete stored[key];
    save();
    sent++;
    log.info("alarm admin pulih", { key });
  }
  return sent;
}

/** Jenis, grup, dan putaran alarm untuk catatan kiriman gagal. Grup dan putaran hanya ada di alarm draw terlambat. */
function kirimanAlarm(jenis: "alarm" | "pulih", key: string): KirimanGagal {
  const m = /^draw-terlambat:(\d+):(\d+)$/.exec(key);
  return m ? { jenis, grup: Number(m[1]), putaran: Number(m[2]), kanal: "admin" } : { jenis, kanal: "admin" };
}

/** Jumlah pesan alarm dan pulih yang seharusnya sudah terkirim tapi belum, untuk /health. */
export function alarmTertahan(db: Db, evaluation: AlarmEvaluation): number {
  const stored = load(db);
  const active = new Set(evaluation.active.map((a) => a.key));
  const baru = evaluation.active.filter((a) => !stored[a.key]).length;
  const pulih = Object.keys(stored).filter(
    (key) => !active.has(key) && !evaluation.unknown.some((u) => key === u || key.startsWith(`${u}:`)),
  ).length;
  return baru + pulih;
}

function describeRecovery(key: string): string {
  if (key === "keeper-mati") return "keeper berjalan lagi";
  if (key === "rpc-keeper") return "RPC keeper menjawab lagi";
  if (key === "saldo-qie") return "saldo QIE keeper sudah di atas ambang";
  if (key === "rpc-layanan") return "RPC layanan menjawab lagi";
  const m = /^draw-terlambat:(\d+):(\d+)$/.exec(key);
  if (m) return `grup ${m[1]} putaran ${m[2]} sudah dikocok`;
  return key;
}

/** Chat ID admin dari file (angka, boleh negatif untuk grup). undefined kalau file tidak ada. */
export function parseAdminChatId(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  const value = text.trim();
  if (!/^-?\d{1,20}$/.test(value)) throw new Error("admin_chat_id harus berisi angka chat ID Telegram saja");
  return value;
}

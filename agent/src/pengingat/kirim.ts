// Mengirim pengingat yang jatuh tempo, sekali per (grup, putaran, anggota, jenis, slot).
// Pengiriman bersifat paling sedikit sekali (at-least-once): pesan baru ditandai terkirim sesudah Telegram menjawab
// berhasil. Kiriman yang gagal dicoba lagi di siklus berikutnya. Kalau Telegram sudah menerima pesan tapi jawabannya
// tidak sampai (timeout), pesan itu dikirim lagi: lebih baik dobel daripada hilang (temuan 11 uji testnet grup 3).
import { getMeta, setMeta, type Db } from "../indexer/db.ts";
import { listEvents, listGroups, listMembers } from "../indexer/queries.ts";
import { catatKirimanGagal } from "../kirimgagal.ts";
import type { Logger } from "../log.ts";
import { bukuGrup } from "../pelunasan.ts";
import { pesanGrup, type Reminder } from "./jadwal.ts";

export interface Channel {
  name: string;
  /** Ke mana pesan untuk alamat ini dikirim. undefined = alamat belum ditautkan, lewati. */
  target: (address: string) => string | undefined;
  send: (target: string, text: string) => Promise<void>;
}

export interface HasilKirim {
  terkirim: number;
  /** Kiriman yang dicoba tapi gagal di siklus ini. */
  gagal: number;
  /** Pesan jatuh tempo yang belum sampai: yang gagal ditambah yang ditahan di belakangnya. Dicoba lagi siklus berikutnya. */
  tertahan: number;
}

/** Mengirim pengingat yang jatuh tempo. Mengembalikan jumlah yang terkirim. */
export async function sendDueReminders(db: Db, channel: Channel, now: number, log: Logger, appUrl?: string): Promise<number> {
  return (await kirimPengingat(db, channel, now, log, appUrl)).terkirim;
}

/** Sama dengan sendDueReminders, ditambah jumlah pesan yang gagal dan tertahan untuk /health. */
export async function kirimPengingat(db: Db, channel: Channel, now: number, log: Logger, appUrl?: string): Promise<HasilKirim> {
  const already = db.prepare(
    "SELECT 1 FROM reminders_sent WHERE group_id = ? AND round = ? AND lower(address) = lower(?) AND kind = ? AND slot = ?",
  );
  const mark = db.prepare(
    "INSERT OR IGNORE INTO reminders_sent (group_id, round, address, kind, slot, sent_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  // batas blok pesan: diisi sekali saat layanan pertama kali mengirim (blok terakhir yang sudah dibaca). Potongan dan
  // ucapan selamat dari kocok sejak blok ini tidak boleh hilang walau layanan mati melewati satu kocok atau lebih;
  // kocok sebelum layanan dipasang tidak dikirim ulang. Pengingat setor dan buka tetap hanya yang masih berlaku.
  let sejak = getMeta(db, "pesanSejakBlok");
  if (sejak === undefined) {
    sejak = String(Number(getMeta(db, "lastIndexedBlock") ?? "0") + 1);
    setMeta(db, "pesanSejakBlok", sejak);
  }
  let sent = 0;
  let gagal = 0;
  let ditahan = 0;
  // chat yang kirimannya gagal di siklus ini: pesan berikutnya ke chat itu ditahan sampai siklus berikutnya, supaya
  // urutannya tidak terbalik (misalnya pengingat setor sampai sebelum potongan). Chat lain tetap dikirim.
  const tertahan = new Set<string>();
  for (const g of listGroups(db)) {
    const members = listMembers(db, g.id);
    // urutan kirim dari pesanGrup: potongan, ucapan selamat, antre, denda, lalu pengingat setor dan buka. Dikirim
    // satu per satu (menunggu setiap kiriman selesai), jadi urutan di Telegram sama dengan urutan ini.
    const buku = bukuGrup(db, g, members); // hanya grup selesai: rincian pelunasan (D3)
    const sudah = (r: Reminder) => !!already.get(r.groupId, r.round, r.address, r.kind, r.slot);
    const notices = pesanGrup(g, members, listEvents(db, g.id), now, appUrl, buku, Number(sejak), sudah);
    for (const r of notices) {
      if (already.get(r.groupId, r.round, r.address, r.kind, r.slot)) continue;
      const target = channel.target(r.address);
      if (!target) continue;
      const kiriman = { jenis: r.kind, grup: r.groupId, putaran: r.round, kanal: channel.name };
      if (tertahan.has(target)) {
        ditahan++;
        log.warn("kiriman ditahan sampai siklus berikutnya, karena pesan sebelumnya ke chat ini gagal", { ...kiriman, address: r.address });
        continue;
      }
      try {
        await channel.send(target, r.text);
      } catch (err) {
        tertahan.add(target);
        gagal++;
        catatKirimanGagal(log, kiriman, err, { address: r.address, slot: r.slot });
        continue;
      }
      mark.run(r.groupId, r.round, r.address, r.kind, r.slot, now);
      for (const t of r.tandaiJuga ?? []) mark.run(r.groupId, t.round, r.address, t.kind, t.slot, now);
      sent++;
      log.info("pengingat terkirim", { kanal: channel.name, groupId: r.groupId, round: r.round, address: r.address, kind: r.kind, slot: r.slot });
    }
  }
  return { terkirim: sent, gagal, tertahan: gagal + ditahan };
}

/** Kanal konsol untuk anvil dan tes: setiap alamat dianggap tertaut, pesan ditulis ke log. */
export function consoleChannel(log: Logger): Channel {
  return {
    name: "konsol",
    target: (address) => address,
    send: async (target, text) => log.info("PENGINGAT", { untuk: target, pesan: text }),
  };
}

/** Kanal Telegram: hanya alamat yang sudah ditautkan ke chat pribadi. */
export function telegramChannel(db: Db, sendMessage: (chatId: string, text: string) => Promise<void>): Channel {
  const lookup = db.prepare("SELECT chat_id FROM contacts WHERE lower(address) = lower(?)");
  return {
    name: "telegram",
    target: (address) => (lookup.get(address) as { chat_id: string } | undefined)?.chat_id,
    send: sendMessage,
  };
}

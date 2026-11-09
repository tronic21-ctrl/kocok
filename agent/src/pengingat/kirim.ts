// Mengirim pengingat yang jatuh tempo, sekali per (grup, putaran, anggota, jenis, slot).
import type { Db } from "../indexer/db.ts";
import { listEvents, listGroups, listMembers } from "../indexer/queries.ts";
import { errorText } from "../jaringan.ts";
import type { Logger } from "../log.ts";
import { bukuGrup } from "../pelunasan.ts";
import { dendaNotices, dueReminders, potonganNotices } from "./jadwal.ts";

export interface Channel {
  name: string;
  /** Ke mana pesan untuk alamat ini dikirim. undefined = alamat belum ditautkan, lewati. */
  target: (address: string) => string | undefined;
  send: (target: string, text: string) => Promise<void>;
}

export async function sendDueReminders(db: Db, channel: Channel, now: number, log: Logger, appUrl?: string): Promise<number> {
  const already = db.prepare(
    "SELECT 1 FROM reminders_sent WHERE group_id = ? AND round = ? AND lower(address) = lower(?) AND kind = ? AND slot = ?",
  );
  const mark = db.prepare(
    "INSERT OR IGNORE INTO reminders_sent (group_id, round, address, kind, slot, sent_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  let sent = 0;
  for (const g of listGroups(db)) {
    const members = listMembers(db, g.id);
    // pemberitahuan setoran yang diambil saat kocok ikut dikirim, sekali per anggota per putaran
    // pemberitahuan potongan lebih dulu, baru ucapan selamat dan pengingat setor putaran berikutnya
    const buku = bukuGrup(db, g, members); // hanya grup selesai: rincian pelunasan (D3)
    const notices = [
      ...potonganNotices(g, members, listEvents(db, g.id), appUrl),
      ...dueReminders(g, members, now, appUrl, buku),
      ...dendaNotices(g, members, buku, appUrl), // saat arisan selesai: pembayar dan penerima denda antrean (D1)
    ];
    for (const r of notices) {
      if (already.get(r.groupId, r.round, r.address, r.kind, r.slot)) continue;
      const target = channel.target(r.address);
      if (!target) continue;
      try {
        await channel.send(target, r.text);
      } catch (err) {
        log.warn("pengingat gagal dikirim", { kanal: channel.name, groupId: r.groupId, kind: r.kind, error: errorText(err) });
        continue;
      }
      mark.run(r.groupId, r.round, r.address, r.kind, r.slot, now);
      sent++;
      log.info("pengingat terkirim", { kanal: channel.name, groupId: r.groupId, round: r.round, address: r.address, kind: r.kind, slot: r.slot });
    }
  }
  return sent;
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

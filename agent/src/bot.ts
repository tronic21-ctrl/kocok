// Perintah bot Telegram. Hanya chat pribadi yang dilayani; pesan dari grup Telegram diabaikan.
// Bot ini tidak bisa mengirim transaksi: proses ini tidak punya kunci keeper.
import type { Db } from "./indexer/db.ts";
import { summariesFor } from "./ringkasan.ts";
import { finishLink, linkedAddresses, startLink, unlink } from "./tautan.ts";
import type { TelegramMessage } from "./telegram.ts";

export interface BotDeps {
  db: Db;
  now: () => number;
  reply: (chatId: string, text: string) => Promise<void>;
  /** Penjelas AI (langkah berikutnya). Tidak ada = fitur dimatikan. */
  explain?: (chatId: string, question: string) => Promise<string>;
  suggest?: (chatId: string, arg: string) => Promise<string>;
}

export const HELP = [
  "Kocok bot. Perintah:",
  "/tautkan <alamat> - tautkan alamat wallet ke chat ini untuk menerima pengingat",
  "/bukti <tanda tangan> - kirim tanda tangan pesan tautan",
  "/status - angka terbaru di semua grup yang kamu ikuti",
  "/tanya <pertanyaan> - minta penjelasan tentang grupmu",
  "/jaminan <ukuran grup> <setoran> - saran besar jaminan",
  "/lepas - hapus tautan alamat dari chat ini",
].join("\n");

export async function handleMessage(msg: TelegramMessage, deps: BotDeps): Promise<void> {
  if (msg.chat.type !== "private") return;
  const text = msg.text?.trim();
  if (!text) return;
  const chatId = String(msg.chat.id);
  const [rawCmd = "", ...rest] = text.split(/\s+/);
  const cmd = rawCmd.split("@")[0]!.toLowerCase();
  const arg = rest.join(" ");
  const reply = (t: string) => deps.reply(chatId, t);

  switch (cmd) {
    case "/start":
    case "/bantuan":
      return reply(HELP);

    case "/tautkan": {
      const res = startLink(deps.db, chatId, arg, deps.now());
      if ("error" in res) return reply(res.error);
      return reply(
        "Tanda tangani pesan di bawah dengan wallet alamat itu (persis, termasuk baris baru), " +
          "lalu kirim: /bukti <tanda tangan>\n\n" +
          res.message,
      );
    }

    case "/bukti": {
      const res = await finishLink(deps.db, chatId, arg, deps.now());
      if ("error" in res) return reply(res.error);
      return reply(`Tertaut: ${res.address}. Pengingat setor dan buka amplop akan dikirim ke chat ini.`);
    }

    case "/lepas":
      return reply(unlink(deps.db, chatId) > 0 ? "Tautan dihapus." : "Tidak ada alamat yang tertaut ke chat ini.");

    case "/status": {
      const addresses = linkedAddresses(deps.db, chatId);
      if (addresses.length === 0) return reply("Belum ada alamat yang tertaut. Pakai /tautkan <alamat>.");
      const items = summariesFor(deps.db, addresses);
      return reply(items.length ? items.map((i) => i.text).join("\n\n") : "Alamatmu belum ikut grup mana pun.");
    }

    case "/tanya":
      if (!deps.explain) return reply("Fitur penjelasan belum aktif.");
      if (!arg) return reply("Tulis pertanyaannya, misalnya: /tanya kenapa tahananku 300?");
      return reply(await deps.explain(chatId, arg));

    case "/jaminan":
      if (!deps.suggest) return reply("Fitur saran jaminan belum aktif.");
      return reply(await deps.suggest(chatId, arg));

    default:
      return reply("Perintah tidak dikenal. Ketik /bantuan.");
  }
}

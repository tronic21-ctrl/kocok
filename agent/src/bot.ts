// Perintah bot Telegram. Hanya chat pribadi yang dilayani; pesan dari grup Telegram diabaikan.
// Bot ini tidak bisa mengirim transaksi: proses ini tidak punya kunci keeper.
import type { Db } from "./indexer/db.ts";
import { jamDuaZona } from "./pengingat/jadwal.ts";
import { summariesFor, teksStatus } from "./ringkasan.ts";
import type { Kunci } from "./kunci.ts";
import { finishLink, linkedAddresses, startLink, unlink } from "./tautan.ts";
import type { TelegramMessage } from "./telegram.ts";

export interface BotDeps {
  db: Db;
  now: () => number;
  reply: (chatId: string, text: string) => Promise<void>;
  /** Penjelas AI (langkah berikutnya). Tidak ada = fitur dimatikan. */
  explain?: (chatId: string, question: string) => Promise<string>;
  suggest?: (chatId: string, arg: string) => Promise<string>;
  /** Alamat aplikasi resmi, misalnya https://kocokarisan.vercel.app, untuk petunjuk /tautkan. */
  appUrl?: string;
  /** Kunci kirim bersama loop pengingat: penautan dan balasan "Tertaut" selesai sebelum pengingat pertama. */
  kunci?: Kunci;
}

/** Tautan t.me/<bot>?start=tautkan_<alamat> dari aplikasi membawa alamat, jadi pengguna tidak perlu mengetiknya. */
const START_TAUTKAN = /^tautkan_(0x[0-9a-fA-F]{40})$/;

function usage(appUrl: string | undefined): string {
  return [
    "Tulis alamat dompetmu setelah /tautkan, misalnya:",
    "/tautkan 0x1234567890abcdef1234567890abcdef12345678",
    "",
    appUrl
      ? `Lebih mudah: buka ${appUrl}/#/tautkan lalu tekan Buka bot. Alamatmu terisi sendiri.`
      : "Lebih mudah: buka aplikasi Kocok, menu Pengingat lewat Telegram, lalu tekan Buka bot. Alamatmu terisi sendiri.",
  ].join("\n");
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

  const tautkan = (alamat: string) => {
    if (!alamat) return reply(usage(deps.appUrl));
    const res = startLink(deps.db, chatId, alamat, deps.now());
    if ("error" in res) return reply(`${res.error}\n\n${usage(deps.appUrl)}`);
    // pengantar satu paragraf (tanpa baris kosong), lalu pesan yang ditandatangani persis apa adanya
    return reply(
      `Salin seluruh pesan di bawah, lalu tempel di aplikasi Kocok (menu Pengingat lewat Telegram). ` +
        `Pesan ini berlaku sampai ${jamDuaZona(res.expiresAt)}. ` +
        "Kalau menandatangani sendiri: tanda tangani persis, termasuk baris baru, lalu kirim /bukti <tanda tangan>.\n\n" +
        res.message,
    );
  };

  switch (cmd) {
    case "/start": {
      const m = START_TAUTKAN.exec(arg);
      return m ? tautkan(m[1]!) : reply(HELP);
    }
    case "/bantuan":
      return reply(HELP);

    // untuk pengelola: chat ID ini, diisi ke ~/.config/kocok/admin_chat_id supaya alarm keeper sampai ke sini
    case "/idchat":
      return reply(`ID chat ini: ${chatId}`);

    case "/tautkan":
      return tautkan(arg);

    case "/bukti": {
      // menyimpan tautan dan membalas "Tertaut" di dalam kunci kirim: pengingat pertama baru dikirim sesudahnya
      const tautkanBukti = async () => {
        const res = await finishLink(deps.db, chatId, arg, deps.now());
        if ("error" in res) return reply(res.error);
        return reply(`Tertaut: ${res.address}. Pengingat setor dan buka amplop akan dikirim ke chat ini.`);
      };
      return deps.kunci ? deps.kunci(tautkanBukti) : tautkanBukti();
    }

    case "/lepas":
      return reply(unlink(deps.db, chatId) > 0 ? "Tautan dihapus." : "Tidak ada alamat yang tertaut ke chat ini.");

    case "/status": {
      const addresses = linkedAddresses(deps.db, chatId);
      if (addresses.length === 0) return reply("Belum ada alamat yang tertaut. Pakai /tautkan <alamat>.");
      const items = summariesFor(deps.db, addresses);
      return reply(items.length ? teksStatus(items) : "Alamatmu belum ikut grup mana pun.");
    }

    case "/tanya":
      if (!deps.explain) return reply("Fitur penjelasan belum aktif.");
      if (!arg) return reply("Tulis pertanyaannya, misalnya: /tanya kenapa uang ditahan punyaku 300?");
      return reply(await deps.explain(chatId, arg));

    case "/jaminan":
      if (!deps.suggest) return reply("Fitur saran jaminan belum aktif.");
      return reply(await deps.suggest(chatId, arg));

    default:
      return reply("Perintah tidak dikenal. Ketik /bantuan.");
  }
}

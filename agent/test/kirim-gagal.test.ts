// Temuan 11 uji testnet grup 3: apa yang terjadi kalau api.telegram.org tidak terjangkau saat layanan hidup.
// (1) Kiriman yang gagal tidak ditandai terkirim dan dicoba lagi di siklus berikutnya.
// (2) Urutan: kalau satu pesan ke sebuah chat gagal, pesan berikutnya ke chat yang sama ditahan di siklus itu (dulu
//     dilewati, jadi pengingat setor bisa sampai sebelum potongan). Chat lain tetap jalan.
// (3) Balasan bot yang gagal dicoba ulang beberapa kali (lihat test/ulang.test.ts); /bukti tetap menyimpan tautan.
// Pengiriman bersifat paling sedikit sekali: timeout sesudah Telegram menerima pesan membuat pesan itu dikirim lagi.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { handleMessage, type BotDeps } from "../src/bot.ts";
import { openDb, toJson, type Db } from "../src/indexer/db.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { sendDueReminders, type Channel } from "../src/pengingat/kirim.ts";
import { linkedAddresses } from "../src/tautan.ts";
import type { TelegramMessage } from "../src/telegram.ts";
import { startAnvil, type Anvil } from "./helpers/anvil.ts";

const T0 = 1_800_000_000;
const log = createLogger("tes");
setLogSink(() => {});

/** Grup berjalan di awal fase setor putaran 2. 0xA dan 0xB belum setor; setoran 0xA putaran 1 diambil dari jaminan. */
function siapkanDb(): Db {
  const db = openDb(":memory:");
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (1, '0x0', 3, 2, 2, 100, 10000, 2, '100000000', '100000000', 3600, 1800, ?, ?, '0', 0, '0', 1)`,
  ).run(T0 + 3600, T0 + 5400);
  const tambah = db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
      revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (1, ?, ?, 0, 0, 0, 1, 0, 0, 0, ?, ?, '0', '0', '0', '0', 1)`,
  );
  tambah.run("0xA", 0, 1, "0");
  tambah.run("0xB", 1, 0, "100000000");
  db.prepare("INSERT INTO events (tx, log_index, block, name, group_id, args) VALUES (?, ?, ?, ?, ?, ?)").run(
    "0x1", 0, 5, "DueCovered", 1, toJson({ groupId: 1n, round: 1, member: "0xA", fromWithheld: 0n, fromCollateral: 100_000_000n }),
  );
  return db;
}

test("kiriman gagal karena jaringan tidak ditandai terkirim dan dicoba lagi di siklus berikutnya", async () => {
  const db = siapkanDb();
  const gagal: Channel = { name: "tes", target: (a) => a, send: async () => { throw new TypeError("fetch failed"); } };
  assert.equal(await sendDueReminders(db, gagal, T0 + 10, log), 0);
  assert.equal((db.prepare("SELECT count(*) AS n FROM reminders_sent").get() as { n: number }).n, 0);
  const terkirim: string[] = [];
  const pulih: Channel = { name: "tes", target: (a) => a, send: async (u, t) => void terkirim.push(`${u}: ${t.split("\n")[0]}`) };
  assert.equal(await sendDueReminders(db, pulih, T0 + 20, log), 3);
  assert.equal(await sendDueReminders(db, pulih, T0 + 30, log), 0, "sekali saja sesudah berhasil");
  assert.equal(terkirim.filter((t) => t.startsWith("0xA:")).length, 2);
});

test("potongan ke sebuah chat gagal: pengingat setor ke chat itu ditahan, chat lain tetap dikirim", async () => {
  const db = siapkanDb();
  const terkirim: string[] = [];
  let pertama = true;
  const kanal: Channel = {
    name: "tes",
    target: (a) => a,
    send: async (u, t) => {
      if (u === "0xA" && pertama) {
        pertama = false;
        throw new TypeError("fetch failed");
      }
      terkirim.push(`${u}: ${/belum setor di putaran 1/.test(t) ? "potong" : "setor"}`);
    },
  };
  await sendDueReminders(db, kanal, T0 + 10, log);
  assert.deepEqual(terkirim, ["0xB: setor"], "0xA ditahan sesudah potongan gagal, 0xB tetap dikirim");
  await sendDueReminders(db, kanal, T0 + 20, log);
  assert.deepEqual(terkirim, ["0xB: setor", "0xA: potong", "0xA: setor"], "siklus berikutnya: potongan dulu, baru setor");
});

let anvil: Anvil;
before(async () => {
  anvil = await startAnvil();
});
after(() => anvil?.stop());

test("balasan /bukti gagal: tautan tetap tersimpan dan pengingat berikutnya tetap sampai", async () => {
  const db = openDb(":memory:");
  const alamat = anvil.accounts[1]!;
  const balasan: string[] = [];
  let gagalkan = false;
  const deps: BotDeps = {
    db,
    now: () => T0,
    reply: async (_c, t) => {
      if (gagalkan) throw new TypeError("fetch failed");
      balasan.push(t);
    },
  };
  const pesan = (text: string) => handleMessage({ message_id: 1, chat: { id: 800, type: "private" }, text } as TelegramMessage, deps);
  await pesan(`/tautkan ${alamat}`);
  const tautan = balasan.pop()!.split("\n\n").slice(1).join("\n\n");
  gagalkan = true;
  await assert.rejects(pesan(`/bukti ${await anvil.wallet.signMessage({ account: alamat, message: tautan })}`));
  // risiko terbuka yang diterima: "Tertaut" tidak sampai kalau Telegram tetap tidak terjangkau, tapi tautannya berlaku
  assert.deepEqual(linkedAddresses(db, "800"), [alamat]);
  assert.deepEqual(balasan, []);
});

// Temuan 8 uji testnet grup 3: saat menautkan alamat, pengingat setor terkirim sebelum pesan "Tertaut: ...". Sebabnya:
// /bukti menyimpan tautan, lalu menunggu balasan Telegram; di sela itu loop pengingat sudah mengirim ke alamat yang baru
// tertaut. Sekarang penautan dan pengiriman pengingat memakai satu kunci kirim, jadi "Tertaut" selalu lebih dulu.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { handleMessage, type BotDeps } from "../src/bot.ts";
import { openDb } from "../src/indexer/db.ts";
import { buatKunci } from "../src/kunci.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { sendDueReminders, telegramChannel } from "../src/pengingat/kirim.ts";
import { linkedAddresses } from "../src/tautan.ts";
import type { TelegramMessage } from "../src/telegram.ts";
import { startAnvil, type Anvil } from "./helpers/anvil.ts";

let anvil: Anvil;
before(async () => {
  anvil = await startAnvil();
  setLogSink(() => {});
});
after(() => anvil?.stop());

const T0 = 1_800_000_000;

test("Tertaut terkirim sebelum pengingat setor untuk alamat yang baru tertaut", async () => {
  const db = openDb(":memory:");
  const alamat = anvil.accounts[1]!;
  // grup berjalan di awal fase setor, alamat ini belum setor: pengingat setor jatuh tempo
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (1, '0x0', 3, 1, 3, 100, 10000, 2, '100000000', '100000000', 3600, 1800, ?, ?, '0', 0, '0', 1)`,
  ).run(T0 + 3600, T0 + 5400);
  db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
      revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (1, ?, 0, 0, 0, 0, 0, 0, 0, 0, 0, '100000000', '0', '0', '0', '0', 1)`,
  ).run(alamat);

  const urutan: string[] = [];
  const kunci = buatKunci();
  // lama kiriman Telegram berbeda-beda: balasan bot kali ini lebih lambat daripada pengingat
  const kirimDengan = (jedaMs: number) => async (_chat: string, teks: string) => {
    await new Promise((r) => setTimeout(r, jedaMs));
    urutan.push(teks);
  };
  const kirim = kirimDengan(50);
  const deps: BotDeps = { db, now: () => T0, reply: kirimDengan(300), kunci };
  const pesan = (text: string) => handleMessage({ message_id: 1, chat: { id: 700, type: "private" }, text } as TelegramMessage, deps);

  await pesan(`/tautkan ${alamat}`);
  const tautan = urutan.pop()!.split("\n\n").slice(1).join("\n\n");
  const bukti = pesan(`/bukti ${await anvil.wallet.signMessage({ account: alamat, message: tautan })}`);
  // tunggu sampai tautan tersimpan, lalu loop pengingat berjalan sementara balasan Tertaut masih di jalan
  while (linkedAddresses(db, "700").length === 0) await new Promise((r) => setImmediate(r));
  const pengingat = kunci(() => sendDueReminders(db, telegramChannel(db, kirim), T0 + 10, createLogger("tes")));
  await Promise.all([bukti, pengingat]);

  assert.equal(urutan.length, 2);
  assert.match(urutan[0]!, /^Tertaut: /);
  assert.match(urutan[1]!, /putaran 1: setoran 100 QUSDC belum masuk/);
});

test("kunci menjalankan tugas satu per satu sesuai urutan masuk, dan tugas yang gagal tidak menghentikan antrean", async () => {
  const kunci = buatKunci();
  const log: string[] = [];
  const lambat = kunci(async () => {
    await new Promise((r) => setTimeout(r, 50));
    log.push("a");
  });
  const gagal = kunci(async () => {
    throw new Error("x");
  });
  const cepat = kunci(async () => void log.push("b"));
  await Promise.allSettled([lambat, gagal, cepat]);
  assert.deepEqual(log, ["a", "b"]);
  await assert.rejects(gagal);
});

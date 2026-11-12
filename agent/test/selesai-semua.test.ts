// Temuan 10 uji testnet grup 3: saat arisan selesai hanya pemenang terakhir yang mendapat "Arisan sudah selesai. Bisa
// ditarik ...". Ketua (bisa ditarik 230) dan Uji 3 (200) tidak mendapat apa-apa, karena ucapan selamat Ketua sudah
// terkirim saat grup berjalan. Sekarang setiap anggota yang masih punya saldo mendapat pesan selesai dari bisaDitarik,
// sekali saja walau layanan restart. Pemenang terakhir tetap satu pesan (ucapan selamat yang sudah memuat sisa uang).
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/indexer/db.ts";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { sendDueReminders, type Channel } from "../src/pengingat/kirim.ts";

const C = "100000000";
const g: GroupRow = {
  id: 3, creator: "0xK", size: 3, round: 3, unwonActive: 0, feeBps: 100, coverageBps: 10_000, status: 3,
  contribution: C, minCollateral: C, period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
};
const m = (address: string, o: Partial<MemberRow>): MemberRow => ({
  groupId: 3, address, position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 0,
  revealedRound: 0, deferredRound: 0, missCount: 0, collateral: C, withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});
// keadaan akhir grup 3: Ketua menang putaran 1 dan menarik hadiahnya, Uji 3 menang putaran 2, Uji 2 menang terakhir
const ketua = m("0xK", { position: 0, wonRound: 1, withheld: C, claimable: "30000000" });
const uji3 = m("0x3", { position: 2, wonRound: 2, collateral: C, withheld: C });
const uji2 = m("0x2", { position: 1, wonRound: 3, collateral: "0", claimable: "168000000", deferredRound: 2, missCount: 3 });
const kosong = m("0x9", { position: 3, wonRound: 2, collateral: "0" });

test("setiap anggota yang masih punya saldo mendapat pesan selesai dengan jumlah dari bisaDitarik", () => {
  const sudah = (r: { kind: string; address: string }) => r.kind === "menang" && r.address !== "0x2"; // ucapan lama sudah terkirim
  const pesan = dueReminders(g, [ketua, uji2, uji3, kosong], 0, undefined, undefined, undefined, undefined, sudah);
  const untuk = (a: string) => pesan.filter((r) => r.address === a && !sudah(r));
  assert.deepEqual(untuk("0xK").map((r) => [r.kind, r.text]), [["selesai", "Kocok grup #3: Arisan sudah selesai. Bisa ditarik sekarang 230 QUSDC: hadiah 30 QUSDC, uang ditahan 100 QUSDC, dan jaminan 100 QUSDC."]]);
  assert.deepEqual(untuk("0x3").map((r) => [r.kind, r.text]), [["selesai", "Kocok grup #3: Arisan sudah selesai. Bisa ditarik sekarang 200 QUSDC: uang ditahan 100 QUSDC dan jaminan 100 QUSDC."]]);
  assert.deepEqual(untuk("0x9"), [], "saldo 0: tidak ada pesan");
  // pemenang terakhir: satu pesan, ucapan selamat yang sudah memuat sisa uang
  const u2 = untuk("0x2");
  assert.deepEqual(u2.map((r) => r.kind), ["menang"]);
  assert.match(u2[0]!.text, /Arisan sudah selesai\. Bisa ditarik sekarang 168 QUSDC/);
});

test("lewat layanan: semua anggota bersaldo dapat pesan, tidak dobel di pengiriman berikutnya atau sesudah restart", async () => {
  setLogSink(() => {});
  const db = openDb(":memory:");
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (3, '0xK', 3, 3, 0, 100, 10000, 3, ?, ?, 3600, 1800, 0, 0, '0', 1, '0', 1)`,
  ).run(C, C);
  const tambah = db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round, revealed_round,
      deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (3, ?, ?, 1, 0, ?, 3, 0, 0, ?, 0, ?, ?, ?, '0', '0', 1)`,
  );
  for (const x of [ketua, uji2, uji3]) tambah.run(x.address, x.position, x.wonRound, x.deferredRound, x.collateral, x.withheld, x.claimable);
  // ucapan selamat Ketua sudah terkirim saat grup masih berjalan (putaran 2)
  db.prepare("INSERT INTO reminders_sent (group_id, round, address, kind, slot, sent_at) VALUES (3, 1, '0xK', 'menang', 0, 1)").run();

  const outbox: { untuk: string; teks: string }[] = [];
  const channel: Channel = { name: "tes", target: (a) => a, send: async (untuk, teks) => void outbox.push({ untuk, teks }) };
  const log = createLogger("tes");
  await sendDueReminders(db, channel, 0, log);
  assert.deepEqual(outbox.map((o) => o.untuk).sort(), ["0x2", "0x3", "0xK"]);
  assert.ok(outbox.every((o) => /Arisan sudah selesai\. Bisa ditarik sekarang/.test(o.teks)));
  outbox.length = 0;
  await sendDueReminders(db, channel, 10, log);
  await sendDueReminders(db, channel, 20, log); // layanan menyala lagi
  assert.deepEqual(outbox, []);
});

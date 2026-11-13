// Catatan (2) prediksi grup 2: anggota yang setorannya diambil dari jaminan atau uang ditahan saat kocok diberi
// tahu lewat Telegram: berapa, dari mana, dan sisa jaminannya. Hanya untuk kocok terakhir, supaya grup lama
// tidak dibanjiri pesan saat layanan diperbarui.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb, toJson } from "../src/indexer/db.ts";
import type { EventRow, GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { potonganNotices } from "../src/pengingat/jadwal.ts";
import { sendDueReminders, type Channel } from "../src/pengingat/kirim.ts";

const g = (o: Partial<GroupRow> = {}): GroupRow => ({
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 1_900_000_000, revealDeadline: 1_900_001_800, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
  ...o,
});
const m = (address: string, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 1, collateral: "0", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});
const ev = (round: number, member: string, fromWithheld: string, fromCollateral: string): EventRow => ({
  tx: `0x${round}${member}`, logIndex: 0, block: round, name: "DueCovered", groupId: 1,
  args: { groupId: "1", round, member, fromWithheld, fromCollateral },
});

test("kocok terakhir mengambil dari jaminan: pesan potong dengan jumlah, sumber, dan sisa jaminan", () => {
  const [n] = potonganNotices(g(), [m("0xA")], [ev(2, "0xA", "0", "100000000")], "https://kocokarisan.vercel.app");
  assert.ok(n);
  assert.equal(n.kind, "potong");
  assert.equal(n.round, 2);
  assert.equal(
    n.text,
    "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 QUSDC diambil dari jaminanmu." +
      " Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 QUSDC) saat arisan selesai.\nBuka grup: https://kocokarisan.vercel.app/#/grup/1",
  );
});

test("dari uang ditahan pemenang: sisa jaminan tetap disebut", () => {
  const [n] = potonganNotices(g(), [m("0xB", { won: true, wonRound: 1, collateral: "100000000" })], [ev(2, "0xB", "100000000", "0")]);
  assert.match(n!.text, /setoran 100 QUSDC diambil dari uangmu yang ditahan\. Sisa jaminanmu sekarang 100 QUSDC, uang ditahan 0 QUSDC\.$/);
});

test("hanya kocok terakhir, dan grup selesai memakai putaran terakhir", () => {
  assert.equal(potonganNotices(g(), [m("0xA")], [ev(1, "0xA", "0", "100000000")]).length, 0, "putaran lama tidak dikirim ulang");
  assert.equal(potonganNotices(g({ status: 3 }), [m("0xA")], [ev(3, "0xA", "0", "100000000")]).length, 1);
  assert.equal(potonganNotices(g({ status: 1 }), [m("0xA")], [ev(2, "0xA", "0", "100000000")]).length, 0);
});

test("sendDueReminders mengirim pesan potong sekali", async () => {
  setLogSink(() => {});
  const db = openDb(":memory:");
  const grup = g({ contributeDeadline: 1, revealDeadline: 2, period: 1 }); // di luar jadwal pengingat lain
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (1, '0x0', 3, 3, 1, 100, 10000, 2, '100000000', '100000000', 1, 1800, 1, 2, '0', 0, '0', 1)`,
  ).run();
  db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
      revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (1, '0xA', 0, 0, 0, 0, 2, 1, 1, 0, 1, '0', '0', '0', '0', '0', 1)`,
  ).run();
  const e = ev(2, "0xA", "0", "100000000");
  db.prepare("INSERT INTO events (tx, log_index, block, name, group_id, args) VALUES (?, ?, ?, ?, ?, ?)").run(
    e.tx, e.logIndex, e.block, e.name, 1, toJson(e.args),
  );
  const outbox: string[] = [];
  const channel: Channel = { name: "tes", target: (a) => a, send: async (_t, text) => void outbox.push(text) };
  assert.equal(grup.round, 3);
  await sendDueReminders(db, channel, 1_900_000_000, createLogger("tes"));
  await sendDueReminders(db, channel, 1_900_000_100, createLogger("tes"));
  assert.equal(outbox.filter((t) => t.includes("diambil dari jaminanmu")).length, 1);
});

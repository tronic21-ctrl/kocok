// Temuan 17 uji testnet grup 3 di Telegram: pengingat kedua buka amplop (sepertiga terakhir) mengajak membuka supaya
// undian tidak memakai cara cadangan, kalau belum ada calon yang membuka dan calonnya dua atau lebih. Sekali saja walau restart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/indexer/db.ts";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { sendDueReminders, type Channel } from "../src/pengingat/kirim.ts";

const T0 = 1_800_000_000;
const g: GroupRow = {
  id: 3, creator: "0x0", size: 3, round: 1, unwonActive: 3, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0, revealDeadline: T0 + 1800, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
};
const m = (address: string, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 3, address, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1,
  revealedRound: 0, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});
const semua = [m("0xK"), m("0xD", { position: 1 }), m("0xX", { position: 2 })];
const AKHIR = T0 + 1800 - 300;

test("sepertiga terakhir, belum ada yang membuka: pengingat kedua mengajak membuka supaya undian tidak memakai cara cadangan", () => {
  const buka = dueReminders(g, semua, AKHIR).filter((r) => r.kind === "buka");
  assert.equal(buka.length, 3);
  for (const r of buka) {
    assert.equal(r.slot, 1);
    assert.match(r.text, /^Kocok grup #3, putaran 1: Belum ada satu pun yang membuka amplop\. Buka amplopmu sebelum .* supaya undian tidak memakai cara cadangan\. Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan\./);
  }
});

test("sudah ada yang membuka atau masih awal fase buka: pengingat biasa", () => {
  const sebagian = [m("0xK", { revealedRound: 1 }), m("0xD", { position: 1 }), m("0xX", { position: 2 })];
  assert.ok(dueReminders(g, sebagian, AKHIR).filter((r) => r.kind === "buka").every((r) => /amplopmu belum dibuka/.test(r.text)));
  assert.ok(dueReminders(g, semua, T0 + 10).filter((r) => r.kind === "buka").every((r) => /amplopmu belum dibuka/.test(r.text)));
});

test("tidak dobel saat layanan restart", async () => {
  setLogSink(() => {});
  const db = openDb(":memory:");
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (3, '0x0', 3, 1, 3, 100, 10000, 2, '100000000', '100000000', 3600, 1800, ?, ?, '0', 0, '0', 1)`,
  ).run(T0, T0 + 1800);
  const tambah = db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round, revealed_round,
      deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (3, ?, ?, 0, 0, 0, 1, 1, 0, 0, 0, '100000000', '0', '0', '0', '0', 1)`,
  );
  semua.forEach((x, i) => tambah.run(x.address, i));
  const keluar: string[] = [];
  const kanal: Channel = { name: "tes", target: (a) => a, send: async (_u, t) => void keluar.push(t) };
  await sendDueReminders(db, kanal, AKHIR, createLogger("tes"));
  await sendDueReminders(db, kanal, AKHIR + 60, createLogger("tes"));
  assert.equal(keluar.filter((t) => /Belum ada satu pun yang membuka amplop/.test(t)).length, 3);
});

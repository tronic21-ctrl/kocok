import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/indexer/db.ts";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { dueReminders, wouldBeFined } from "../src/pengingat/jadwal.ts";
import { sendDueReminders, type Channel } from "../src/pengingat/kirim.ts";

const T0 = 1_800_000_000;
const PERIOD = 3600;
const WINDOW = 1800;

function group(over: Partial<GroupRow> = {}): GroupRow {
  return {
    id: 1,
    creator: "0x0",
    size: 3,
    round: 2,
    unwonActive: 2,
    feeBps: 100,
    coverageBps: 10_000,
    status: 2,
    contribution: "100000000",
    minCollateral: "100000000",
    period: PERIOD,
    revealWindow: WINDOW,
    contributeDeadline: T0 + PERIOD,
    revealDeadline: T0 + PERIOD + WINDOW,
    pot: "0",
    deferredCount: 0,
    uncoveredDebt: "0",
    updatedBlock: 1,
    ...over,
  };
}

function member(address: string, over: Partial<MemberRow> = {}): MemberRow {
  return {
    groupId: 1,
    address,
    position: 0,
    won: false,
    expelled: false,
    wonRound: 0,
    lastPaidRound: 1,
    commitRound: 1,
    revealedRound: 1,
    deferredRound: 0,
    missCount: 0,
    collateral: "100000000",
    withheld: "0",
    claimable: "0",
    debt: "0",
    credit: "0",
    updatedBlock: 1,
    ...over,
  };
}

test("pengingat setor: awal fase slot 0, sepertiga terakhir slot 1, lewat batas tidak ada", () => {
  const g = group();
  const members = [member("0xA"), member("0xB", { lastPaidRound: 2, commitRound: 2 })];

  const awal = dueReminders(g, members, T0 + 10).filter((r) => r.kind === "setor");
  assert.deepEqual(awal.map((r) => [r.address, r.slot]), [["0xA", 0]], "yang sudah setor tidak diingatkan");
  assert.match(awal[0]!.text, /100 QUSDC/);
  assert.match(awal[0]!.text, /WIT/);

  const akhir = dueReminders(g, members, T0 + PERIOD - 60).filter((r) => r.kind === "setor");
  assert.equal(akhir[0]!.slot, 1);

  assert.equal(dueReminders(g, members, T0 + PERIOD + 1).filter((r) => r.kind === "setor").length, 0);
});

test("pengingat buka amplop menyasar himpunan yang sama dengan _findNonRevealers", () => {
  const g = group({ coverageBps: 7_000 });
  const members = [
    member("0xA", { lastPaidRound: 2, commitRound: 2 }), // menyerahkan amplop, belum buka: sasaran
    member("0xB", { lastPaidRound: 2, commitRound: 2, revealedRound: 2 }), // sudah buka
    member("0xC", { lastPaidRound: 2, won: true, wonRound: 1 }), // pemenang lama tidak ikut undian
    member("0xD", { deferredRound: 2, lastPaidRound: 2 }), // antre
    member("0xE", { commitRound: 1 }), // tidak menyetor putaran ini
  ];
  const buka = dueReminders(g, members, T0 + PERIOD + 1).filter((r) => r.kind === "buka");
  assert.deepEqual(buka.map((r) => r.address), ["0xA"]);
  assert.deepEqual(members.filter((m) => wouldBeFined(m, 2)).map((m) => m.address), ["0xA"]);
  assert.match(buka[0]!.text, /didenda 1 setoran/, "coverage di bawah 100% menyebut denda");

  const full = dueReminders(group(), members, T0 + PERIOD + 1).filter((r) => r.kind === "buka");
  assert.doesNotMatch(full[0]!.text, /denda/);

  assert.equal(dueReminders(g, members, T0 + PERIOD).filter((r) => r.kind === "buka").length, 0, "tepat di batas setor belum fase buka");
  assert.equal(dueReminders(g, members, T0 + PERIOD + WINDOW - 60).find((r) => r.kind === "buka")!.slot, 1);
});

test("pengingat dikirim sekali per slot dan hanya ke alamat yang punya tujuan", async () => {
  setLogSink(() => {});
  const db = openDb(":memory:");
  const g = group();
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (1, '0x0', 3, 2, 2, 100, 10000, 2, '100000000', '100000000', ?, ?, ?, ?, '0', 0, '0', 1)`,
  ).run(PERIOD, WINDOW, g.contributeDeadline, g.revealDeadline);
  for (const [i, addr] of ["0xA", "0xB"].entries()) {
    db.prepare(
      `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
        revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
       VALUES (1, ?, ?, 0, 0, 0, 1, 1, 1, 0, 0, '100000000', '0', '0', '0', '0', 1)`,
    ).run(addr, i);
  }
  const outbox: [string, string][] = [];
  const channel: Channel = {
    name: "tes",
    target: (a) => (a === "0xA" ? "chat-A" : undefined),
    send: async (t, text) => void outbox.push([t, text]),
  };
  const log = createLogger("tes");
  assert.equal(await sendDueReminders(db, channel, T0 + 10, log), 1);
  assert.equal(await sendDueReminders(db, channel, T0 + 20, log), 0, "slot yang sama tidak dikirim lagi");
  assert.equal(await sendDueReminders(db, channel, T0 + PERIOD - 60, log), 1, "slot 1 dikirim");
  assert.deepEqual(outbox.map((o) => o[0]), ["chat-A", "chat-A"], "0xB belum tertaut, tidak dikirimi");
});

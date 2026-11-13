// D1 di Telegram: pesan antre menyebut denda antrean, dan saat arisan selesai pembayar serta penerima denda
// menerima pesan dengan angka pastinya dari buku besar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb, toJson } from "../src/indexer/db.ts";
import { getGroupRow, listMembers, type GroupRow, type MemberRow } from "../src/indexer/queries.ts";
import { bukuGrup } from "../src/pelunasan.ts";
import { dendaNotices, dueReminders } from "../src/pengingat/jadwal.ts";

test("pesan antre menyebut denda antrean: sejauh ini, alasannya, dan penerimanya", () => {
  const g: GroupRow = {
    id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
    contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
    contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
  };
  const m: MemberRow = {
    groupId: 1, address: "0xC", position: 2, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 0,
    revealedRound: 0, deferredRound: 2, missCount: 2, collateral: "0", withheld: "0", claimable: "0", debt: "100000000",
    credit: "0", updatedBlock: 1,
  };
  const antre = dueReminders(g, [m], 0).find((r) => r.kind === "antre")!;
  assert.match(antre.text, /denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan \(sejauh ini 2 kali, 20 QUSDC\)/);
  assert.match(antre.text, /dibagikan kepada anggota yang menanggung kekurangan setoranmu/);
});

test("arisan selesai: pesan denda untuk pembayar dan penerima", () => {
  const db = openDb(":memory:");
  const C = "100000000";
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (1, '0xaaaa', 3, 3, 0, 100, 10000, 3, ?, ?, 3600, 1800, 0, 0, '0', 1, '0', 1)`,
  ).run(C, C);
  for (const [addr, pos, wonRound, deferred, miss, col, wh, cl] of [
    ["0xaaaa", 0, 1, 0, 0, C, C, "197000000"],
    ["0xbbbb", 1, 2, 0, 0, C, "0", "318000000"],
    ["0xcccc", 2, 3, 2, 2, "0", "0", "177000000"],
  ] as const) {
    db.prepare(
      `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
        revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
       VALUES (1, ?, ?, 1, 0, ?, 3, 3, 3, ?, ?, ?, ?, ?, '0', '0', 1)`,
    ).run(addr, pos, wonRound, deferred, miss, col, wh, cl);
  }
  const ev: [string, Record<string, unknown>][] = [
    ["Joined", { member: "0xaaaa", collateral: C }], ["Joined", { member: "0xbbbb", collateral: C }], ["Joined", { member: "0xcccc", collateral: C }],
    ["Contributed", { round: 1, member: "0xaaaa" }], ["Contributed", { round: 1, member: "0xbbbb" }],
    ["DueCovered", { round: 1, member: "0xcccc", fromWithheld: "0", fromCollateral: C }],
    ["Drawn", { round: 1, winner: "0xaaaa", toClaim: "197000000", withheld: C, fee: "3000000" }],
    ["Contributed", { round: 2, member: "0xaaaa" }], ["Contributed", { round: 2, member: "0xbbbb" }],
    ["Deferred", { round: 2, member: "0xcccc" }], ["DueCovered", { round: 2, member: "0xcccc", fromWithheld: "0", fromCollateral: "0" }],
    ["Drawn", { round: 2, winner: "0xbbbb", toClaim: "198000000", withheld: "0", fee: "2000000" }],
    ["Contributed", { round: 3, member: "0xaaaa" }], ["Contributed", { round: 3, member: "0xbbbb" }], ["Contributed", { round: 3, member: "0xcccc" }],
    ["Drawn", { round: 3, winner: "0xcccc", toClaim: "297000000", withheld: "0", fee: "3000000" }],
    ["DebtsSettled", { paid: C, uncovered: "0", fines: "20000000" }],
  ];
  ev.forEach(([name, args], i) =>
    db.prepare("INSERT INTO events (tx, log_index, block, name, group_id, args) VALUES (?, 0, ?, ?, 1, ?)").run(`0x${i}`, i, name, toJson({ groupId: "1", ...args })),
  );
  const g = getGroupRow(db, 1)!;
  const members = listMembers(db, 1);
  const pesan = dendaNotices(g, members, bukuGrup(db, g, members));
  assert.deepEqual(pesan.map((p) => [p.address, p.kind]), [["0xbbbb", "denda"], ["0xcccc", "denda"]]);
  assert.match(pesan[1]!.text, /Denda antrean 20 QUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan \(2 kali\)\. Denda itu dibagikan kepada 0xbbbb, yang menanggung kekurangan setoranmu\./);
  assert.match(pesan[0]!.text, /Kamu menerima bagian denda antrean 20 QUSDC dari 0xcccc, karena kamu menanggung kekurangan setorannya\./);
});

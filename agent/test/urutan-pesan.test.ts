// Catatan (6) prediksi grup 2: di Telegram, ucapan selamat dikirim sebelum pengingat setor putaran berikutnya,
// dan pemberitahuan potongan sebelum pengingat setor.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const T0 = 1_800_000_000;
const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
};
const m: MemberRow = {
  groupId: 1, address: "0xA", position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 1, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "100000000", claimable: "197000000",
  debt: "0", credit: "0", updatedBlock: 1,
};

test("pemenang menerima ucapan selamat lebih dulu, baru pengingat setor", () => {
  assert.deepEqual(dueReminders(g, [m], T0 + 10).map((r) => r.kind), ["menang", "setor"]);
});

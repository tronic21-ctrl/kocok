// D4: di kasus C3 anggota masuk antrean dan menang di kocok yang sama, lalu tetap menerima "kamu pindah ke antrean
// terakhir. Kamu tetap dapat giliran paling akhir". Yang sudah menang tidak boleh menerima pesan antre.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 0, feeBps: 100, coverageBps: 10_000, status: 3,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
};
const m = (o: Partial<MemberRow>): MemberRow => ({
  groupId: 1, address: "0xC", position: 2, won: false, expelled: false, wonRound: 0, lastPaidRound: 3, commitRound: 1,
  revealedRound: 0, deferredRound: 3, missCount: 2, collateral: "0", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});

test("sudah menang (masuk antrean dan menang di kocok yang sama): tidak ada pesan antre", () => {
  const pesan = dueReminders(g, [m({ won: true, wonRound: 3, claimable: "178000000" })], 0);
  assert.deepEqual(pesan.map((p) => p.kind), ["menang"]);
});

test("belum menang dan antre: pesan antre tetap dikirim", () => {
  assert.ok(dueReminders({ ...g, status: 2 }, [m({})], 0).some((p) => p.kind === "antre"));
});

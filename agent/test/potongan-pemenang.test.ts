// Temuan simulasi kasus C2 dan C3: pesan potongan Telegram untuk anggota yang menang di putaran yang sama tidak
// boleh menyebut utang, karena kontrak tidak mencatat kekurangan pemenang sebagai utang.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { EventRow, GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { potonganNotices } from "../src/pengingat/jadwal.ts";

const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 0, feeBps: 100, coverageBps: 10_000, status: 3,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
};
const m: MemberRow = {
  groupId: 1, address: "0xC", position: 2, won: true, expelled: false, wonRound: 3, lastPaidRound: 3, commitRound: 1,
  revealedRound: 0, deferredRound: 3, missCount: 2, collateral: "0", withheld: "0", claimable: "178000000", debt: "0",
  credit: "0", updatedBlock: 1,
};
const e: EventRow = {
  tx: "0x1", logIndex: 0, block: 1, name: "DueCovered", groupId: 1,
  args: { groupId: "1", round: 3, member: "0xC", fromWithheld: "0", fromCollateral: "0" },
};

test("menang lewat antrean di putaran yang sama: pesan tidak menyebut utang", () => {
  const [n] = potonganNotices(g, [m], [e]);
  assert.match(n!.text, /Karena kamu pemenang putaran ini, setoran 100 QUSDC tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu\./);
  assert.doesNotMatch(n!.text, /menjadi utangmu/);
});

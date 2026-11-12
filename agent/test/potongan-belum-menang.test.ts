// Temuan 9 uji testnet grup 3 di Telegram: anggota yang belum pernah menang tidak disebut punya uang ditahan.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { EventRow, GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { potonganNotices } from "../src/pengingat/jadwal.ts";

const g: GroupRow = {
  id: 3, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
};
const m = (address: string, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 3, address, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 0,
  revealedRound: 0, deferredRound: 2, missCount: 2, collateral: "0", withheld: "0", claimable: "0", debt: "100000000",
  credit: "0", updatedBlock: 1, ...o,
});
const ev = (member: string): EventRow => ({
  tx: `0x${member}`, logIndex: 0, block: 10, name: "DueCovered", groupId: 3,
  args: { groupId: "3", round: 2, member, fromWithheld: "0", fromCollateral: "0" },
});

test("Uji 2 di grup 3 (belum pernah menang): jaminanmu sudah habis, tanpa uang ditahan", () => {
  const [n] = potonganNotices(g, [m("0xB")], [ev("0xB")]);
  assert.match(n!.text, /kamu belum setor di putaran 2, dan jaminanmu sudah habis\./);
  assert.doesNotMatch(n!.text, /uang ditahan/);
});

test("pemenang putaran 1 yang uang ditahannya habis: jaminan dan uang ditahan disebut", () => {
  const [n] = potonganNotices(g, [m("0xA", { won: true, wonRound: 1, deferredRound: 0, debt: "0" })], [ev("0xA")]);
  assert.match(n!.text, /dan jaminan serta uang ditahanmu sudah habis\./);
});

// D6 di Telegram: pengingat setor putaran terakhir untuk satu-satunya anggota yang belum menang (kasus C3) tidak lagi
// menyebut "atau dikeluarkan", tetapi akibat sebenarnya.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const T0 = 1_800_000_000;
const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
};
const m: MemberRow = {
  groupId: 1, address: "0xC", position: 2, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 1,
  revealedRound: 0, deferredRound: 0, missCount: 1, collateral: "0", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1,
};

test("pengingat setor putaran terakhir (kasus C3): akibat sebenarnya, tanpa ancaman dikeluarkan", () => {
  const teks = dueReminders(g, [m], T0 + 10).find((r) => r.kind === "setor")!.text;
  assert.match(teks, /Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran\./);
  assert.doesNotMatch(teks, /dikeluarkan/);
});

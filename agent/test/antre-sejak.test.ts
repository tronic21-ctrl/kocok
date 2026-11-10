// Temuan 4 uji C1 testnet: pesan antre Telegram menyebut "jaminanmu habis di putaran 2", padahal jaminan Uji 2 habis
// di putaran 1 dan ia masuk antrean di putaran 2 (deferredRound = putaran masuk antrean). Sekarang sama dengan
// aplikasi: "Kamu sedang antre sejak putaran 2".
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const g: GroupRow = {
  id: 2, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
};
const uji2: MemberRow = {
  groupId: 2, address: "0xD", position: 1, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 0,
  revealedRound: 0, deferredRound: 2, missCount: 2, collateral: "0", withheld: "0", claimable: "0", debt: "100000000",
  credit: "0", updatedBlock: 1,
};

test("pesan antre menyebut putaran masuk antrean, bukan putaran jaminan habis", () => {
  const teks = dueReminders(g, [uji2], 0).find((r) => r.kind === "antre")!.text;
  assert.match(teks, /^Kocok grup #2: kamu sedang antre sejak putaran 2\. Kamu tetap dapat giliran paling akhir\. Setoran yang terlewat dipotong dari hadiahmu\. /);
  assert.doesNotMatch(teks, /habis di putaran/);
});

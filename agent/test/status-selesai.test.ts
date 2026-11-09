// Catatan (1) prediksi grup 2: /status di grup yang sudah selesai hanya menyebut hadiah (197), padahal tombol
// aplikasi Tarik semua sisa uang menunjukkan 397 (hadiah + uang ditahan + jaminan).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { memberSummary } from "../src/ringkasan.ts";

const g = (status: number): GroupRow => ({
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 0, feeBps: 100, coverageBps: 10_000, status,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
});
const m = (o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address: "0xA", position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "100000000", claimable: "197000000",
  debt: "0", credit: "0", updatedBlock: 1, ...o,
});

test("grup selesai: /status menyebut total yang bisa ditarik, sama dengan tombol Tarik semua sisa uang", () => {
  const teks = memberSummary(g(3), m());
  assert.match(teks, /\n- Bisa ditarik sekarang: 397 QUSDC \(hadiah 197 QUSDC, uang ditahan 100 QUSDC, dan jaminan 100 QUSDC\)$/);
  assert.doesNotMatch(teks, /- Bisa ditarik sekarang: 197/);
});

test("grup selesai: hanya komponen yang tidak 0 yang disebut", () => {
  assert.match(memberSummary(g(3), m({ collateral: "0", withheld: "0", claimable: "297000000" })), /- Bisa ditarik sekarang: 297 QUSDC \(hadiah 297 QUSDC\)$/);
  assert.match(memberSummary(g(3), m({ collateral: "0", withheld: "0", claimable: "0" })), /- Bisa ditarik sekarang: 0 QUSDC$/);
});

test("grup berjalan: baris Bisa ditarik tetap hanya hadiah", () => {
  assert.match(memberSummary(g(2), m()), /- Bisa ditarik sekarang: 197 QUSDC/);
});

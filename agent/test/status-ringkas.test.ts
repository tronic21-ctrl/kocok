// Temuan 10 uji C1 testnet: /status menampilkan grup yang sudah selesai dengan saldo 0 semua, satu blok penuh per
// grup. Sekarang grup selesai tanpa sisa uang diringkas menjadi satu baris di akhir balasan.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { memberSummary, teksStatus } from "../src/ringkasan.ts";

const g = (id: number, status: number): GroupRow => ({
  id, creator: "0x0", size: 3, round: 3, unwonActive: 0, feeBps: 100, coverageBps: 10_000, status,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
});
const m = (groupId: number, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId, address: "0xA", position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "0", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});
const item = (group: GroupRow, member: MemberRow) => ({ group, member, text: memberSummary(group, member) });

test("grup selesai tanpa sisa uang diringkas satu baris, grup lain tetap lengkap", () => {
  const teks = teksStatus([
    item(g(1, 3), m(1)),
    item(g(2, 3), m(2)),
    item(g(3, 2), m(3, { collateral: "100000000" })),
    item(g(4, 3), m(4, { claimable: "177000000" })),
  ]);
  assert.match(teks, /^Grup #3 \(berjalan\)/);
  assert.match(teks, /\n\nGrup #4 \(selesai\)[\s\S]*Bisa ditarik sekarang: 177 QUSDC/);
  assert.match(teks, /\n\nGrup selesai tanpa sisa uang: #1 dan #2\.$/);
  assert.doesNotMatch(teks, /Grup #1 \(selesai\)/);
});

test("hanya grup selesai tanpa sisa: satu baris saja", () => {
  assert.equal(teksStatus([item(g(2, 3), m(2))]), "Grup selesai tanpa sisa uang: #2.");
});

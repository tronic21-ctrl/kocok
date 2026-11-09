// Pemenang lama tetap wajib setor. Telegram tidak boleh membuatnya terlihat seolah sudah beres:
// pengingat setor tetap dikirim, dan /status menyebut setoran putaran ini sudah atau belum masuk.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { memberSummary } from "../src/ringkasan.ts";

const T0 = 1_800_000_000;
const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
};
const pemenangLama = (o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address: "0xA", position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 1, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});

test("pengingat setor tetap dikirim ke pemenang lama yang belum setor", () => {
  const setor = dueReminders(g, [pemenangLama()], T0 + 10).filter((r) => r.kind === "setor");
  assert.equal(setor.length, 1);
  assert.match(setor[0]!.text, /setoran 100 QUSDC belum masuk/);
  assert.equal(dueReminders(g, [pemenangLama({ lastPaidRound: 2 })], T0 + 10).filter((r) => r.kind === "setor").length, 0);
});

test("/status pemenang lama menyebut setoran putaran ini belum atau sudah masuk", () => {
  const belum = memberSummary(g, pemenangLama());
  assert.match(belum, /- Sudah dapat giliran di putaran 1\n- Setoran putaran 2: belum masuk\n/);
  assert.match(memberSummary(g, pemenangLama({ lastPaidRound: 2 })), /- Setoran putaran 2: sudah masuk/);
  assert.doesNotMatch(memberSummary({ ...g, status: 3 }, pemenangLama()), /Setoran putaran/, "grup selesai: tidak ada setoran lagi");
});

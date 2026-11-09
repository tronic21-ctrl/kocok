// Bug uji testnet grup 1: pesan Telegram "dapat giliran" untuk pemenang putaran terakhir menulis 297, padahal
// arisan sudah selesai dan aplikasi menunjukkan 397 (hadiah 297 + jaminan 100) di tombol Tarik semua sisa uang.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const g = (status: number): GroupRow => ({
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 0, feeBps: 100, coverageBps: 10_000, status,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
});
const pemenang = (o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address: "0xA", position: 0, won: true, expelled: false, wonRound: 3, lastPaidRound: 3, commitRound: 3,
  revealedRound: 3, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "297000000",
  debt: "0", credit: "0", updatedBlock: 1, ...o,
});
const menang = (status: number, m: MemberRow) => dueReminders(g(status), [m], 1_800_000_000).find((r) => r.kind === "menang")!.text;

test("pemenang putaran terakhir: total yang bisa ditarik termasuk jaminan, sama dengan aplikasi", () => {
  assert.equal(
    menang(3, pemenang()),
    "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. " +
      "Bisa ditarik sekarang 397 QUSDC: hadiah 297 QUSDC dan jaminan 100 QUSDC.",
  );
});

test("grup selesai dengan uang ditahan tersisa: semua bagian disebut", () => {
  assert.match(
    menang(3, pemenang({ wonRound: 1, withheld: "50000000" })),
    /Bisa ditarik sekarang 447 QUSDC: hadiah 297 QUSDC, uang ditahan 50 QUSDC, dan jaminan 100 QUSDC\.$/,
  );
});

test("grup masih berjalan: pesan pemenang tidak berubah", () => {
  assert.match(menang(2, pemenang({ wonRound: 1, withheld: "100000000", claimable: "197000000" })),
    /selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 QUSDC, ditahan 100 QUSDC untuk menjamin setoran berikutnya\.$/);
});

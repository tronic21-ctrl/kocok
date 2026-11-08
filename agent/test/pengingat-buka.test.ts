// Pengingat buka amplop tidak boleh mengklaim "tidak ikut undian" tanpa syarat: kalau tidak ada satu pun yang
// membuka, kontrak memakai undian cadangan dan semua yang belum menang ikut (tanpa denda tidak membuka).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { ATURAN } from "../src/penjelas/fakta.ts";

const T0 = 1_800_000_000;
const grup = (coverageBps: number): GroupRow => ({
  id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0, revealDeadline: T0 + 1800, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
});
const m: MemberRow = {
  groupId: 1, address: "0xA", position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 2,
  revealedRound: 0, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1,
};
const buka = (cov: number) => dueReminders(grup(cov), [m], T0 + 10).find((r) => r.kind === "buka")!.text;

test("pengingat buka amplop menyebut syarat: sementara anggota lain membuka", () => {
  assert.match(buka(10_000), /Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini\./);
  assert.match(buka(7_000), /Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian dan didenda 1 setoran \(100 QUSDC\)\./);
});

test("aturan untuk penjelas AI menyebut undian cadangan", () => {
  assert.match(ATURAN, /kecuali tidak ada satu pun yang membuka: undian memakai cara cadangan/);
});

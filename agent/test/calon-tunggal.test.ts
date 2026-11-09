// Catatan (3) prediksi grup 2: pengingat buka amplop untuk calon satu-satunya tidak boleh memakai kalimat
// "sementara anggota lain membuka". Ia tetap dapat giliran walau tidak membuka, jadi cukup satu pesan informasi.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const T0 = 1_800_000_000;
const g = (o: Partial<GroupRow> = {}): GroupRow => ({
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0, revealDeadline: T0 + 1800, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1, ...o,
});
const m: MemberRow = {
  groupId: 1, address: "0xA", position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 3, commitRound: 3,
  revealedRound: 0, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1,
};
const buka = (grup: GroupRow, now: number) => dueReminders(grup, [m], now).filter((r) => r.kind === "buka");

test("calon tunggal: satu pesan informasi di awal fase buka, tanpa kalimat sementara anggota lain membuka", () => {
  const awal = buka(g(), T0 + 10);
  assert.equal(awal.length, 1);
  assert.equal(
    awal[0]!.text,
    "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini " +
      "walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib.",
  );
  assert.equal(buka(g(), T0 + 1500).length, 0, "tidak ada pengingat kedua di sepertiga waktu terakhir");
  assert.equal(buka(g({ unwonActive: 2, deferredCount: 1 }), T0 + 10).length, 1, "yang lain antre: tetap calon tunggal");
});

test("dua calon atau lebih: pengingat buka amplop seperti biasa", () => {
  assert.match(buka(g({ unwonActive: 2 }), T0 + 10)[0]!.text, /sementara anggota lain membuka/);
});

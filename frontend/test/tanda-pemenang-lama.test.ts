// Keputusan Riko sesudah nomor 9: pemenang putaran yang lebih awal yang belum setor diperlakukan sama dengan anggota
// lain, tanpa "!" sampai sepertiga terakhir fase setor. Yang tetap bertanda "!" sejak awal hanya anggota yang antre.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { statusAnggota } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const BATAS = 1_794_632_400n; // contributeDeadline
const PERIOD = 3600n;
const A = "0x1111111111111111111111111111111111111111" as Address;
// uji C1 putaran 3: Uji 3 menang di putaran 1, jadi bukan pemenang undian terakhir
const g: Grup = {
  id: 2n, creator: A, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: BATAS, revealDeadline: BATAS + 1800n, pot: 0n, coverageBps: 10_000, deferredCount: 1, uncoveredDebt: 0n,
  members: [A], period: PERIOD, revealWindow: 1800n,
};
const uji3: Anggota = {
  address: A, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 2, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: C, withheld: C, claimable: 0n, debt: 0n, credit: 0n, commitment: `0x${"00".repeat(32)}`,
};

test("pemenang putaran yang lebih awal: tanpa ! di awal fase setor, dengan ! di sepertiga terakhir", () => {
  assert.deepEqual(statusAnggota(g, uji3, "setor", false, BATAS - PERIOD + 60n), { teks: "Belum setor (giliran putaran 1)", jenis: "biasa" });
  assert.deepEqual(statusAnggota(g, uji3, "setor", false, BATAS - 600n), { teks: "! Belum setor (giliran putaran 1)", jenis: "perhatian" });
});

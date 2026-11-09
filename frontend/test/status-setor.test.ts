// Regresi dari commit 40fd8d4: di fase setor, pemenang lama hanya bertanda "Sudah dapat giliran (putaran N)",
// jadi tidak terlihat apakah ia sudah setor. Pemenang lama tetap wajib setor setiap putaran.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { statusAnggota } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const A = "0x1111111111111111111111111111111111111111" as Address;
const C = 100_000_000n;
const g: Grup = {
  id: 1n, creator: A, size: 3, round: 2, unwonActive: 2, feeBps: 100, status: STATUS.Active, contribution: C,
  minCollateral: C, contributeDeadline: 2_000n, revealDeadline: 3_000n, pot: 0n, coverageBps: 10_000,
  deferredCount: 0, uncoveredDebt: 0n, members: [A], period: 1_000n, revealWindow: 1_000n,
};
const pemenangLama = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 1, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

test("fase setor: pemenang lama yang BELUM setor ditandai perhatian, dengan putaran gilirannya", () => {
  const s = statusAnggota(g, pemenangLama(), "setor");
  assert.equal(s.teks, "! Belum setor (giliran putaran 1)");
  assert.equal(s.jenis, "perhatian");
});

test("fase setor: pemenang lama yang sudah setor ditandai baik, dengan putaran gilirannya", () => {
  const s = statusAnggota(g, pemenangLama({ lastPaidRound: 2 }), "setor");
  assert.equal(s.teks, "Sudah setor (giliran putaran 1)");
  assert.equal(s.jenis, "baik");
});

test("di luar fase setor, pemenang lama tetap ditandai sudah dapat giliran", () => {
  for (const fase of ["buka", "siap-dikocok", "selesai"] as const) {
    assert.equal(statusAnggota(g, pemenangLama({ lastPaidRound: 2 }), fase).teks, "Sudah dapat giliran (putaran 1)", fase);
  }
});

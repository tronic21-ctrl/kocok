// Temuan 9 uji C1 testnet: tanda "!" Belum setor untuk anggota biasa muncul sejak menit pertama fase setor. Sekarang
// sama dengan aturan pemenang undian terakhir: tanpa "!" sampai sepertiga terakhir fase setor.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { statusAnggota } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const BATAS = 1_794_632_400n; // contributeDeadline
const PERIOD = 3600n;
const A = "0x1111111111111111111111111111111111111111" as Address;
const g: Grup = {
  id: 2n, creator: A, size: 3, round: 2, unwonActive: 2, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: BATAS, revealDeadline: BATAS + 1800n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [A], period: PERIOD, revealWindow: 1800n,
};
const biasa: Anggota = {
  address: A, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n, commitment: `0x${"00".repeat(32)}`,
};

test("anggota biasa: tanpa ! di awal fase setor, dengan ! di sepertiga terakhir", () => {
  assert.deepEqual(statusAnggota(g, biasa, "setor", false, BATAS - PERIOD + 60n), { teks: "Belum setor", jenis: "biasa" });
  assert.deepEqual(statusAnggota(g, biasa, "setor", false, BATAS - 600n), { teks: "! Belum setor", jenis: "perhatian" });
});

test("anggota antre tetap bertanda ! sejak awal, karena setiap putaran terlewat menambah utang dan denda", () => {
  assert.equal(statusAnggota(g, { ...biasa, deferredRound: 1 }, "setor", false, BATAS - PERIOD + 60n).teks, "! Antre, belum setor");
});

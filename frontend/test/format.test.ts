// Format angka Indonesia (titik ribuan, koma desimal, tanpa nol berlebih) dan nama token per jaringan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEther } from "viem";
import { TESTNET } from "../src/config.ts";
import { daftarAksi } from "../src/logika/aturan.ts";
import { angka, aturSimbolToken, persen, qie, qusdc, simbolToken } from "../src/logika/format.ts";
import { TERJEMAHAN_GALAT, terjemahkanGalat } from "../src/logika/galat.ts";
import { STATUS, type Grup } from "../src/logika/tipe.ts";

test("angka format Indonesia tanpa nol berlebih", () => {
  assert.equal(angka(0n), "0");
  assert.equal(angka(1_000n), "1.000");
  assert.equal(angka(1_234_567n), "1.234.567");
  assert.equal(angka(1_500_000n, 6), "1,5");
  assert.equal(angka(1_000_000n, 6), "1");
  assert.equal(angka(1_234_560_000n, 6, 2), "1.234,56");
  assert.equal(angka(1_234_567_000n, 6, 2), "1.234,56", "dipotong, bukan dibulatkan ke atas");
  assert.equal(angka(-2_500_000n, 6), "-2,5");
});

test("QIE dan persen", () => {
  assert.equal(qie(parseEther("0.2")), "0,2 QIE", "bukan 0.2000 QIE");
  assert.equal(qie(parseEther("0.05")), "0,05 QIE");
  assert.equal(qie(parseEther("12345.6789")), "12.345,6789 QIE");
  assert.equal(qie(1n), "0 QIE", "sisa sangat kecil tampil 0, bukan notasi ilmiah");
  assert.equal(persen(10_000), "100%");
  assert.equal(persen(6_400), "64%");
  assert.equal(persen(100), "1%");
  assert.equal(persen(50), "0,5%");
  assert.equal(persen(125), "1,25%");
});

test("di testnet token selalu disebut MockQUSDC, termasuk di pesan langkah dan galat", () => {
  assert.equal(TESTNET.simbolToken, "MockQUSDC");
  aturSimbolToken(TESTNET.simbolToken);
  assert.equal(simbolToken(), "MockQUSDC");
  assert.equal(qusdc(1_000_000_000n), "1.000 MockQUSDC");
  assert.equal(qusdc(100_500_000n), "100,5 MockQUSDC");
  assert.match(terjemahkanGalat(new Error("ERC20InsufficientBalance")), /^Saldo MockQUSDC kurang\.$/);
  assert.match(TERJEMAHAN_GALAT.SafeERC20FailedOperation!, /MockQUSDC/);
  assert.doesNotMatch(TERJEMAHAN_GALAT.SafeERC20FailedOperation!, /(^|[^k])QUSDC/, "tidak ada QUSDC tanpa Mock");

  const g = {
    id: 1n, creator: "0x0", size: 5, round: 1, unwonActive: 5, feeBps: 100, status: STATUS.Open, contribution: 100_000_000n,
    minCollateral: 100_000_000n, contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 0,
    uncoveredDebt: 0n, members: [], period: 3600n, revealWindow: 1800n,
  } as unknown as Grup;
  const [gabung] = daftarAksi(g, undefined, 0n);
  assert.equal(gabung?.label, "Gabung dengan jaminan 100 MockQUSDC");
  assert.match(gabung!.petunjuk, /izinkan MockQUSDC/);
});

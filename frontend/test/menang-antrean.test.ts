// Lanjutan D5, ditemukan di simulasi uji C1: sebelum kocok putaran 3, Uji 2 yang antre dan satu-satunya yang belum
// menang bertanda "! Tidak ikut undian", padahal kontrak memberinya giliran lewat antrean (_nextInQueue: kalau tidak
// ada calon, yang paling dulu antre menang; kalau sama, urutan bergabung).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { statusDaftarSemua } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const [K, D, X] = ["0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333"] as Address[];
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: K, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: 1_000n, revealDeadline: 2_000n, pot: 0n, coverageBps: 10_000, deferredCount: 1, uncoveredDebt: 0n,
  members: [K, D, X], period: 1_000n, revealWindow: 1_000n, ...o,
});
const m = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

test("antre dan tidak ada calon lagi: dapat giliran putaran ini lewat antrean (uji C1 putaran 3)", () => {
  const daftar = [m(K), m(D, { won: false, wonRound: 0, deferredRound: 2, missCount: 2, collateral: 0n, debt: C }), m(X, { wonRound: 2 })];
  assert.deepEqual(statusDaftarSemua(g(), daftar, "siap-dikocok").map((s) => s.teks), [
    "Sudah dapat giliran (putaran 1)",
    "Dapat giliran putaran ini lewat antrean",
    "Sudah dapat giliran (putaran 2)",
  ]);
});

test("baru masuk antrean di kocok ini (kasus C3): label D5 tetap, tidak ditandai menang lewat antrean", () => {
  const daftar = [m(K), m(D, { wonRound: 2 }), m(X, { won: false, wonRound: 0, lastPaidRound: 2, missCount: 1, collateral: 0n })];
  assert.equal(statusDaftarSemua(g({ deferredCount: 0 }), daftar, "siap-dikocok")[2]!.teks, "! Masuk antrean saat kocok (jaminan tidak cukup)");
});

test("masih ada calon: anggota yang antre tetap menunggu", () => {
  const daftar = [
    m(K, { won: false, wonRound: 0, lastPaidRound: 3, commitRound: 3, revealedRound: 3 }),
    m(D, { won: false, wonRound: 0, deferredRound: 2, missCount: 2, collateral: 0n }),
    m(X, { wonRound: 2 }),
  ];
  assert.equal(statusDaftarSemua(g({ unwonActive: 2 }), daftar, "siap-dikocok")[1]!.teks, "! Antre, belum dapat giliran putaran ini");
});

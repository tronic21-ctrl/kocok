// D5: di kasus C3, sebelum kocok putaran 3 Uji 3 bertanda "Ikut undian cadangan", padahal kocok lebih dulu
// memasukkannya ke antrean (tidak setor dan jaminan habis) lalu ia menang lewat antrean. Status dan pengumuman
// undian cadangan harus mengikuti apa yang akan dilakukan kontrak (_settleDues) saat kocok.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { ramalanKocok, statusDaftarSemua, undianCadangan } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const [K, D, X] = ["0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333"] as Address[];
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: K, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: 1_000n, revealDeadline: 2_000n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [K, D, X], period: 1_000n, revealWindow: 1_000n, ...o,
});
const m = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

// kasus C3 sebelum kocok putaran 3: Uji 3 satu-satunya yang belum menang, tidak setor, jaminan sudah habis
const C3 = [m(K), m(D, { wonRound: 2 }), m(X, { won: false, wonRound: 0, lastPaidRound: 2, missCount: 1, collateral: 0n })];

test("tidak setor dan jaminan tidak cukup: diramalkan masuk antrean, bukan undian cadangan", () => {
  assert.deepEqual(ramalanKocok(g(), C3), ["aman", "aman", "antre"]);
  assert.equal(undianCadangan(g(), C3, "siap-dikocok"), false, "tidak ada calon tersisa: pemenang dari antrean");
  assert.deepEqual(statusDaftarSemua(g(), C3, "siap-dikocok").map((s) => s.teks), [
    "Sudah dapat giliran (putaran 1)",
    "Sudah dapat giliran (putaran 2)",
    "Masuk antrean saat kocok, lalu dapat giliran putaran ini",
  ]);
});

test("antrean sudah penuh: diramalkan dikeluarkan", () => {
  const penuh = g({ deferredCount: 1 }); // 3 anggota: antrean paling banyak 1
  assert.deepEqual(ramalanKocok(penuh, C3), ["aman", "aman", "keluar"]);
  assert.equal(statusDaftarSemua(penuh, C3, "siap-dikocok")[2]!.teks, "! Dikeluarkan saat kocok (antrean penuh)");
});

test("jaminan cukup menutup setoran: tetap calon, dan undian cadangan kalau tidak ada yang membuka", () => {
  const cukup = [m(K), m(D, { won: false, wonRound: 0, lastPaidRound: 2 }), m(X, { won: false, wonRound: 0, lastPaidRound: 3, commitRound: 3, revealedRound: 0 })];
  const grup = g({ unwonActive: 2 });
  assert.deepEqual(ramalanKocok(grup, cukup), ["aman", "aman", "aman"]);
  assert.equal(undianCadangan(grup, cukup, "siap-dikocok"), true);
  assert.deepEqual(statusDaftarSemua(grup, cukup, "siap-dikocok").slice(1).map((s) => s.teks), ["Ikut undian cadangan", "Ikut undian cadangan"]);
});

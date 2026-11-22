// Temuan 17 uji testnet grup 3: di sepertiga terakhir waktu buka amplop, kalau belum ada satu calon pun yang membuka dan
// calonnya dua atau lebih, aplikasi mengajak membuka amplop supaya undian tidak memakai cara cadangan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { peringatanBelumAdaYangBuka } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";
import { aturZonaWaktu } from "../src/logika/format.ts";

// jam di harapan tes ini dalam WIT: zona disetel eksplisit supaya hasilnya tidak bergantung pada mesin (dua bahasa,
// tahap 3: jam aplikasi sekarang mengikuti zona perangkat)
aturZonaWaktu("Asia/Jayapura");

const C = 100_000_000n;
const CDL = 1_794_630_600n;
const RDL = CDL + 1800n; // Sabtu 14.00 WIT
const [K, D, X] = ["0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333"] as Address[];
const g: Grup = {
  id: 3n, creator: K, size: 3, round: 1, unwonActive: 3, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: CDL, revealDeadline: RDL, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [K, D, X], period: 3600n, revealWindow: 1800n,
};
const m = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});
const semua = [m(K), m(D), m(X)];
const AKHIR = RDL - 300n; // sepertiga terakhir (10 menit terakhir dari 30 menit)

test("sepertiga terakhir, tiga calon, belum ada yang membuka: ajakan membuka untuk yang bisa membuka", () => {
  assert.equal(
    peringatanBelumAdaYangBuka(g, semua, "buka", AKHIR, semua[0]),
    "Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum Sabtu 14.00 WIT supaya undian tidak memakai cara cadangan. Kalau " +
      "sampai batas tidak ada yang membuka, undian memakai cara cadangan. Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok.",
  );
  assert.match(peringatanBelumAdaYangBuka(g, semua, "buka", AKHIR, undefined)!, /Cukup satu orang membuka amplop supaya undian tidak memakai cara cadangan\.$/);
});

test("tidak ada peringatan: sebelum sepertiga terakhir, sudah ada yang membuka, calon tunggal, atau di luar fase buka", () => {
  assert.equal(peringatanBelumAdaYangBuka(g, semua, "buka", CDL + 60n, semua[0]), undefined);
  assert.equal(peringatanBelumAdaYangBuka(g, [m(K, { revealedRound: 1 }), m(D), m(X)], "buka", AKHIR, semua[1]), undefined);
  const tunggal = { ...g, round: 3, unwonActive: 1 };
  assert.equal(peringatanBelumAdaYangBuka(tunggal, [m(K, { won: true, wonRound: 1 }), m(D, { won: true, wonRound: 2 }), m(X, { commitRound: 3, lastPaidRound: 3 })], "buka", AKHIR, undefined), undefined);
  assert.equal(peringatanBelumAdaYangBuka(g, semua, "siap-dikocok", RDL + 10n, semua[0]), undefined);
});

test("layar grup menampilkan peringatan ini", () => {
  assert.match(readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8"), /peringatanBelumAdaYangBuka\(grup, anggota, fase, sekarang, saya\)/);
});

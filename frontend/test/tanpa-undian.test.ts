// Temuan 6 uji C1 testnet: putaran 3 tanpa undian (Uji Ketua dan Uji 3 sudah menang, Uji 2 antre) menampilkan
// "0 dari 0 sudah buka" dan kalimat cara cadangan. Sekarang: "Tidak ada undian di putaran ini. Giliran putaran 3
// milik Uji 2 lewat antrean."
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { jenisUndian, kalimatTanpaUndian } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const [K, D, X] = ["0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333"] as Address[];
const g: Grup = {
  id: 2n, creator: K, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 1, uncoveredDebt: 0n,
  members: [K, D, X], period: 3600n, revealWindow: 1800n,
};
const m = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 0, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});
const c1 = [m(K, { wonRound: 2 }), m(D, { won: false, wonRound: 0, deferredRound: 2, collateral: 0n, debt: C, missCount: 2 }), m(X)];

test("tidak ada calon tersisa: pemenang dari antrean dikenali", () => {
  assert.deepEqual(jenisUndian(g, c1, "buka"), { jenis: "antrean", pemenang: 1 });
  assert.deepEqual(jenisUndian(g, c1, "siap-dikocok"), { jenis: "antrean", pemenang: 1 });
});

test("kalimat tanpa undian untuk anggota lain, untuk pemenangnya sendiri, dan kalau tidak ada pemenang", () => {
  assert.equal(kalimatTanpaUndian(3, "Uji 2"), "Tidak ada undian di putaran ini. Giliran putaran 3 milik Uji 2 lewat antrean.");
  assert.equal(kalimatTanpaUndian(3, undefined), "Tidak ada undian di putaran ini. Giliran putaran 3 milikmu lewat antrean.");
  assert.equal(kalimatTanpaUndian(3, null), "Tidak ada undian di putaran ini.");
});

test("layar grup tidak lagi menampilkan judul 0 dari 0 sudah buka untuk putaran tanpa undian", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /kalimatTanpaUndian\(/);
  assert.match(src, /const bukaTampil = undianIni\?\.jenis === "undian" \? buka : undefined;/);
});

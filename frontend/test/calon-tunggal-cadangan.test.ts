// Temuan 5 uji C1 testnet: Uji Ketua, satu-satunya calon di putaran 2, menang lewat cara cadangan dan diberi catatan
// "cara cadangan ini kurang acak". Dengan satu calon tidak ada yang diacak, jadi kalimatnya menyebut giliran itu pasti
// miliknya, di pengumuman sesudah kocok dan sebelum kocok.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { jenisUndian, kalimatCalonTunggal, satuCalonDiUndian } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const [K, D, X] = ["0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333"] as Address[];
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 2n, creator: K, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 1, uncoveredDebt: 0n,
  members: [K, D, X], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 2, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});
const undian2: Undian = { putaran: 2, pemenang: K, bisaDitarik: 198_000_000n, ditahan: 0n, upah: 2_000_000n, cadangan: true };
// testnet grup 2 sesudah kocok putaran 2: Uji 3 menang putaran 1, Uji 2 masuk antrean di putaran 2, Uji Ketua menang
const sesudah2 = [m(K, { won: true, wonRound: 2 }), m(D, { deferredRound: 2, collateral: 0n, debt: C, missCount: 2 }), m(X, { won: true, wonRound: 1 })];

test("undian cadangan dengan satu calon dikenali dari keadaan sesudah kocok", () => {
  assert.equal(satuCalonDiUndian(undian2, g(), sesudah2), true);
});

test("undian cadangan dengan dua calon tetap memakai catatan kurang acak", () => {
  const dua = [m(K, { won: true, wonRound: 2 }), m(D), m(X, { won: true, wonRound: 1 })];
  assert.equal(satuCalonDiUndian(undian2, g({ unwonActive: 1, deferredCount: 0 }), dua), false);
  assert.equal(satuCalonDiUndian({ ...undian2, cadangan: false }, g(), sesudah2), false, "bukan cara cadangan");
  assert.equal(satuCalonDiUndian(undian2, g({ round: 4 }), sesudah2), false, "bukan undian terakhir: tidak ditebak");
});

test("kalimat calon tunggal untuk pemenang dan anggota lain", () => {
  assert.equal(kalimatCalonTunggal(undefined), "Kamu satu-satunya calon, jadi giliran ini pasti milikmu.");
  assert.equal(kalimatCalonTunggal("Uji Ketua"), "Uji Ketua satu-satunya calon, jadi giliran ini pasti miliknya.");
  assert.equal(kalimatCalonTunggal(undefined, 2), "Kamu satu-satunya calon, jadi giliran putaran 2 pasti milikmu.");
});

test("sebelum kocok: satu calon tersisa dikenali, termasuk saat yang lain masuk antrean saat kocok", () => {
  const sebelum = [m(K, { lastPaidRound: 2 }), m(D, { lastPaidRound: 1, commitRound: 0, collateral: 0n, missCount: 1 }), m(X, { won: true, wonRound: 1 })];
  assert.deepEqual(jenisUndian(g({ round: 2, unwonActive: 2, deferredCount: 0 }), sebelum, "buka"), { jenis: "tunggal", calon: 0 });
  const dua = [m(K), m(D), m(X, { won: true, wonRound: 1 })];
  assert.deepEqual(jenisUndian(g({ round: 2, unwonActive: 2, deferredCount: 0 }), dua, "buka"), { jenis: "undian" });
  assert.equal(jenisUndian(g(), dua, "setor"), undefined);
});

test("layar grup memakai kalimat calon tunggal di pengumuman", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /satuCalonDiUndian\(/);
  assert.match(src, /kalimatCalonTunggal\(/);
});

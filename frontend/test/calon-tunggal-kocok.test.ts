// Temuan uji C1 (pemenang putaran 1: Uji Ketua), putaran 2 fase buka: Uji 2 tidak setor dan jaminannya habis, jadi
// kocok akan memasukkannya ke antrean sebelum memilih pemenang (_settleDues lalu _pickWinner). Uji 3 satu-satunya
// calon, tetap dapat giliran walau tidak membuka amplop. Tombol dan status Uji 3 harus versi calon tunggal (0a954b0),
// padahal unwonActive - deferredCount masih 2 karena Uji 2 baru masuk antrean saat kocok.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { daftarAksi } from "../src/logika/aturan.ts";
import { statusDaftarSemua } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const BATAS = 1_794_632_400n; // revealDeadline
const [K, D, X] = ["0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333"] as Address[];
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: K, size: 3, round: 2, unwonActive: 2, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: BATAS - 3600n, revealDeadline: BATAS, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [K, D, X], period: 3600n, revealWindow: 3600n, ...o,
});
const m = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 2, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

// uji C1 putaran 2: Uji Ketua sudah menang dan setor, Uji 2 tidak setor (jaminan habis di putaran 1), Uji 3 setor
const ketua = m(K, { won: true, wonRound: 1, commitRound: 1, revealedRound: 1, withheld: C });
const uji2 = m(D, { lastPaidRound: 1, commitRound: 0, missCount: 1, collateral: 0n });
const uji3 = m(X);
const C1 = [ketua, uji2, uji3];
const T = BATAS - 100n; // fase buka

test("uji C1 putaran 2: yang lain akan masuk antrean saat kocok, tombol buka amplop versi calon tunggal", () => {
  const buka = daftarAksi(g(), uji3, T, true, C1).find((a) => a.jenis === "buka")!;
  assert.equal(buka.label, "Buka amplop (tidak wajib)");
  assert.equal(buka.utama, false);
  assert.doesNotMatch(buka.akibat, /sementara anggota lain membuka/);
});

test("uji C1 putaran 2: status Uji 3 Belum buka (tidak wajib), tanpa tanda !", () => {
  assert.equal(statusDaftarSemua(g(), C1, "buka", T)[2]!.teks, "Belum buka (tidak wajib)");
});

test("yang tidak setor masih punya jaminan: tetap ikut undian cadangan, jadi bukan calon tunggal", () => {
  const masihAda = [ketua, m(D, { lastPaidRound: 1, commitRound: 0 }), uji3];
  const buka = daftarAksi(g(), uji3, T, true, masihAda).find((a) => a.jenis === "buka")!;
  assert.equal(buka.label, "Buka amplop");
  assert.match(buka.akibat, /sementara anggota lain membuka/);
  assert.equal(statusDaftarSemua(g(), masihAda, "buka", T)[2]!.teks, "! Belum buka");
});

test("antrean penuh: yang tidak setor akan dikeluarkan saat kocok, jadi juga calon tunggal", () => {
  // grup 5 anggota, kuota antrean 2 sudah terisi oleh dua anggota yang tidak ada di daftar ini; yang belum menang:
  // dua yang antre, Uji 2, dan Uji 3
  const buka = daftarAksi(g({ size: 5, deferredCount: 2, unwonActive: 4 }), uji3, T, true, C1).find((a) => a.jenis === "buka")!;
  assert.equal(buka.label, "Buka amplop (tidak wajib)");
});

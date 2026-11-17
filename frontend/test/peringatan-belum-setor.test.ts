// Temuan 1 uji C1 testnet: di fase buka, anggota yang tidak setor melihat "Tidak ada yang perlu kamu lakukan" dan
// jaminan masih utuh, padahal saat kocok jaminannya diambil. Sekarang ia diberi tahu SEBELUM kocok: berapa yang
// diambil, dari mana, sisanya, dan akibatnya pada undian (sama dengan _settleDues lalu _pickWinner di kontrak).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { aturSimbolToken } from "../src/logika/format.ts";
import { peringatanBelumSetor, statusAnggota } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

aturSimbolToken("MockQUSDC");
const C = 100_000_000n;
const BATAS = 1_794_632_400n; // revealDeadline
const [K, D, X] = ["0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333"] as Address[];
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 2n, creator: K, size: 3, round: 1, unwonActive: 3, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: BATAS - 1800n, revealDeadline: BATAS, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [K, D, X], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

// uji C1 testnet putaran 1: Uji 2 (D) tidak setor, jaminan 100
const tidakSetor = m(D, { lastPaidRound: 0, commitRound: 0 });

test("putaran 1, ada yang sudah membuka: tidak ikut undian, setoran diambil dari jaminan, sisa 0", () => {
  const p = peringatanBelumSetor(g(), [m(K, { revealedRound: 1 }), tidakSetor, m(X)], D, "buka")!;
  assert.equal(
    p.teks,
    "Kamu tidak setor di putaran 1, jadi tidak ikut undian. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). " +
      "Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, " +
      "termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai.",
  );
  assert.deepEqual(p.sisa, { jaminan: 0n, ditahan: 0n });
});

test("fase buka, belum ada yang membuka: tidak ikut undian kecuali tidak ada yang membuka sampai batas", () => {
  const p = peringatanBelumSetor(g(), [m(K), tidakSetor, m(X)], D, "buka")!;
  assert.match(p.teks, /^Kamu tidak setor di putaran 1, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop\. Saat kocok,/);
});

test("waktu buka habis dan tidak ada yang membuka: tetap ikut undian cadangan (kontrak memakai semua calon)", () => {
  const p = peringatanBelumSetor(g(), [m(K), tidakSetor, m(X)], D, "siap-dikocok")!;
  assert.match(p.teks, /^Kamu tidak setor di putaran 1, tetapi tidak ada yang membuka amplop, jadi kamu tetap ikut undian cadangan\./);
});

test("satu-satunya calon yang tidak setor: setoran diambil dari jaminan, giliran tetap miliknya", () => {
  const grup = g({ round: 3, unwonActive: 1 });
  const p = peringatanBelumSetor(
    grup,
    [m(K, { won: true, wonRound: 1, lastPaidRound: 3 }), m(D, { lastPaidRound: 2, commitRound: 2 }), m(X, { won: true, wonRound: 2, lastPaidRound: 3 })],
    D,
    "buka",
  )!;
  assert.equal(
    p.teks,
    "Kamu tidak setor di putaran 3. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). " +
      "Kamu tetap dapat giliran putaran ini karena kamu satu-satunya calon.",
  );
});

test("uji C1 putaran 2: jaminan habis, masuk antrean dengan utang dan denda", () => {
  const grup = g({ round: 2, unwonActive: 2 });
  const daftar = [
    m(K, { won: true, wonRound: 1, lastPaidRound: 2, withheld: C }),
    m(D, { missCount: 1, collateral: 0n, commitRound: 0 }),
    m(X, { lastPaidRound: 2, commitRound: 2 }),
  ];
  const p = peringatanBelumSetor(grup, daftar, D, "buka")!;
  assert.equal(
    p.teks,
    "Kamu tidak setor di putaran 2 dan jaminanmu sudah habis. Saat kocok, setoran 100 MockQUSDC menjadi utangmu, dan kamu " +
      "pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.",
  );
});

test("jaminan tidak cukup: sebagian diambil, kurangnya menjadi utang", () => {
  const grup = g({ round: 2, unwonActive: 2 });
  const daftar = [m(K, { won: true, wonRound: 1, lastPaidRound: 2 }), m(D, { collateral: 40_000_000n, commitRound: 0 }), m(X, { lastPaidRound: 2, commitRound: 2 })];
  const p = peringatanBelumSetor(grup, daftar, D, "buka")!;
  assert.match(p.teks, /Saat kocok, dari setoran 100 MockQUSDC akan diambil 40 MockQUSDC dari jaminanmu \(sisa 0 MockQUSDC\), kurangnya 60 MockQUSDC menjadi utangmu, dan kamu pindah ke antrean terakhir\./);
});

test("antrean penuh: dikeluarkan dan sisa jaminan masuk ke uang terkumpul putaran ini", () => {
  const grup = g({ round: 2, unwonActive: 2, deferredCount: 1 });
  const daftar = [m(K, { deferredRound: 1, lastPaidRound: 2 }), m(D, { collateral: 40_000_000n, commitRound: 0 }), m(X, { lastPaidRound: 2, commitRound: 2 })];
  const p = peringatanBelumSetor(grup, daftar, D, "buka")!;
  assert.equal(
    p.teks,
    "Kamu tidak setor di putaran 2 dan jaminanmu tidak cukup, sementara antrean sudah penuh. Saat kocok, kamu dikeluarkan dari grup " +
      "dan sisa jaminanmu 40 MockQUSDC masuk ke uang terkumpul putaran ini.",
  );
});

test("pemenang lama yang tidak setor: diambil dari uang ditahan, tanpa kalimat undian", () => {
  const grup = g({ round: 2, unwonActive: 2 });
  const p = peringatanBelumSetor(grup, [m(K, { won: true, wonRound: 1, commitRound: 1, withheld: C }), m(D, { lastPaidRound: 2 }), m(X, { lastPaidRound: 2 })], K, "buka")!;
  assert.equal(p.teks, "Kamu tidak setor di putaran 2. Saat kocok, setoran 100 MockQUSDC akan diambil dari uang ditahanmu (sisa 0 MockQUSDC).");
  assert.deepEqual(p.sisa, { jaminan: C, ditahan: 0n });
});

test("anggota antre yang tidak setor: utang dan denda antrean bertambah", () => {
  const grup = g({ round: 3, unwonActive: 2, deferredCount: 1 });
  const daftar = [m(K, { won: true, wonRound: 1, lastPaidRound: 3 }), m(D, { deferredRound: 2, collateral: 0n, missCount: 2 }), m(X, { lastPaidRound: 3, commitRound: 3 })];
  const p = peringatanBelumSetor(grup, daftar, D, "buka")!;
  assert.equal(p.teks, "Kamu sedang antre dan tidak setor di putaran 3. Saat kocok, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC.");
});

test("tidak ada peringatan untuk yang sudah setor, di fase setor, atau untuk yang dikeluarkan", () => {
  const daftar = [m(K), tidakSetor, m(X)];
  assert.equal(peringatanBelumSetor(g(), daftar, K, "buka"), undefined);
  assert.equal(peringatanBelumSetor(g(), daftar, D, "setor"), undefined);
  assert.equal(peringatanBelumSetor(g(), [m(K), m(D, { expelled: true, lastPaidRound: 0 }), m(X)], D, "buka"), undefined);
});

test("label di daftar anggota menggantikan Tidak menyerahkan amplop", () => {
  assert.equal(statusAnggota(g(), tidakSetor, "buka").teks, "! Tidak setor, setoran diambil dari jaminan saat kocok");
});

test("layar grup menampilkan peringatan belum setor menggantikan Tidak ada yang perlu kamu lakukan", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /peringatanBelumSetor\(grup, anggota, saya\.address, fase\)/);
  assert.match(src, /belumSetor \? null : \(/);
});

// D6: pengingat dan tombol setor menyebut "pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)"
// walau di kasus C3 akibat sebenarnya jauh lebih ringan: tetap menang putaran itu, pot berkurang, dan ada denda.
// Kalimat sekarang menyebut akibat yang pasti menurut keadaan grup.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { daftarAksi } from "../src/logika/aturan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";
import { aturZonaWaktu } from "../src/logika/format.ts";

// jam di harapan tes ini dalam WIT: zona disetel eksplisit supaya hasilnya tidak bergantung pada mesin (dua bahasa,
// tahap 3: jam aplikasi sekarang mengikuti zona perangkat)
aturZonaWaktu("Asia/Jayapura");

const C = 100_000_000n;
const A = "0x1111111111111111111111111111111111111111" as Address;
const BATAS = 1_794_632_400n; // Sabtu 14.00 WIT
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: A, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: BATAS, revealDeadline: BATAS + 1800n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [A], period: 3600n, revealWindow: 1800n, ...o,
});
const habis: Anggota = {
  address: A, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 1, revealedRound: 0,
  deferredRound: 0, missCount: 1, collateral: 0n, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n, commitment: `0x${"00".repeat(32)}`,
};
const akibat = (grup: Grup) => daftarAksi(grup, habis, BATAS - 100n).find((a) => a.jenis === "setor")!.akibat;

test("satu-satunya yang belum menang dan antrean kosong: tetap dapat giliran putaran ini (kasus C3)", () => {
  assert.equal(
    akibat(g()),
    "Jaminanmu sudah habis. Kalau belum setor sampai Sabtu 14.00 WIT, kamu masuk antrean, tetapi tetap dapat giliran " +
      "putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, " +
      "dan ada denda antrean 10 QUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.",
  );
});

test("antrean masih ada tempat: antre sampai akhir, utang, dan denda, tanpa ancaman dikeluarkan", () => {
  const teks = akibat(g({ size: 5, unwonActive: 3 }));
  assert.equal(
    teks,
    "Jaminanmu sudah habis. Kalau belum setor sampai Sabtu 14.00 WIT, kamu pindah ke antrean terakhir: tetap dapat " +
      "giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 QUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.",
  );
  assert.doesNotMatch(teks, /dikeluarkan/);
});

test("antrean sudah penuh: dikeluarkan, tanpa menyebut antrean", () => {
  assert.equal(
    akibat(g({ size: 3, unwonActive: 2, deferredCount: 1 })),
    "Jaminanmu sudah habis. Kalau belum setor sampai Sabtu 14.00 WIT, kamu dikeluarkan dari grup karena antrean sudah penuh.",
  );
});

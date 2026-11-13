// Catatan (2) prediksi grup 2: saat kocok mengambil setoran dari jaminan atau uang ditahan, anggota itu harus
// diberi tahu berapa yang diambil, dari mana, dan sisa jaminannya. Kalimat yang sama dipakai bot Telegram.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kalimatPotongan } from "../src/logika/kalimat.ts";

const C = 100_000_000n;
const fmt = (n: bigint) => `${n / 1_000_000n} MockQUSDC`;

test("diambil dari jaminan: jumlah, sumber, dan sisa jaminan", () => {
  assert.equal(
    kalimatPotongan({ putaran: 2, dariDitahan: 0n, dariJaminan: C }, C, { jaminan: 0n, ditahan: 0n }, fmt),
    "kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu." +
      " Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai.",
  );
});

test("diambil dari uang ditahan: jaminan tetap disebut", () => {
  assert.equal(
    kalimatPotongan({ putaran: 2, dariDitahan: C, dariJaminan: 0n }, C, { jaminan: C, ditahan: 0n }, fmt),
    "kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. " +
      "Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC.",
  );
});

test("diambil dari keduanya", () => {
  assert.equal(
    kalimatPotongan({ putaran: 3, dariDitahan: 40_000_000n, dariJaminan: 60_000_000n }, C, { jaminan: 40_000_000n, ditahan: 0n }, fmt),
    "kamu belum setor di putaran 3, jadi setoran 100 MockQUSDC diambil 40 MockQUSDC dari uangmu yang ditahan dan " +
      "60 MockQUSDC dari jaminanmu. Sisa jaminanmu sekarang 40 MockQUSDC, uang ditahan 0 MockQUSDC.",
  );
});

test("tidak cukup: kekurangannya menjadi utang", () => {
  assert.equal(
    kalimatPotongan({ putaran: 2, dariDitahan: 0n, dariJaminan: 30_000_000n }, C, { jaminan: 0n, ditahan: 0n }, fmt),
    "kamu belum setor di putaran 2, jadi dari setoran 100 MockQUSDC diambil 30 MockQUSDC dari jaminanmu. " +
      "Kurangnya 70 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC.",
  );
  assert.equal(
    kalimatPotongan({ putaran: 2, dariDitahan: 0n, dariJaminan: 0n }, C, undefined, fmt),
    "kamu belum setor di putaran 2, dan jaminanmu sudah habis. " +
      "Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu.",
  );
});

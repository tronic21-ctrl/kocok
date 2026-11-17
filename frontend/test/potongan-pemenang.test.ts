// Temuan simulasi kasus C2 dan C3: anggota yang tidak setor lalu menang di putaran yang sama (lewat antrean) tidak
// mendapat utang untuk kekurangan putaran itu. Kontrak tidak mencatatnya sebagai utang (_recordShortfalls melewati
// pemenang); pot putaran itu yang menjadi lebih kecil. Kalimat "menjadi utangmu" salah untuk kasus ini.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kalimatPotongan } from "../src/logika/kalimat.ts";

const C = 100_000_000n;
const fmt = (n: bigint) => `${n / 1_000_000n} MockQUSDC`;

test("tidak setor dan menang di putaran yang sama: kekurangan bukan utang, uang yang diterima pemenang berkurang", () => {
  assert.equal(
    kalimatPotongan({ putaran: 3, dariDitahan: 0n, dariJaminan: 0n, menangPutaranIni: true }, C, { jaminan: 0n, ditahan: 0n }, fmt),
    "kamu belum setor di putaran 3, dan jaminanmu sudah habis. Karena kamu pemenang putaran ini, " +
      "setoran 100 MockQUSDC tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC.",
  );
  assert.equal(
    kalimatPotongan({ putaran: 3, dariDitahan: 0n, dariJaminan: 30_000_000n, menangPutaranIni: true }, C, undefined, fmt),
    "kamu belum setor di putaran 3, jadi dari setoran 100 MockQUSDC diambil 30 MockQUSDC dari jaminanmu. Karena kamu pemenang " +
      "putaran ini, kurangnya 70 MockQUSDC tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu.",
  );
});

test("bukan pemenang putaran itu: kekurangan tetap menjadi utang", () => {
  assert.match(kalimatPotongan({ putaran: 2, dariDitahan: 0n, dariJaminan: 0n }, C, undefined, fmt), /menjadi utangmu, dipotong dari hadiahmu\.$/);
});

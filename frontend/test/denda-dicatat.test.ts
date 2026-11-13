// Temuan 12 uji testnet grup 3 (keputusan Riko): anggota yang tidak setor dan ditutup jaminan diberi tahu sejak awal
// bahwa putaran itu ikut dihitung dalam denda antrean kalau nanti ia masuk antrean. Kalau sesudah potongan jaminannya
// tepat habis (Uji 2 grup 3 putaran 1), kalimatnya menyebut jaminan sudah habis.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ATURAN_DENDA_ANTREAN, kalimatPutaranDicatat } from "../src/logika/bukubesar.ts";
import { kalimatPotongan } from "../src/logika/kalimat.ts";

const C = 100_000_000n;
const fmt = (n: bigint) => `${n / 1_000_000n} MockQUSDC`;

test("Uji 2 grup 3 putaran 1: jaminan tepat habis sesudah potongan", () => {
  assert.equal(
    kalimatPotongan({ putaran: 1, dariDitahan: 0n, dariJaminan: C }, C, { jaminan: 0n, ditahan: 0n }, fmt),
    "kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau " +
      "putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, " +
      "didenda 10% setoran (10 MockQUSDC) saat arisan selesai.",
  );
});

test("jaminan masih tersisa: putaran ini dicatat", () => {
  assert.match(
    kalimatPotongan({ putaran: 1, dariDitahan: 0n, dariJaminan: C }, C, { jaminan: C, ditahan: 0n }, fmt),
    /Sisa jaminanmu sekarang 100 MockQUSDC\. Putaran ini dicatat\. Kalau nanti jaminanmu habis dan kamu masuk antrean, .*didenda 10% setoran \(10 MockQUSDC\) saat arisan selesai\.$/,
  );
});

test("sebelum kocok jaminan belum diambil: sesudah itu jaminanmu habis", () => {
  assert.match(kalimatPutaranDicatat(C, fmt, 0n, "sebelum-kocok"), /^Sesudah itu jaminanmu habis\. Kalau putaran berikutnya tidak setor, kamu masuk antrean/);
});

test("pemenang lama, sudah antre, atau menang di putaran yang sama: tanpa kalimat dicatat", () => {
  for (const extra of [{ pernahMenang: true }, { sudahAntre: true }, { menangPutaranIni: true }]) {
    assert.doesNotMatch(kalimatPotongan({ putaran: 2, dariDitahan: 0n, dariJaminan: C, ...extra }, C, { jaminan: 0n, ditahan: 0n }, fmt), /dicatat|didenda/);
  }
});

test("aturan denda di halaman buat grup", () => {
  assert.match(ATURAN_DENDA_ANTREAN, /termasuk yang ditutup jaminan dan putaran gilirannya sendiri/);
});

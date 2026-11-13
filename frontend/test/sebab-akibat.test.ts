// Temuan 3 uji C1 testnet: "Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir..."
// membalik sebab-akibat. Jaminan yang habis adalah keadaan sekarang, jadi disebut lebih dulu, di aplikasi dan Telegram.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kalimatTidakSetor } from "../src/logika/kalimat.ts";

const C = 100_000_000n;
const konteks = { ukuranGrup: 5, belumMenang: 3, antre: 0, fmt: (x: bigint) => `${x / 1_000_000n} QUSDC` };

test("jaminan habis: keadaan sekarang di depan, baru syarat dan akibatnya", () => {
  assert.equal(
    kalimatTidakSetor({ won: false, withheld: 0n, collateral: 0n }, C, "Kalau tidak menyetor", konteks),
    "Jaminanmu sudah habis. Kalau tidak menyetor, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, " +
      "tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 QUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.",
  );
});

test("jaminan masih ada: kalimat tetap diawali syarat", () => {
  assert.equal(
    kalimatTidakSetor({ won: false, withheld: 0n, collateral: C }, C, "Kalau tidak menyetor", konteks),
    "Kalau tidak menyetor, setoran diambil dari jaminanmu.",
  );
  assert.equal(
    kalimatTidakSetor({ won: true, withheld: 0n, collateral: 0n }, C, "Kalau tidak menyetor", konteks),
    "Kalau tidak menyetor, seluruh setoran jadi utangmu, dipotong dari hadiahmu.",
  );
});

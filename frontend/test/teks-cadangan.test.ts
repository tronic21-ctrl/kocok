// Temuan 13 dan 14 uji testnet grup 3: teks cara cadangan menyebut siapa yang ikut dengan benar (yang antre tidak ikut,
// yang tidak setor tapi tertutup jaminan ikut) dan kelemahannya yang benar di jaringan mana pun (di QIE testnet
// blockhash bernilai 0, docs/bukti-blockhash.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEKS_CADANGAN_BELUM_BUKA, TEKS_UNDIAN_CADANGAN } from "../src/logika/kalimat.ts";

test("cara cadangan: peserta benar dan kelemahannya disebut", () => {
  for (const t of [TEKS_UNDIAN_CADANGAN, TEKS_CADANGAN_BELUM_BUKA]) {
    assert.match(t, /semua yang belum dapat giliran dan tidak antre, termasuk yang tidak setor tapi setorannya tertutup jaminan/);
    assert.match(t, /Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok\./);
    assert.doesNotMatch(t, /kurang acak/);
  }
  assert.match(TEKS_CADANGAN_BELUM_BUKA, /Cukup satu orang membuka amplop supaya undian benar-benar acak\.$/);
});

test("daftar anggota fase buka menyebut kenapa yang tidak setor tidak ikut", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /Sudah ada yang membuka amplop, jadi undian memakai amplop yang dibuka\./);
  assert.match(src, /\{TEKS_CADANGAN_BELUM_BUKA\}/);
  assert.doesNotMatch(src, /kurang acak dibanding amplop/);
});

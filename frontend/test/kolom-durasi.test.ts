// Temuan 15 dan 16 uji testnet grup 3: (15) tombol Buat grup saat dompet belum tersambung menyebut langkahnya,
// (16) kolom durasi yang dikosongkan kembali ke chip terakhir, dan nilai yang dikirim selalu sama dengan yang terlihat.
import { KAMUS } from "../src/bahasa/index.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { awalDurasi, chipTersorot, ketikDurasi, pilihChip } from "../src/logika/masukan.ts";

const HARI = 86_400n;

test("chip 3 hari lalu ketik 1 jam: yang dikirim 1 jam dan tidak ada chip tersorot", () => {
  const s = ketikDurasi(pilihChip(3n * HARI), "1 jam");
  assert.equal(s.nilai, 3_600n);
  assert.equal(chipTersorot(s, 3n * HARI), false);
});

test("kolom dikosongkan: kembali ke chip terakhir, chip itu tersorot lagi, dan nilainya ikut kembali", () => {
  const s = ketikDurasi(ketikDurasi(pilihChip(3n * HARI), "1 jam"), "");
  assert.equal(s.nilai, 3n * HARI);
  assert.equal(chipTersorot(s, 3n * HARI), true);
  assert.equal(chipTersorot(s, HARI), false);
});

test("isian salah: galat tampil, tidak ada chip tersorot, nilai tidak berubah", () => {
  const s = ketikDurasi(pilihChip(HARI), "1");
  assert.ok(s.galat);
  assert.equal(chipTersorot(s, HARI), false);
  assert.equal(s.nilai, HARI);
  const pulih = ketikDurasi(s, "");
  assert.equal(pulih.galat, undefined);
  assert.equal(chipTersorot(pulih, HARI), true);
});

test("nilai awal grup tersorot sejak awal", () => {
  assert.equal(chipTersorot(awalDurasi(3n * HARI), 3n * HARI), true);
});

test("halaman buat grup memakai logika kolom durasi dan label tombol tanpa dompet", () => {
  const src = readFileSync(new URL("../src/ui/BuatGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /aria-pressed=\{chipTersorot\(isian, p\)\}/);
  // teks pindah ke kamus (dua bahasa): teks Indonesianya dicek di kamus, layarnya memakai kunci yang benar
  assert.match(src, /dompet \? t\.tombol : t\.tombolSambung/);
  assert.equal(KAMUS.id.ui.buat.tombol, "Buat grup");
  assert.equal(KAMUS.id.ui.buat.tombolSambung, "Sambung dompet lalu buat grup");
});

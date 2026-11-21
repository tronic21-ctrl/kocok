// Uji pratinjau desain di HP 360 px, halaman Buat grup: lama arisan pindah dari kotak Perhatian ke daftar "Periksa
// sekali lagi" dengan arti "jeda sebelum kocok" yang dijelaskan, placeholder kolom Lainnya tidak terpotong, dan setiap
// kolom angka memunculkan keyboard angka, kecuali kolom lama waktu yang butuh huruf untuk satuannya.
import { KAMUS } from "../src/bahasa/index.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kalimatLamaGrup, periksaGrup } from "../src/logika/aturan.ts";
import { DESIMAL } from "../src/logika/format.ts";
import { bacaAngka, bacaDurasi } from "../src/logika/masukan.ts";

const C = 100_000_000n;
const batas = { minPeriod: 3600n, minRevealWindow: 1800n, minCoverageBps: 5000 };
const baik = { size: 5, contribution: C, minCollateral: C, period: 3n * 86_400n, revealWindow: 86_400n, feeBps: 100, coverageBps: 10_000 };
const SRC = readFileSync(new URL("../src/ui/BuatGrup.tsx", import.meta.url), "utf8");

test("lama arisan: dihitung sejak grup penuh, dan jeda sampai Kocok ditekan dijelaskan dengan bahasa awam", () => {
  const k = kalimatLamaGrup(baik);
  assert.match(k, /^Lama arisan sekitar 20 hari \(5 putaran\), dihitung sejak grup penuh\. /);
  assert.match(k, /putaran berikutnya baru mulai saat ada yang menekan Kocok/);
  assert.doesNotMatch(k, /jeda sebelum kocok/);
  const h = periksaGrup(baik, batas);
  assert.equal(h.lamaArisan, k, "periksaGrup memakai kalimat yang sama");
  assert.ok(!h.peringatan.includes(k), "lama arisan bukan peringatan");
});

test("layar Buat grup: lama arisan di daftar Periksa sekali lagi, bukan di kotak Perhatian", () => {
  assert.match(SRC, /\[\.\.\.ringkasanGrup\(input\), hasil\.lamaArisan\]/);
  assert.doesNotMatch(SRC, /peringatan\.filter/, "layar tidak perlu menyaring lagi");
});

test("kolom lama waktu: placeholder pendek, contoh lengkap di teks bantuan, keyboard huruf", () => {
  // teks pindah ke kamus (dua bahasa): teks Indonesianya dicek di kamus, layarnya memakai kunci yang benar
  assert.equal(KAMUS.id.ui.buat.lainnya, "Lainnya, misal 2 hari");
  assert.equal(KAMUS.id.ui.buat.lainnyaBantuan, "Lainnya: tulis angka dan satuan, misalnya 2 hari, 1 jam, atau 30 menit.");
  assert.match(SRC, /placeholder=\{t\.lainnya\}/);
  assert.match(SRC, /<small>\{t\.lainnyaBantuan\}<\/small>/);
  const kolom = /<input\s+type="text"\s+placeholder=\{t\.lainnya\}[\s\S]*?\/>/.exec(SRC)![0];
  assert.doesNotMatch(kolom, /inputMode/, "satuan hari, jam, menit harus bisa diketik");
  assert.equal(bacaDurasi("2 hari").ok, true);
});

test("kolom angka: numeric untuk jumlah anggota, decimal untuk setoran, jaminan, upah, dan jaminan pemenang", () => {
  const kolom = (nilai: string) => new RegExp(`inputMode="(\\w+)"[^>]*value=\\{${nilai}\\}|inputMode="(\\w+)"[\\s\\S]{0,300}?value=\\{${nilai}\\}`).exec(SRC);
  const mode = (nilai: string) => {
    const m = kolom(nilai);
    return m?.[1] ?? m?.[2];
  };
  assert.equal(mode("size"), "numeric");
  for (const n of ["setoran", "jaminan", "fee", "coverage"]) assert.equal(mode(n), "decimal", n);
  // format Indonesia tetap diterima: titik ribuan, koma desimal
  const seribu = bacaAngka("1.000", DESIMAL);
  const desimal = bacaAngka("100,5", DESIMAL);
  assert.ok(seribu.ok && seribu.nilai === 1_000_000_000n);
  assert.ok(desimal.ok && desimal.nilai === 100_500_000n);
});

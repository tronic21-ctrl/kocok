// Dua bahasa, tahap 1: satu fungsi format angka (format.ts angka) dan satu fungsi baca angka (masukan.ts bacaAngka)
// per bahasa. Nilai uang tetap bigint satuan terkecil (6 desimal). Format lalu baca kembali harus menghasilkan nilai
// yang sama, di kedua bahasa. Isian formulir yang sudah terisi tidak boleh berubah nilai saat bahasa diganti.
import { test } from "node:test";
import assert from "node:assert/strict";
import { aturBahasa, bahasaAktif, bahasaTersimpan, KUNCI_BAHASA, simpanBahasa, type Bahasa } from "../src/bahasa/index.ts";
import { angka, bacaJumlah, DESIMAL, durasi, qusdc, aturSimbolToken } from "../src/logika/format.ts";
import { alihBahasaAngka, alihBahasaDurasi, bacaAngka, bacaDurasi, isianDalam, ketikDurasi, awalDurasi } from "../src/logika/masukan.ts";

const J = 1_000_000n;
const nilai = (teks: string, desimal: number, b: Bahasa) => {
  const h = bacaAngka(teks, desimal, b);
  assert.ok(h.ok, `${b} "${teks}" seharusnya terbaca: ${h.ok ? "" : h.pesan}`);
  return h.nilai;
};

test("bahasa bawaan Indonesia: format dan baca tanpa argumen bahasa sama dengan sebelumnya", () => {
  assert.equal(bahasaAktif(), "id");
  assert.equal(angka(1_000n), "1.000");
  assert.equal(angka(1_005_000_000n, 6), "1.005");
  assert.equal(qusdc(100_500_000n).replace(/ \S+$/, ""), "100,5");
  assert.equal(bacaJumlah("1.000"), 1_000n * J);
});

test("format: pemisah ribuan dan desimal ikut bahasa", () => {
  assert.equal(angka(1_000n, 0, 2, "id"), "1.000");
  assert.equal(angka(1_000n, 0, 2, "en"), "1,000");
  assert.equal(angka(100_500_000n, 6, 2, "id"), "100,5");
  assert.equal(angka(100_500_000n, 6, 2, "en"), "100.5");
  assert.equal(angka(1_234_567_891_234n, 6, 6, "id"), "1.234.567,891234");
  assert.equal(angka(1_234_567_891_234n, 6, 6, "en"), "1,234,567.891234");
  assert.equal(angka(-20_000_000n, 6, 2, "en"), "-20");
  assert.equal(angka(1n, 6, 6, "en"), "0.000001");
});

test("format lalu baca kembali: nilai sama di kedua bahasa, termasuk 6 desimal", () => {
  const contoh = [0n, 1n, 999n, 1_000n * J, 100_500_000n, 1_000_000_001n, 123_456_789_012_345n, 1_000_000n * J + 1n];
  for (const b of ["id", "en"] as const) {
    for (const v of contoh) {
      const teks = angka(v, DESIMAL, DESIMAL, b);
      assert.equal(nilai(teks, DESIMAL, b), v, `${b} ${v} -> "${teks}"`);
    }
  }
});

test("baca: 1.000 / 1,000 dan 100,5 / 100.5 bernilai sama di bahasanya masing-masing", () => {
  assert.equal(nilai("1.000", DESIMAL, "id"), 1_000n * J);
  assert.equal(nilai("1,000", DESIMAL, "en"), 1_000n * J);
  assert.equal(nilai("100,5", DESIMAL, "id"), 100_500_000n);
  assert.equal(nilai("100.5", DESIMAL, "en"), 100_500_000n);
  assert.equal(nilai("1.000,123456", DESIMAL, "id"), nilai("1,000.123456", DESIMAL, "en"));
  assert.equal(nilai("0,5", 2, "id"), 50n);
  assert.equal(nilai("0.5", 2, "en"), 50n);
});

test("baca: isian tidak valid ditolak dengan pesan dalam bahasanya, tidak pernah ditebak", () => {
  const salah = (teks: string, desimal: number, b: Bahasa) => {
    const h = bacaAngka(teks, desimal, b);
    assert.equal(h.ok, false, `${b} "${teks}" seharusnya ditolak`);
    return h.ok ? "" : h.pesan;
  };
  // gaya bahasa lain tidak diam-diam terbaca dengan nilai lain
  assert.match(salah("100.5", DESIMAL, "id"), /^Tulis 100,5 untuk desimal/);
  assert.match(salah("100,5", DESIMAL, "en"), /^Write 100\.5 for decimals/);
  assert.match(salah("1.00", DESIMAL, "id"), /Tulis 1,00/);
  assert.match(salah("1,00", DESIMAL, "en"), /Write 1\.00/);
  for (const b of ["id", "en"] as const) {
    salah("", DESIMAL, b);
    salah("-5", DESIMAL, b);
    salah("abc", DESIMAL, b);
    salah("1.0.0", DESIMAL, b);
    salah("1,0,0", DESIMAL, b);
    salah("12 34", DESIMAL, b);
  }
  assert.equal(salah("0,1234567", DESIMAL, "id"), "Paling banyak 6 angka di belakang koma.");
  assert.equal(salah("0.1234567", DESIMAL, "en"), "At most 6 digits after the decimal point.");
  assert.equal(salah("1,5", 0, "id"), "Tulis angka bulat, tanpa koma.");
  assert.equal(salah("1.5", 0, "en"), "Write a whole number, without a decimal point.");
  assert.equal(salah("", DESIMAL, "en"), "Enter a number first.");
  assert.equal(salah("-5", DESIMAL, "en"), "The number can't be negative.");
  // "1,000" di Indonesia adalah 1 koma 000, bukan seribu; "1.000" di Inggris adalah 1 titik 000
  assert.equal(nilai("1,000", DESIMAL, "id"), 1n * J);
  assert.equal(nilai("1.000", DESIMAL, "en"), 1n * J);
});

test("lama waktu: angka dan satuan ikut bahasa", () => {
  const detik = (teks: string, b: Bahasa) => {
    const h = bacaDurasi(teks, b);
    assert.ok(h.ok, `${b} "${teks}": ${h.ok ? "" : h.pesan}`);
    return h.detik;
  };
  assert.equal(detik("1,5 jam", "id"), 5_400n);
  assert.equal(detik("1.5 hours", "en"), 5_400n);
  assert.equal(detik("2 days", "en"), 172_800n);
  assert.equal(detik("1 day", "en"), 86_400n);
  assert.equal(detik("30min", "en"), 1_800n);
  assert.equal(detik("90 mnt", "id"), 5_400n);
  const h = bacaDurasi("2", "en");
  assert.equal(h.ok, false);
  assert.equal(h.ok ? "" : h.pesan, "Minutes, hours, or days? Write for example 2 hours or 2 days.");
  assert.equal(bacaDurasi("2 hari", "en").ok, false, "satuan Indonesia tidak diterima di bahasa Inggris");
  assert.equal(bacaDurasi("1.5 jam", "id").ok, false);
  aturBahasa("en");
  try {
    assert.equal(durasi(90_000), "1 day 1 hour");
    assert.equal(durasi(172_800), "2 days");
    assert.equal(durasi(1_800), "30 minutes");
    assert.equal(durasi(10), "less than 1 minute");
    assert.equal(ketikDurasi(awalDurasi(3_600n), "2 hours").nilai, 7_200n);
  } finally {
    aturBahasa("id");
  }
  assert.equal(durasi(90_000), "1 hari 1 jam");
});

test("jebakan: isian Buat grup yang sudah terisi tetap bernilai sama saat bahasa diganti", () => {
  // nilai disimpan bersama bahasa saat diketik, lalu ditulis ulang dalam format bahasa yang tampil
  const kolom = [
    { teks: "1.000", desimal: DESIMAL, en: "1,000" },
    { teks: "100,5", desimal: DESIMAL, en: "100.5" },
    { teks: "1.234.567,891234", desimal: DESIMAL, en: "1,234,567.891234" },
    { teks: "100,50", desimal: DESIMAL, en: "100.50" },
    { teks: "0,5", desimal: 2, en: "0.5" },
    { teks: "5", desimal: 0, en: "5" },
  ];
  for (const k of kolom) {
    const isian = { teks: k.teks, bahasa: "id" as const };
    const tampilEn = isianDalam(isian, "en", k.desimal);
    assert.equal(tampilEn, k.en);
    // teks yang tampil dibaca dengan aturan bahasa yang tampil, nilainya sama dengan yang diketik
    assert.equal(nilai(tampilEn, k.desimal, "en"), nilai(k.teks, k.desimal, "id"), k.teks);
    // kembali ke Indonesia: teks semula
    assert.equal(isianDalam(isian, "id", k.desimal), k.teks);
    // arah sebaliknya
    assert.equal(alihBahasaAngka(k.en, k.desimal, "en", "id"), k.teks);
  }
  // yang dilarang: teks lama dibaca ulang dengan aturan bahasa baru. "1.000" (seribu) akan terbaca 1 di bahasa Inggris.
  assert.notEqual(nilai("1.000", DESIMAL, "en"), nilai("1.000", DESIMAL, "id"));
  // isian kosong atau salah tidak diubah
  assert.equal(isianDalam({ teks: "", bahasa: "id" }, "en", DESIMAL), "");
  assert.equal(isianDalam({ teks: "abc", bahasa: "id" }, "en", 0), "abc");
  // lama waktu "Lainnya"
  assert.equal(alihBahasaDurasi("1,5 jam", "id", "en"), "1.5 hours");
  assert.equal(alihBahasaDurasi("1 hari", "id", "en"), "1 day");
  assert.equal(alihBahasaDurasi("90mnt", "id", "en"), "90 minutes");
  assert.equal(alihBahasaDurasi("2 days", "en", "id"), "2 hari");
  assert.equal(isianDalam({ teks: "1,5 jam", bahasa: "id" }, "en"), "1.5 hours");
  const durasiId = bacaDurasi("1,5 jam", "id");
  const durasiEn = bacaDurasi(alihBahasaDurasi("1,5 jam", "id", "en"), "en");
  assert.deepEqual(durasiEn, durasiId);
  assert.equal(alihBahasaDurasi("2 minggu", "id", "en"), "2 minggu", "isian yang tidak terbaca dibiarkan");
});

test("pilihan bahasa tersimpan di perangkat; tanpa pilihan, atau kalau localStorage gagal, kembali ke Indonesia", () => {
  const g = globalThis as { localStorage?: unknown };
  const asli = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    const isi = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: { getItem: (k: string) => isi.get(k) ?? null, setItem: (k: string, v: string) => void isi.set(k, v) },
    });
    assert.equal(bahasaTersimpan(), "id");
    simpanBahasa("en");
    assert.equal(isi.get(KUNCI_BAHASA), "en");
    assert.equal(bahasaTersimpan(), "en");
    isi.set(KUNCI_BAHASA, "fr");
    assert.equal(bahasaTersimpan(), "id", "nilai asing diabaikan");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("diblokir");
      },
    });
    assert.equal(bahasaTersimpan(), "id");
    assert.doesNotThrow(() => simpanBahasa("en"));
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: undefined });
    assert.equal(g.localStorage, undefined);
    assert.equal(bahasaTersimpan(), "id");
  } finally {
    if (asli) Object.defineProperty(globalThis, "localStorage", asli);
    else delete g.localStorage;
  }
});

aturSimbolToken("MockQUSDC");

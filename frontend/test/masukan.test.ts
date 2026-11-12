// Parser angka masukan: titik ribuan, koma desimal, titik hanya sah kalau diikuti tepat 3 angka.
// File parser yang sama dipakai bot Telegram (agent/test/masukan.test.ts menguji jalur bot).
import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaAngka } from "../src/logika/masukan.ts";
import { ringkasanGrup } from "../src/logika/aturan.ts";
import { aturSimbolToken, bacaJumlah } from "../src/logika/format.ts";

const nilai = (teks: string, desimal: number) => {
  const h = bacaAngka(teks, desimal);
  assert.ok(h.ok, `${teks} seharusnya diterima, pesan: ${h.ok ? "" : h.pesan}`);
  return h.nilai;
};
const pesan = (teks: string, desimal: number) => {
  const h = bacaAngka(teks, desimal);
  assert.ok(!h.ok, `${teks} seharusnya ditolak`);
  return h.pesan;
};

test("diterima: 1.000, 1.000,5, 100,5, dan bentuk wajar lainnya", () => {
  assert.equal(nilai("1.000", 6), 1_000_000_000n);
  assert.equal(nilai("1.000,5", 6), 1_000_500_000n);
  assert.equal(nilai("100,5", 6), 100_500_000n);
  assert.equal(nilai("100", 6), 100_000_000n);
  assert.equal(nilai("1000", 6), 1_000_000_000n, "tanpa titik ribuan juga boleh");
  assert.equal(nilai("1.234.567,123456", 6), 1_234_567_123_456n);
  assert.equal(nilai("0,5", 2), 50n, "persen 0,5 = 50 basis poin");
  assert.equal(nilai(" 5 ", 0), 5n, "spasi di pinggir diabaikan");
});

test("ditolak: 100.5 dan 1.00 dengan saran memakai koma", () => {
  assert.equal(pesan("100.5", 6), "Tulis 100,5 untuk desimal. Titik hanya untuk ribuan, misalnya 1.000.");
  assert.equal(pesan("1.00", 6), "Tulis 1,00 untuk desimal. Titik hanya untuk ribuan, misalnya 1.000.");
  assert.match(pesan("1.0000", 6), /Tulis 1,0000/);
});

test("ditolak: lebih dari 6 desimal", () => {
  assert.equal(pesan("1,1234567", 6), "Paling banyak 6 angka di belakang koma.");
  assert.equal(nilai("1,123456", 6), 1_123_456n, "tepat 6 desimal masih boleh");
});

test("ditolak: bentuk lain yang membingungkan, dengan pesan bahasa awam", () => {
  for (const t of ["1,000.5", "1.000.5", "10.00.000", ",5", "5,", "1 000", "abc", "1e3", "0x10", "+5", "١٢٣"]) {
    assert.match(pesan(t, 6), /Angka belum benar|Tulis/, t);
  }
  assert.equal(pesan("", 6), "Isi angkanya dulu.");
  assert.equal(pesan("-5", 6), "Angka tidak boleh minus.");
  assert.equal(pesan("5,5", 0), "Tulis angka bulat, tanpa koma.");
  assert.equal(pesan("5.5", 0), "Tulis angka bulat, tanpa titik atau koma.");
});

test("bacaJumlah memakai parser yang sama", () => {
  assert.equal(bacaJumlah("1.000"), 1_000_000_000n);
  assert.equal(bacaJumlah("100.5"), undefined, "dulu terbaca 1.005, sekarang ditolak");
  assert.equal(bacaJumlah("1,1234567"), undefined);
});

test("ringkasan Buat grup dalam kalimat, angka persis tanpa dipotong", () => {
  aturSimbolToken("MockQUSDC");
  const k = ringkasanGrup({
    size: 5,
    contribution: 1_000_000_000n,
    minCollateral: 1_500_250_000n,
    period: 3n * 86_400n,
    revealWindow: 86_400n,
    feeBps: 50,
    coverageBps: 10_000,
  });
  assert.deepEqual(k, [
    "5 anggota, 5 putaran. Setiap putaran satu orang dapat giliran.",
    "Setoran 1.000 MockQUSDC per putaran.",
    "Jaminan 1.500,25 MockQUSDC per anggota, dititipkan saat gabung.",
    "Kalau semua setor, uang terkumpul 5.000 MockQUSDC per putaran, dipotong upah kocok 0,5% (25 MockQUSDC).",
    "Waktu setor 3 hari, lalu waktu buka amplop 1 hari, setiap putaran.",
    "Jaminan untuk pemenang 100% dari sisa setorannya.",
  ]);
  const presisi = ringkasanGrup({ size: 3, contribution: 100_123_456n, minCollateral: 100_123_456n, period: 3_600n, revealWindow: 1_800n, feeBps: 0, coverageBps: 10_000 });
  assert.equal(presisi[1], "Setoran 100,123456 MockQUSDC per putaran.", "6 desimal tampil semua, tidak dipotong jadi 100,12");
  aturSimbolToken("QUSDC");
});

// Temuan 8 uji C1 testnet: kolom durasi "Lainnya" menganggap angka tanpa satuan sebagai jam, padahal tombol pilihannya
// dalam hari. Sekarang aplikasi bertanya satuannya, tidak menebak.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaDurasi } from "../src/logika/masukan.ts";

test("angka tanpa satuan ditolak dengan pertanyaan satuannya", () => {
  for (const t of ["1", "2", "0,5"]) {
    const h = bacaDurasi(t);
    assert.ok(!h.ok, `${t} seharusnya ditanya satuannya`);
    assert.equal(h.pesan, `Satuannya menit, jam, atau hari? Tulis misalnya ${t} jam atau ${t} hari.`);
  }
});

// Temuan 1 uji testnet grup 3: status panjang ("! Tidak setor, setoran diambil dari jaminan saat kocok") membuat kolom
// nama terjepit, alamat 0x01C8...7752 patah satu huruf per baris, dan status keluar dari kartu. Sekarang alamat pendek
// tidak boleh patah, dan status panjang turun ke baris kedua di bawah nama. Tata letak betulan di Chrome selebar 360 px
// diukur di test/tampilan/baris-anggota-360.tampilan.ts (npm run test:tampilan).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STATUS_PENDEK_MAKS, statusDiBawah } from "../src/logika/tampilan.ts";
import { PENDEK, TERPANJANG } from "./data/status-anggota.ts";

test("status pendek tetap di kanan, status panjang turun ke bawah nama", () => {
  for (const s of PENDEK) assert.equal(statusDiBawah(s), false, s);
  for (const s of ["! Tidak setor, setoran diambil dari jaminan saat kocok", TERPANJANG, "Sudah setor (giliran putaran 1)", "! Masuk antrean saat kocok (jaminan tidak cukup)"]) {
    assert.equal(statusDiBawah(s), true, s);
  }
  assert.equal(STATUS_PENDEK_MAKS, 14);
});

test("komponen baris anggota memakai aturan yang sama dan alamat pendek yang tidak patah", () => {
  const src = readFileSync(new URL("../src/ui/komponen.tsx", import.meta.url), "utf8");
  assert.match(src, /statusDiBawah\(status\.teks\)/);
  assert.match(src, /className="alamat-pendek"/);
  const css = readFileSync(new URL("../src/ui/styles.css", import.meta.url), "utf8");
  assert.match(css, /\.alamat-pendek \{[^}]*white-space: nowrap/);
});

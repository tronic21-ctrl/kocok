// Temuan 1 uji testnet grup 3: status panjang ("! Tidak setor, setoran diambil dari jaminan saat kocok") membuat kolom
// nama terjepit, alamat 0x01C8...7752 patah satu huruf per baris, dan status keluar dari kartu. Sekarang alamat pendek
// tidak boleh patah. Sejak uji pratinjau desain (poin C), status apa pun panjangnya selalu satu kolom di bawah nama dan
// alamat, tidak pernah di kanan. Tata letak betulan di Chrome selebar 360 px diukur di
// test/tampilan/baris-anggota-360.tampilan.ts dan test/tampilan/layar-aplikasi-360.tampilan.ts (npm run test:tampilan).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("komponen baris anggota: status selalu di bawah nama, dan alamat pendek yang tidak patah", () => {
  const src = readFileSync(new URL("../src/ui/komponen.tsx", import.meta.url), "utf8");
  const baris = src.slice(src.indexOf("export function BarisAnggota"));
  assert.match(baris, /\{status && <Status status=\{status\} kelas="status-bawah" \/>\}/);
  assert.doesNotMatch(baris, /kelas="kanan"/, "status anggota tidak boleh di kanan nama");
  assert.doesNotMatch(src, /statusDiBawah/);
  assert.match(src, /className="alamat-pendek"/);
  const css = readFileSync(new URL("../src/ui/styles.css", import.meta.url), "utf8");
  assert.match(css, /\.alamat-pendek \{[^}]*white-space: nowrap/);
});

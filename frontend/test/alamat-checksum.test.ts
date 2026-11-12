// Temuan 7 uji testnet grup 3: alamat kadang huruf kecil (0x01c8...7752 dan 0x4143...cba7 di kalimat denda, karena buku
// besar menyimpan alamat huruf kecil) kadang campuran (0x01C8...7752 di daftar anggota). Sekarang selalu checksum.
import { test } from "node:test";
import assert from "node:assert/strict";
import { singkatAlamat } from "../src/logika/format.ts";

test("alamat singkat selalu format checksum, dari huruf kecil maupun checksum", () => {
  assert.equal(singkatAlamat("0x01c8ab2de68ab9a519f5754bee74e82199827752"), "0x01C8...7752");
  assert.equal(singkatAlamat("0x414378194b3f5182e6565637412556cbe7b2cba7"), "0x4143...cbA7");
  assert.equal(singkatAlamat("0x01C8Ab2dE68AB9A519F5754bEe74E82199827752"), "0x01C8...7752");
});

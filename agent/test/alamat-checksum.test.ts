// Temuan 7 uji testnet grup 3: kalimat denda di Telegram menulis alamat huruf kecil (0x4143...cba7), padahal aplikasi
// menulis checksum. Sekarang bot juga checksum.
import { test } from "node:test";
import assert from "node:assert/strict";
import { singkat } from "../src/pengingat/jadwal.ts";

test("alamat singkat di pesan bot memakai checksum", () => {
  assert.equal(singkat("0x414378194b3f5182e6565637412556cbe7b2cba7"), "0x4143...cbA7");
  assert.equal(singkat("0x01c8ab2de68ab9a519f5754bee74e82199827752"), "0x01C8...7752");
  assert.equal(singkat("bukan alamat"), "bukan alamat");
});

// Skrip simulasi dan helper anvil tidak boleh menulis private key apa pun, termasuk kunci bawaan anvil.
// Akun anvil dipakai lewat eth_accounts dan mode unlocked, sama dengan script/demo-anvil.sh.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const FOLDER = [new URL("../simulasi/", import.meta.url), new URL("../../agent/test/helpers/", import.meta.url)];
const TERLARANG: [RegExp, string][] = [
  [/0x(?!0{64})[0-9a-fA-F]{64}(?![0-9a-fA-F])/, "angka heksadesimal 64 digit (bentuk private key)"],
  [/privateKeyToAccount|mnemonicToAccount|hdKeyToAccount/, "akun dari private key atau mnemonic"],
  [/--private-key|--mnemonic/, "private key lewat argumen"],
  [/test test test test/, "mnemonic bawaan anvil"],
];

test("skrip simulasi dan helper anvil tidak menulis private key", () => {
  let diperiksa = 0;
  for (const folder of FOLDER) {
    for (const nama of readdirSync(folder).filter((f) => f.endsWith(".ts"))) {
      const isi = readFileSync(new URL(nama, folder), "utf8");
      diperiksa++;
      for (const [pola, arti] of TERLARANG) assert.doesNotMatch(isi, pola, `${folder.pathname}${nama}: ${arti}`);
    }
  }
  assert.ok(diperiksa >= 2, "file simulasi dan helper ikut diperiksa");
});

test("akun anvil diambil lewat eth_accounts dan transaksi memakai mode unlocked", () => {
  const helper = readFileSync(new URL("../../agent/test/helpers/anvil.ts", import.meta.url), "utf8");
  assert.match(helper, /eth_accounts/);
  assert.match(helper, /"--unlocked"/);
});

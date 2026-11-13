// Temuan 11 uji testnet grup 3: balasan bot yang gagal karena jaringan sesaat dicoba ulang, bukan langsung hilang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cobaUlang, JEDA_ULANG_MS } from "../src/ulang.ts";

const tanpaTidur = async () => {};

test("gagal dua kali lalu berhasil: balasan tetap terkirim, dengan jeda di antaranya", async () => {
  let coba = 0;
  const jeda: number[] = [];
  const hasil = await cobaUlang(async () => {
    if (++coba < 3) throw new TypeError("fetch failed");
    return "terkirim";
  }, JEDA_ULANG_MS, async (ms) => void jeda.push(ms));
  assert.equal(hasil, "terkirim");
  assert.equal(coba, 3);
  assert.deepEqual(jeda, [2_000, 5_000]);
});

test("tetap gagal sesudah semua percobaan: galat diteruskan (risiko terbuka, dicatat di README)", async () => {
  let coba = 0;
  await assert.rejects(cobaUlang(async () => { coba++; throw new TypeError("fetch failed"); }, [1, 1], tanpaTidur), /fetch failed/);
  assert.equal(coba, 3);
});

test("layanan memakai coba ulang untuk balasan bot", () => {
  assert.match(readFileSync(new URL("../src/layanan.ts", import.meta.url), "utf8"), /reply: \(chat, teks\) => cobaUlang\(\(\) => telegram\.sendMessage\(chat, teks\)\)/);
});

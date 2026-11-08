// Tombol Buka bot membawa alamat lewat parameter start Telegram, dan alamat aplikasi di pengingat bot sama
// dengan situs resmi frontend.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SITUS_RESMI_TESTNET } from "../src/config.ts";
import { BOT_TELEGRAM, tautanBukaBot } from "../src/logika/situs.ts";
import { loadConfig } from "../../agent/src/config.ts";

test("tautan Buka bot membawa alamat dan memenuhi aturan parameter start Telegram", () => {
  const alamat = "0x1111111111111111111111111111111111111111";
  const url = tautanBukaBot(alamat);
  assert.equal(url, `https://t.me/${BOT_TELEGRAM}?start=tautkan_${alamat}`);
  const start = new URL(url).searchParams.get("start")!;
  assert.match(start, /^[A-Za-z0-9_-]{1,64}$/);
  assert.throws(() => tautanBukaBot("0x123"));
  assert.throws(() => tautanBukaBot(`${alamat}&start=lain`));
});

test("tautan grup di pengingat bot menuju situs resmi yang sama dengan frontend", () => {
  assert.equal(loadConfig({ network: "testnet" }).appUrl, `https://${SITUS_RESMI_TESTNET}`);
});

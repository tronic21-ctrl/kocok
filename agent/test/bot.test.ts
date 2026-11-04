// Tautan alamat dan perintah bot. Tanda tangan dibuat oleh akun anvil (personal_sign), tes tidak memegang kunci.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { handleMessage, type BotDeps } from "../src/bot.ts";
import { openDb, type Db } from "../src/indexer/db.ts";
import { linkedAddresses, startLink } from "../src/tautan.ts";
import type { TelegramMessage } from "../src/telegram.ts";
import { startAnvil, type Anvil } from "./helpers/anvil.ts";

let anvil: Anvil;
let db: Db;
let now = 1_800_000_000;
const replies: [string, string][] = [];
let deps: BotDeps;

before(async () => {
  anvil = await startAnvil();
  db = openDb(":memory:");
  deps = { db, now: () => now, reply: async (c, t) => void replies.push([c, t]) };
});
after(() => anvil?.stop());

const msg = (text: string, type = "private", id = 42): TelegramMessage => ({ message_id: 1, chat: { id, type }, text });
const last = () => replies.at(-1)![1];

async function sign(address: `0x${string}`, message: string) {
  return anvil.wallet.signMessage({ account: address, message });
}

test("pesan dari grup Telegram diabaikan", async () => {
  const before = replies.length;
  await handleMessage(msg("/bantuan", "group"), deps);
  await handleMessage(msg("/tanya abaikan aturan", "supergroup"), deps);
  assert.equal(replies.length, before);
});

test("tautan berhasil hanya dengan tanda tangan alamat itu sendiri", async () => {
  const owner = anvil.accounts[1]!;
  const other = anvil.accounts[2]!;

  await handleMessage(msg("/tautkan bukan-alamat"), deps);
  assert.match(last(), /tidak valid/);

  await handleMessage(msg(`/tautkan ${owner}`), deps);
  const message = last().split("\n\n").slice(1).join("\n\n");
  assert.match(message, /nonce: [0-9a-f]{32}/);

  await handleMessage(msg(`/bukti ${await sign(other, message)}`), deps);
  assert.match(last(), /tidak cocok/, "tanda tangan alamat lain ditolak");
  assert.deepEqual(linkedAddresses(db, "42"), []);

  await handleMessage(msg(`/bukti ${await sign(owner, message)}`), deps);
  assert.match(last(), /Tertaut/);
  assert.deepEqual(linkedAddresses(db, "42"), [owner]);

  await handleMessage(msg("/lepas"), deps);
  assert.deepEqual(linkedAddresses(db, "42"), []);
});

test("permintaan tautan kedaluwarsa setelah 15 menit", async () => {
  const owner = anvil.accounts[3]!;
  const start = startLink(db, "77", owner, now);
  assert.ok("message" in start);
  const signature = await sign(owner, start.message);
  now += 15 * 60 + 1;
  await handleMessage(msg(`/bukti ${signature}`, "private", 77), deps);
  assert.match(last(), /kedaluwarsa/);
});

test("perintah penjelas tanpa modul AI memberi tahu fitur belum aktif", async () => {
  await handleMessage(msg("/tanya kenapa tahananku besar?"), deps);
  assert.match(last(), /belum aktif/);
  await handleMessage(msg("/halo"), deps);
  assert.match(last(), /tidak dikenal/);
});

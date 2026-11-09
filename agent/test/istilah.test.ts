// Catatan (7) prediksi grup 2: satu istilah "Uang ditahan" di aplikasi dan Telegram, bukan "Tahanan".
import { test } from "node:test";
import assert from "node:assert/strict";
import { handleMessage, type BotDeps } from "../src/bot.ts";
import { openDb } from "../src/indexer/db.ts";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { ATURAN } from "../src/penjelas/fakta.ts";
import { memberSummary } from "../src/ringkasan.ts";

const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
};
const m: MemberRow = {
  groupId: 1, address: "0xA", position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 2, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "100000000", claimable: "197000000",
  debt: "0", credit: "0", updatedBlock: 1,
};

test("/status memakai istilah Uang ditahan", () => {
  const teks = memberSummary(g, m);
  assert.match(teks, /\n- Uang ditahan: 100 QUSDC\n/);
  assert.doesNotMatch(teks, /tahanan/i);
});

test("aturan untuk penjelas AI memakai istilah uang ditahan dan meminta AI memakainya", () => {
  // satu-satunya kata "tahanan" yang boleh ada adalah di instruksi agar AI tidak memakainya
  assert.doesNotMatch(ATURAN.replace('Sebut "uang ditahan", bukan "tahanan".', ""), /tahanan/i);
  assert.match(ATURAN, /uang ditahan/);
  assert.match(ATURAN, /Sebut "uang ditahan", bukan "tahanan"\./);
});

test("contoh /tanya di bot tidak memakai istilah lama", async () => {
  const balasan: string[] = [];
  const deps: BotDeps = { db: openDb(":memory:"), now: () => 0, reply: async (_c, t) => void balasan.push(t), explain: async () => "x" };
  await handleMessage({ message_id: 1, chat: { id: 1, type: "private" }, text: "/tanya" } as never, deps);
  assert.doesNotMatch(balasan[0]!, /tahanan/i);
  assert.match(balasan[0]!, /uang ditahan/);
});

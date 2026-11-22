// Format angka dan simbol token di pesan Telegram harus sama dengan frontend: titik ribuan, koma desimal,
// dan "MockQUSDC" di testnet. Simbol diatur lewat aturSimbolToken, seperti yang dilakukan layanan.ts saat mulai.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.ts";
import { angka, aturSimbolToken, persen, qusdc, simbolToken } from "../src/format.ts";
import { openDb } from "../src/indexer/db.ts";
import type { GroupRow } from "../src/indexer/queries.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { buildFacts } from "../src/penjelas/fakta.ts";
import { createExplainer } from "../src/penjelas/penjelas.ts";

const ADDR = "0x1111111111111111111111111111111111111111";

test("angka: titik ribuan, koma desimal, tanpa nol berlebih, pecahan dipotong", () => {
  assert.equal(angka(0n), "0");
  assert.equal(angka(999n), "999");
  assert.equal(angka(1_000n), "1.000");
  assert.equal(angka(1_234_567n), "1.234.567");
  assert.equal(angka(1_500_000n, 6), "1,5");
  assert.equal(angka(1_234_567_890n, 6), "1.234,56");
  assert.equal(angka(100_000_000n, 6), "100");
  assert.equal(angka(-2_500_000n, 6), "-2,5");
});

test("persen dari basis poin memakai koma desimal", () => {
  assert.equal(persen(10_000), "100%");
  assert.equal(persen(6_400), "64%");
  assert.equal(persen(50), "0,5%");
  assert.equal(persen(125), "1,25%");
});

test("simbol bawaan QUSDC, berubah setelah aturSimbolToken", () => {
  assert.equal(simbolToken(), "QUSDC");
  assert.equal(qusdc(1_000_000_000n), "1.000 QUSDC");
  aturSimbolToken("MockQUSDC");
  assert.equal(qusdc("1500000"), "1,5 MockQUSDC");
  aturSimbolToken("QUSDC");
});

test("testnet dan anvil selalu memakai MockQUSDC", () => {
  assert.equal(loadConfig({ network: "testnet" }).tokenSymbol, "MockQUSDC");
  assert.equal(loadConfig({ network: "anvil", kocok: ADDR }).tokenSymbol, "MockQUSDC");
});

function group(over: Partial<GroupRow> = {}): GroupRow {
  const T0 = 1_800_000_000;
  return {
    id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 50, coverageBps: 10_000, status: 2,
    contribution: "1250500000", minCollateral: "1250500000", period: 3600, revealWindow: 1800,
    contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0",
    updatedBlock: 1, ...over,
  };
}

test("pengingat setor menulis 1.250,5 MockQUSDC", () => {
  aturSimbolToken("MockQUSDC");
  const m = {
    groupId: 1, address: ADDR, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 1,
    commitRound: 1, revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "0", withheld: "0",
    claimable: "0", debt: "0", credit: "0", updatedBlock: 1,
  };
  const r = dueReminders(group(), [m], 1_800_000_010).find((x) => x.kind === "setor");
  assert.ok(r, "ada pengingat setor");
  assert.match(r.text, /setoran 1\.250,5 MockQUSDC belum masuk/);
  assert.doesNotMatch(r.text, /1250\.5/);
  aturSimbolToken("QUSDC");
});

function seed() {
  const db = openDb(":memory:");
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (1, '0x2222222222222222222222222222222222222222', 5, 2, 4, 50, 6400, 2, '1250500000', '2501000000',
       3600, 1800, 0, 0, '0', 0, '0', 1)`,
  ).run();
  db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
      revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (1, ?, 0, 1, 0, 1, 1, 1, 1, 0, 0, '2501000000', '3751500000', '1234567890', '0', '0', 1)`,
  ).run(ADDR);
  db.prepare("INSERT INTO contacts (address, chat_id, linked_at) VALUES (?, ?, 1)").run(ADDR, "chat-1");
  return db;
}

test("ringkasan /status dan lembar fakta: format Indonesia dan MockQUSDC", () => {
  aturSimbolToken("MockQUSDC");
  const { text } = buildFacts(seed(), [ADDR]);
  assert.match(text, /Jaminan: 2\.501 MockQUSDC/);
  assert.match(text, /Uang ditahan: 3\.751,5 MockQUSDC/);
  assert.match(text, /Bisa ditarik sekarang: 1\.234,56 MockQUSDC/);
  assert.match(text, /Setoran per putaran: 1\.250,5 MockQUSDC, jaminan minimal: 2\.501 MockQUSDC/);
  // istilah pengguna: jaminan untuk pemenang dan upah kocok, bukan coverage dan fee (review Riko)
  assert.match(text, /Jaminan untuk pemenang di grup ini: 64%, upah kocok: 0,5%/);
  assert.doesNotMatch(text, /\d\.\d{1,2} |\d\.\d{4,}/, "tidak ada titik desimal gaya Inggris");
  aturSimbolToken("QUSDC");
});

test("saran /jaminan: format Indonesia, persen koma, dan MockQUSDC", async () => {
  aturSimbolToken("MockQUSDC");
  setLogSink(() => {});
  const ex = createExplainer({
    db: seed(),
    log: createLogger("tes"),
    apiKey: undefined, // tanpa AI, hanya angka resmi
    perChatPerDay: 5,
    totalPerDay: 100,
    today: () => "2026-11-08",
    minCoverageBps: async () => 6_250,
  });
  const out = await ex.suggest("chat-1", "5 1.250,5");
  assert.match(out, /setoran 1\.250,5 MockQUSDC/);
  assert.match(out, /Saran jaminan: 1\.250,5 MockQUSDC \(1x setoran\)/);
  assert.match(out, /ditahan 3\.751,5 MockQUSDC/, "4 x 1.250,5 - 1.250,5");
  assert.match(out, /untuk 5 orang: 62,5%/);
  assert.match(await ex.suggest("chat-1", "x"), /<setoran MockQUSDC>/);
  aturSimbolToken("QUSDC");
});

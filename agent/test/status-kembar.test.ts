// Uji testnet: satu chat yang menautkan beberapa alamat di grup yang sama membuat /status menyebut grup berkali-kali
// ("#1, #2, #3, #1, #2, #3, ..."). Sekarang setiap grup disebut sekali dan urut nomor.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { memberSummary, teksStatus } from "../src/ringkasan.ts";

const g = (id: number): GroupRow => ({
  id, creator: "0x0", size: 3, round: 3, unwonActive: 0, feeBps: 100, coverageBps: 10_000, status: 3,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
});
const m = (groupId: number, address: string): MemberRow => ({
  groupId, address, position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "0", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1,
});

test("tiga alamat di grup yang sama: setiap grup selesai disebut sekali, urut nomor", () => {
  const items = [];
  // urutan seperti summariesFor: per alamat, lalu per grup (grup 10 sengaja di tengah supaya urutan angka teruji)
  for (const a of ["0xA", "0xB", "0xC"]) for (const id of [3, 10, 1, 2]) items.push({ group: g(id), member: m(id, a), text: memberSummary(g(id), m(id, a)) });
  assert.equal(teksStatus(items), "Grup selesai tanpa sisa uang: #1, #2, #3, dan #10.");
});

test("dua alamat di satu grup: disebut sekali", () => {
  assert.equal(teksStatus([{ group: g(5), member: m(5, "0xA"), text: "" }, { group: g(5), member: m(5, "0xB"), text: "" }]), "Grup selesai tanpa sisa uang: #5.");
});

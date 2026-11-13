// Penanganan risiko "anggota terakhir memilih membuka amplop atau tidak" (SPEC.md) di Telegram: tanpa pesan terpisah.
// Hasil kocok putaran sebelumnya ditempel di pengingat setor pertama sesudah kocok. Putaran terakhir selalu calon
// tunggal (satu pemenang per putaran), jadi tidak ada yang perlu disebut saat grup selesai.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { EventRow, GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const T0 = 1_800_000_000;
const K = "0x414378194b3f5182E6565637412556cbe7B2cbA7";
const D = "0x01C8Ab2dE68AB9A519F5754bEe74E82199827752";
const X = "0x5A0bfB19F9350D8d22e39d554c001AC605Acba32";
const g = (o: Partial<GroupRow> = {}): GroupRow => ({
  id: 4, creator: K, size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1, ...o,
});
const m = (address: string, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 4, address, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1,
  revealedRound: 0, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});
const ev = (name: string, block: number, args: Record<string, unknown>): EventRow => ({ tx: `0x${name}${block}`, logIndex: 0, block, name, groupId: 4, args: { groupId: "4", ...args } });
// putaran 1: semua menyetor, X dan D membuka, K tidak; X menang
const putaran1 = (cadangan: boolean) => [
  ev("Drawn", 30, { round: 1, winner: X, toClaim: "197000000", withheld: "100000000", fee: "3000000", fallbackSeed: cadangan }),
  ev("Revealed", 21, { round: 1, member: D }),
  ev("Revealed", 20, { round: 1, member: X }),
  ev("Contributed", 12, { round: 1, member: X }),
  ev("Contributed", 11, { round: 1, member: D }),
  ev("Contributed", 10, { round: 1, member: K }),
];
const anggota = [m(K), m(D, { position: 1 }), m(X, { position: 2, won: true, wonRound: 1, withheld: "100000000", claimable: "197000000" })];

test("pengingat setor pertama sesudah kocok menyebut yang tidak membuka amplop di putaran sebelumnya", () => {
  const setor = dueReminders(g(), anggota, T0 + 10, undefined, undefined, putaran1(false)).filter((r) => r.kind === "setor");
  assert.equal(setor.length, 3);
  for (const r of setor) assert.match(r.text, / Hasil kocok putaran 1, tidak membuka amplop: 0x4143\.\.\.cbA7\.$/);
});

test("pengingat kedua, cara cadangan, atau tanpa event: tidak disebut", () => {
  assert.ok(dueReminders(g(), anggota, T0 + 3600 - 60, undefined, undefined, putaran1(false)).filter((r) => r.kind === "setor").every((r) => !/Hasil kocok/.test(r.text)));
  assert.ok(dueReminders(g(), anggota, T0 + 10, undefined, undefined, putaran1(true)).every((r) => !/Hasil kocok/.test(r.text)));
  assert.ok(dueReminders(g(), anggota, T0 + 10).every((r) => !/Hasil kocok/.test(r.text)));
});

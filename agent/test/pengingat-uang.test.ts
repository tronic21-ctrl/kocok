// Pesan pengingat Telegram mengikuti angka sebenarnya, dengan kalimat yang sama dengan aplikasi
// (frontend/src/logika/kalimat.ts): uang ditahan 0 berarti setoran diambil dari jaminan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const T0 = 1_800_000_000;
const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
};
const m = (address: string, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});
const setor = (row: MemberRow) => dueReminders(g, [row], T0 + 10).find((r) => r.kind === "setor")!.text;

test("pemenang dengan uang ditahan 0: pengingat setor menyebut jaminan, bukan tahanan", () => {
  const teks = setor(m("0xA", { won: true, wonRound: 1, withheld: "0" }));
  assert.match(teks, /Kalau tidak menyetor, setoran diambil dari jaminanmu\./);
  assert.doesNotMatch(teks, /tahanan|ditahan/);
});

test("pemenang dengan uang ditahan cukup: pengingat setor menyebut uang yang ditahan", () => {
  assert.match(setor(m("0xA", { won: true, wonRound: 1, withheld: "200000000" })), /setoran diambil dari uangmu yang ditahan\./);
});

test("pengumuman menang: selamat, dan bagian ditahan hanya disebut kalau ada", () => {
  const menang = (withheld: string) =>
    dueReminders(g, [m("0xA", { won: true, wonRound: 1, lastPaidRound: 2, claimable: "297000000", withheld })], T0 + 10).find(
      (r) => r.kind === "menang",
    )!.text;
  assert.match(menang("0"), /selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 297 QUSDC\.$/);
  assert.match(menang("100000000"), /, ditahan 100 QUSDC untuk menjamin setoran berikutnya\.$/);
});

test("pengingat memakai kalimat yang sama dengan aplikasi, bukan salinan", () => {
  const src = readFileSync(new URL("../src/pengingat/jadwal.ts", import.meta.url), "utf8");
  assert.match(src, /from "\.\.\/\.\.\/\.\.\/frontend\/src\/logika\/kalimat\.ts"/);
});

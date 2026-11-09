// D2: angka "bisa ditarik" di Telegram (/status dan pesan pemenang) memakai fungsi yang sama dengan tombol tarik
// aplikasi (frontend/src/logika/uang.ts), jadi sama dengan jumlah token yang masuk kalau ditarik saat itu.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { memberSummary } from "../src/ringkasan.ts";

const g = (status: number): GroupRow => ({
  id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 1_900_000_000, revealDeadline: 1_900_001_800, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
});
const m = (o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address: "0xA", position: 0, won: true, expelled: false, wonRound: 1, lastPaidRound: 2, commitRound: 1,
  revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "100000000", claimable: "197000000",
  debt: "0", credit: "0", updatedBlock: 1, ...o,
});

test("/status grup berjalan: berutang berarti belum bisa ditarik, dengan alasannya", () => {
  assert.match(memberSummary(g(2), m()), /- Bisa ditarik sekarang: 197 QUSDC$/m);
  assert.match(
    memberSummary(g(2), m({ debt: "100000000" })),
    /- Bisa ditarik sekarang: 0 QUSDC \(hadiah 197 QUSDC menunggu sampai arisan selesai karena kamu masih berutang\)/,
  );
});

test("pesan pemenang yang berutang tidak menyebut hadiah bisa ditarik sekarang", () => {
  const r = dueReminders(g(2), [m({ debt: "100000000" })], 1_800_000_000).find((x) => x.kind === "menang")!;
  assert.match(r.text, /Bisa ditarik sekarang 0 QUSDC\. Hadiah 197 QUSDC menunggu sampai arisan selesai karena kamu masih berutang\./);
});

test("agent memakai fungsi bisaDitarik dari aplikasi, bukan hitungan sendiri", () => {
  for (const f of ["../src/ringkasan.ts", "../src/pengingat/jadwal.ts"]) {
    const isi = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(isi, /from "\.\.\/(\.\.\/)?\.\.\/frontend\/src\/logika\/uang\.ts"/, f);
  }
});

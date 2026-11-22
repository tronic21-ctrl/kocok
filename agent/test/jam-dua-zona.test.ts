// Tahap 4 dua bahasa: jam di pesan bot ditulis dalam dua zona, WIT lalu WIB, misalnya "18 Nov, 12.50 WIT (10.50 WIB)".
// Bot tidak tahu zona penerima. Kalau tanggal WIB berbeda (lewat tengah malam WIT), tanggalnya ikut disebut. Zona
// ditulis eksplisit di kode, jadi hasilnya sama di mesin mana pun (dicek dengan beberapa TZ).
import { test } from "node:test";
import assert from "node:assert/strict";
import { jamDuaZona } from "../src/format.ts";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

// Sabtu 14 November 2026, 12.50 WIT = 10.50 WIB = 03.50 UTC
const SIANG = Date.UTC(2026, 10, 14, 3, 50) / 1000;
// Minggu 15 November 2026, 01.30 WIT = Sabtu 14 November 23.30 WIB
const LEWAT_TENGAH_MALAM = Date.UTC(2026, 10, 14, 16, 30) / 1000;

test("dua zona: WIT lalu WIB dalam kurung", () => {
  assert.equal(jamDuaZona(SIANG), "14 Nov, 12.50 WIT (10.50 WIB)");
});

test("tanggal WIB ikut disebut kalau berbeda dari tanggal WIT", () => {
  assert.equal(jamDuaZona(LEWAT_TENGAH_MALAM), "15 Nov, 01.30 WIT (14 Nov, 23.30 WIB)");
});

test("hasilnya tidak bergantung pada zona mesin", () => {
  const asli = process.env.TZ;
  try {
    for (const tz of ["UTC", "Asia/Jakarta", "Asia/Jayapura", "America/New_York"]) {
      process.env.TZ = tz;
      assert.equal(jamDuaZona(SIANG), "14 Nov, 12.50 WIT (10.50 WIB)", tz);
    }
  } finally {
    if (asli === undefined) delete process.env.TZ;
    else process.env.TZ = asli;
  }
});

test("pengingat setor dan buka amplop memakai dua zona", () => {
  const T0 = 1_800_000_000;
  const g: GroupRow = {
    id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps: 10_000, status: 2,
    contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
    contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
  };
  const m = (address: string, over: Partial<MemberRow> = {}): MemberRow => ({
    groupId: 1, address, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1,
    revealedRound: 1, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
    credit: "0", updatedBlock: 1, ...over,
  });
  const setor = dueReminders(g, [m("0xA")], T0 + 10).find((r) => r.kind === "setor")!;
  assert.ok(setor.text.includes(`Batas setor ${jamDuaZona(T0 + 3600)}.`), setor.text);
  assert.match(setor.text, /\d{2}\.\d{2} WIT \(.*\d{2}\.\d{2} WIB\)/);
  const buka = dueReminders(g, [m("0xA", { lastPaidRound: 2, commitRound: 2 }), m("0xB")], T0 + 3600 + 10).find((r) => r.kind === "buka");
  assert.ok(buka, "pengingat buka amplop");
  assert.ok(buka.text.includes(jamDuaZona(T0 + 5400)), buka.text);
});

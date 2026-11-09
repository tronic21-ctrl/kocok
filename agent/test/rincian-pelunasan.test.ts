// D3 di Telegram: /status dan pesan pemenang saat grup selesai memisahkan hadiah, pelunasan piutang, dan bagian
// denda, dari buku besar event grup (frontend/src/logika/bukubesar.ts). Kalau buku besar tidak cocok dengan keadaan
// on-chain, hanya total yang ditampilkan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb, toJson, type Db } from "../src/indexer/db.ts";
import { getGroupRow, listMembers } from "../src/indexer/queries.ts";
import { bukuGrup } from "../src/pelunasan.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { memberSummary } from "../src/ringkasan.ts";

const C = "100000000";
const A = "0xaaaa", B = "0xbbbb", X = "0xcccc";

function seed(claimableB = "318000000"): Db {
  const db = openDb(":memory:");
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (1, ?, 3, 3, 0, 100, 10000, 3, ?, ?, 3600, 1800, 0, 0, '0', 1, '0', 1)`,
  ).run(A, C, C);
  const anggota = [
    [A, 0, 1, 1, 0, 0, C, C, "197000000"],
    [B, 1, 1, 2, 0, 0, C, "0", claimableB],
    [X, 2, 1, 3, 2, 2, "0", "0", "177000000"],
  ] as const;
  for (const [addr, pos, won, wonRound, deferred, miss, col, wh, cl] of anggota) {
    db.prepare(
      `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
        revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
       VALUES (1, ?, ?, ?, 0, ?, 3, 3, 3, ?, ?, ?, ?, ?, '0', '0', 1)`,
    ).run(addr, pos, won, wonRound, deferred, miss, col, wh, cl);
  }
  const ev: [string, Record<string, unknown>][] = [
    ["Joined", { member: A, collateral: C }], ["Joined", { member: B, collateral: C }], ["Joined", { member: X, collateral: C }],
    ["Contributed", { round: 1, member: A }], ["Contributed", { round: 1, member: B }],
    ["DueCovered", { round: 1, member: X, fromWithheld: "0", fromCollateral: C }],
    ["Drawn", { round: 1, winner: A, toClaim: "197000000", withheld: C, fee: "3000000" }],
    ["Contributed", { round: 2, member: A }], ["Contributed", { round: 2, member: B }],
    ["Deferred", { round: 2, member: X }], ["DueCovered", { round: 2, member: X, fromWithheld: "0", fromCollateral: "0" }],
    ["Drawn", { round: 2, winner: B, toClaim: "198000000", withheld: "0", fee: "2000000" }],
    ["Contributed", { round: 3, member: A }], ["Contributed", { round: 3, member: B }], ["Contributed", { round: 3, member: X }],
    ["Drawn", { round: 3, winner: X, toClaim: "297000000", withheld: "0", fee: "3000000" }],
    ["DebtsSettled", { paid: C, uncovered: "0", fines: "20000000" }],
  ];
  ev.forEach(([name, args], i) =>
    db.prepare("INSERT INTO events (tx, log_index, block, name, group_id, args) VALUES (?, ?, ?, ?, 1, ?)").run(`0x${i}`, 0, i, name, toJson({ groupId: "1", ...args })),
  );
  return db;
}

test("/status grup selesai: hadiah, pelunasan piutang, dan bagian denda dipisah", () => {
  const db = seed();
  const g = getGroupRow(db, 1)!;
  const buku = bukuGrup(db, g, listMembers(db, 1));
  const teks = (a: string) => memberSummary(g, listMembers(db, 1).find((m) => m.address === a)!, buku?.rincian(a));
  assert.match(teks(B), /- Bisa ditarik sekarang: 418 QUSDC \(jaminan 100 QUSDC, hadiah 198 QUSDC, pelunasan piutang 100 QUSDC, dan bagian denda antrean 20 QUSDC\)$/);
  assert.match(teks(X), /- Bisa ditarik sekarang: 177 QUSDC \(hadiah 297 QUSDC, dikurangi pelunasan utang 100 QUSDC dan denda antrean 20 QUSDC\)$/);
});

test("pesan pemenang terakhir memakai rincian yang sama", () => {
  const db = seed();
  const g = getGroupRow(db, 1)!;
  const members = listMembers(db, 1);
  const r = dueReminders(g, members, 0, undefined, bukuGrup(db, g, members)).find((x) => x.kind === "menang" && x.address === X)!;
  assert.match(r.text, /Bisa ditarik sekarang 177 QUSDC: hadiah 297 QUSDC, dikurangi pelunasan utang 100 QUSDC dan denda antrean 20 QUSDC\.$/);
});

test("buku besar tidak cocok dengan keadaan on-chain: hanya total, tanpa rincian", () => {
  const db = seed("317000000"); // berbeda 1 QUSDC dari hitungan buku besar
  const g = getGroupRow(db, 1)!;
  const buku = bukuGrup(db, g, listMembers(db, 1));
  assert.equal(buku?.cocok, false);
  assert.equal(buku?.rincian(B), null, "null = buku besar ada tapi tidak cocok, tampilkan total saja");
  assert.match(memberSummary(g, listMembers(db, 1).find((m) => m.address === B)!, buku?.rincian(B)), /- Bisa ditarik sekarang: 417 QUSDC$/);
});

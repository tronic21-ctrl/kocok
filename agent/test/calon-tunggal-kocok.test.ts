// Temuan uji C1 (pemenang putaran 1: Uji Ketua), putaran 2 fase buka: Uji 2 tidak setor dan jaminannya habis, jadi
// kocok memasukkannya ke antrean sebelum memilih pemenang. Uji 3 satu-satunya calon, tapi pengingat buka amplop masih
// memakai kalimat "sementara anggota lain membuka" karena unwonActive - deferredCount masih 2.
// Juga: pengingat setor untuk anggota antre harus menyebut akibat yang sama dengan tombol aplikasi (utang dan denda).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";

const T0 = 1_800_000_000; // contributeDeadline
const g = (o: Partial<GroupRow> = {}): GroupRow => ({
  id: 1, creator: "0x0", size: 3, round: 2, unwonActive: 2, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0, revealDeadline: T0 + 1800, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1, ...o,
});
const m = (address: string, position: number, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address, position, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 2,
  revealedRound: 0, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
  credit: "0", updatedBlock: 1, ...o,
});

const ketua = m("0xK", 0, { won: true, wonRound: 1, commitRound: 1, revealedRound: 1, withheld: "100000000" });
const uji3 = m("0xC", 2);
const buka = (uji2: MemberRow, now = T0 + 10) =>
  dueReminders(g(), [ketua, uji2, uji3], now).filter((r) => r.kind === "buka");

test("uji C1 putaran 2: yang lain akan masuk antrean saat kocok, pengingat buka amplop versi calon tunggal", () => {
  const uji2 = m("0xB", 1, { lastPaidRound: 1, commitRound: 0, missCount: 1, collateral: "0" });
  const pesan = buka(uji2);
  assert.equal(pesan.length, 1);
  assert.equal(pesan[0]!.address, "0xC");
  assert.match(pesan[0]!.text, /kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka/);
  assert.doesNotMatch(pesan[0]!.text, /sementara anggota lain membuka/);
  assert.equal(buka(uji2, T0 + 1500).length, 0, "tidak ada pengingat kedua di sepertiga waktu terakhir");
});

test("yang tidak setor masih punya jaminan: ikut undian cadangan, pengingat buka amplop biasa", () => {
  const uji2 = m("0xB", 1, { lastPaidRound: 1, commitRound: 0 });
  assert.match(buka(uji2)[0]!.text, /sementara anggota lain membuka/);
});

test("pengingat setor anggota antre: akibat sama dengan tombol aplikasi, utang dan denda antrean bertambah", () => {
  const antre = m("0xB", 1, { lastPaidRound: 1, commitRound: 0, deferredRound: 2, missCount: 2, collateral: "0", debt: "100000000" });
  const grup = g({ round: 3, unwonActive: 1, deferredCount: 1, contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400 });
  const teks = dueReminders(grup, [antre], T0 + 10).find((r) => r.kind === "setor")!.text;
  assert.match(teks, /Kamu sedang antre\. Kalau tidak menyetor, utangmu bertambah 100 QUSDC dan denda antrean bertambah 10 QUSDC\./);
});

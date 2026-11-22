// D1: denda antrean disebut di aplikasi: berapa, kenapa (10% setoran per putaran terlewat), dan dibagikan kepada
// siapa. Anggota yang menerima bagian denda juga diberi tahu.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kalimatDenda, kalimatDendaAntre, putarBukuBesar, type Peristiwa } from "../src/logika/bukubesar.ts";
import { aturZonaWaktu } from "../src/logika/format.ts";

// jam di harapan tes ini dalam WIT: zona disetel eksplisit supaya hasilnya tidak bergantung pada mesin (dua bahasa,
// tahap 3: jam aplikasi sekarang mengikuti zona perangkat)
aturZonaWaktu("Asia/Jayapura");

const C = 100_000_000n;
const fmt = (n: bigint) => `${n / 1_000_000n} MockQUSDC`;
const A = "0xaaaa", B = "0xbbbb", X = "0xcccc";
const NAMA: Record<string, string> = { [A]: "Uji Ketua", [B]: "Uji 2", [X]: "Uji 3" };
const nama = (a: string) => NAMA[a] ?? a;
const ev = (n: string, args: Record<string, unknown>): Peristiwa => ({ nama: n, args: { groupId: 1n, ...args } });

test("selama antre: perkiraan denda sejauh ini, alasannya, dan penerimanya", () => {
  assert.equal(
    kalimatDendaAntre(2, C, fmt),
    "Saat arisan selesai, kamu membayar denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan " +
      "(sejauh ini 2 kali, 20 MockQUSDC). Denda itu dibagikan kepada anggota yang menanggung kekurangan setoranmu.",
  );
});

const C1: Peristiwa[] = [
  ev("Joined", { member: A, collateral: C }), ev("Joined", { member: B, collateral: C }), ev("Joined", { member: X, collateral: C }),
  ev("Contributed", { round: 1, member: A }), ev("Contributed", { round: 1, member: B }),
  ev("DueCovered", { round: 1, member: X, fromWithheld: 0n, fromCollateral: C }),
  ev("Drawn", { round: 1, winner: A, toClaim: 197_000_000n, withheld: C, fee: 3_000_000n }),
  ev("Contributed", { round: 2, member: A }), ev("Contributed", { round: 2, member: B }),
  ev("Deferred", { round: 2, member: X }), ev("DueCovered", { round: 2, member: X, fromWithheld: 0n, fromCollateral: 0n }),
  ev("Drawn", { round: 2, winner: B, toClaim: 198_000_000n, withheld: 0n, fee: 2_000_000n }),
  ev("Contributed", { round: 3, member: A }), ev("Contributed", { round: 3, member: B }), ev("Contributed", { round: 3, member: X }),
  ev("Drawn", { round: 3, winner: X, toClaim: 297_000_000n, withheld: 0n, fee: 3_000_000n }),
  ev("DebtsSettled", { paid: C, uncovered: 0n, fines: 20_000_000n }),
];

test("arisan selesai: pembayar denda tahu berapa, kenapa, dan kepada siapa", () => {
  assert.equal(
    kalimatDenda(putarBukuBesar(C1, C), X, C, fmt, nama),
    "Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). " +
      "Denda itu dibagikan kepada Uji 2, yang menanggung kekurangan setoranmu.",
  );
});

test("arisan selesai: penerima bagian denda diberi tahu dari siapa dan kenapa", () => {
  assert.equal(
    kalimatDenda(putarBukuBesar(C1, C), B, C, fmt, nama),
    "Kamu menerima bagian denda antrean 20 MockQUSDC dari Uji 3, karena kamu menanggung kekurangan setorannya.",
  );
  assert.equal(kalimatDenda(putarBukuBesar(C1, C), A, C, fmt, nama), undefined, "tidak membayar dan tidak menerima");
});

test("tombol setor untuk anggota yang antre menyebut denda yang bertambah", async () => {
  const { daftarAksi } = await import("../src/logika/aturan.ts");
  const { STATUS } = await import("../src/logika/tipe.ts");
  const g = {
    id: 1n, creator: A, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
    contributeDeadline: 1_794_632_400n, revealDeadline: 1_794_634_200n, pot: 0n, coverageBps: 10_000, deferredCount: 1,
    uncoveredDebt: 0n, members: [], period: 3600n, revealWindow: 1800n,
  };
  const m = {
    address: X, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 0, revealedRound: 0,
    deferredRound: 2, missCount: 2, collateral: 0n, withheld: 0n, claimable: 0n, debt: C, credit: 0n, commitment: `0x${"00".repeat(32)}`,
  };
  const setor = daftarAksi(g as never, m as never, 1_794_632_400n - 100n).find((a) => a.jenis === "setor")!;
  assert.equal(setor.akibat, "Kalau belum setor sampai Sabtu 14.00 WIT, utangmu bertambah 100 QUSDC dan denda antrean bertambah 10 QUSDC.");
});

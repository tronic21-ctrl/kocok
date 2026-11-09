// D3: rincian yang bisa ditarik memisahkan hadiah, pelunasan piutang, dan bagian denda. Kontrak tidak menyimpan
// rincian per anggota, jadi buku besar memutar ulang event grup dengan langkah yang sama seperti kontrak
// (_recordShortfalls, _settleDebts, _collectQueueFines). Data uji: urutan event kasus C1 dari simulasi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bukuCocok, putarBukuBesar, rincianPenarikan, type Peristiwa } from "../src/logika/bukubesar.ts";
import { teksBisaDitarik } from "../src/logika/aturan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const A = "0xaaaa", B = "0xbbbb", X = "0xcccc"; // Uji Ketua, Uji 2, Uji 3
const ev = (nama: string, args: Record<string, unknown>): Peristiwa => ({ nama, args: { groupId: 1n, ...args } });

const C1: Peristiwa[] = [
  ev("Joined", { member: A, collateral: C }), ev("Joined", { member: B, collateral: C }), ev("Joined", { member: X, collateral: C }),
  ev("GroupStarted", {}),
  // putaran 1: Uji 3 tidak setor, jaminannya habis
  ev("Contributed", { round: 1, member: A }), ev("Contributed", { round: 1, member: B }),
  ev("DueCovered", { round: 1, member: X, fromWithheld: 0n, fromCollateral: C }),
  ev("Drawn", { round: 1, winner: A, toClaim: 197_000_000n, withheld: C, fee: 3_000_000n, fallbackSeed: false }),
  // putaran 2: Uji 3 tidak setor lagi, masuk antrean, kekurangannya jadi utang ke pemenang putaran 2
  ev("Contributed", { round: 2, member: A }), ev("Contributed", { round: 2, member: B }),
  ev("Deferred", { round: 2, member: X }),
  ev("DueCovered", { round: 2, member: X, fromWithheld: 0n, fromCollateral: 0n }),
  ev("Drawn", { round: 2, winner: B, toClaim: 198_000_000n, withheld: 0n, fee: 2_000_000n, fallbackSeed: false }),
  // putaran 3: semua setor, Uji 3 menang lewat antrean, lalu pelunasan
  ev("Contributed", { round: 3, member: A }), ev("Contributed", { round: 3, member: B }), ev("Contributed", { round: 3, member: X }),
  ev("Drawn", { round: 3, winner: X, toClaim: 297_000_000n, withheld: 0n, fee: 3_000_000n, fallbackSeed: false }),
  ev("DebtsSettled", { paid: C, uncovered: 0n, fines: 20_000_000n }),
  ev("GroupCompleted", {}),
];

test("buku besar kasus C1: keadaan akhir sama dengan kontrak, dan cocok dengan event pelunasan", () => {
  const b = putarBukuBesar(C1, C);
  assert.equal(b.pelunasan?.cocokEvent, true);
  const akhir = (a: string) => {
    const m = b.anggota.get(a)!;
    return [m.jaminan, m.ditahan, m.hadiah, m.utang, m.piutang];
  };
  assert.deepEqual(akhir(A), [C, C, 197_000_000n, 0n, 0n]);
  assert.deepEqual(akhir(B), [C, 0n, 318_000_000n, 0n, 0n]);
  assert.deepEqual(akhir(X), [0n, 0n, 177_000_000n, 0n, 0n]);
});

test("rincian Uji 2: hadiah, pelunasan piutang, dan bagian denda dipisah", () => {
  assert.deepEqual(rincianPenarikan(putarBukuBesar(C1, C), B), [
    ["jaminan", C],
    ["hadiah", 198_000_000n],
    ["pelunasan piutang", C],
    ["bagian denda antrean", 20_000_000n],
  ]);
});

test("rincian Uji 3: hadiah dikurangi pelunasan utang dan denda antrean", () => {
  assert.deepEqual(rincianPenarikan(putarBukuBesar(C1, C), X), [
    ["hadiah", 297_000_000n],
    ["pelunasan utang", -C],
    ["denda antrean", -20_000_000n],
  ]);
});

test("rincian selalu berjumlah sama dengan yang bisa ditarik", () => {
  const b = putarBukuBesar(C1, C);
  for (const a of [A, B, X]) {
    const m = b.anggota.get(a)!;
    const jumlah = rincianPenarikan(b, a)!.reduce((t, [, v]) => t + v, 0n);
    assert.equal(jumlah, m.jaminan + m.ditahan + m.hadiah, a);
  }
});

test("event pelunasan yang tidak cocok dengan hitungan: tidak ada rincian, supaya tidak menampilkan yang salah", () => {
  const salah = C1.map((e) => (e.nama === "DebtsSettled" ? ev("DebtsSettled", { paid: C, uncovered: 0n, fines: 21_000_000n }) : e));
  const b = putarBukuBesar(salah, C);
  assert.equal(b.pelunasan?.cocokEvent, false);
  assert.equal(rincianPenarikan(b, B), undefined);
});

test("buku besar dicocokkan dengan keadaan on-chain sebelum rinciannya dipakai", () => {
  const b = putarBukuBesar(C1, C);
  const chain = [
    { address: A, collateral: C, withheld: C, claimable: 197_000_000n },
    { address: B, collateral: C, withheld: 0n, claimable: 318_000_000n },
    { address: X, collateral: 0n, withheld: 0n, claimable: 177_000_000n },
  ];
  assert.equal(bukuCocok(b, chain), true);
  assert.equal(bukuCocok(b, chain.map((m) => (m.address === B ? { ...m, claimable: 1n } : m))), false);
});

test("aplikasi: Bisa ditarik sekarang dengan rincian yang dipisah", () => {
  const g = { status: STATUS.Completed } as Grup;
  const x = { collateral: 0n, withheld: 0n, claimable: 177_000_000n, debt: 0n, deferredRound: 2 } as Anggota;
  assert.equal(
    teksBisaDitarik(g, x, rincianPenarikan(putarBukuBesar(C1, C), X)),
    "Bisa ditarik sekarang: 177 QUSDC (hadiah 297 QUSDC, dikurangi pelunasan utang 100 QUSDC dan denda antrean 20 QUSDC)",
  );
});

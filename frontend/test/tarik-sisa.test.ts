// Catatan (5) prediksi grup 2: kalimat tombol Tarik semua sisa uang hanya menyebut komponen yang tidak 0.
// Uji Ketua di kasus A1 menarik 297 (hadiah saja), tapi kalimatnya menyebut jaminan dan uang ditahan.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { daftarAksi } from "../src/logika/aturan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const A = "0x1111111111111111111111111111111111111111" as Address;
const C = 100_000_000n;
const g: Grup = {
  id: 1n, creator: A, size: 3, round: 3, unwonActive: 0, feeBps: 100, status: STATUS.Completed, contribution: C,
  minCollateral: C, contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000,
  deferredCount: 0, uncoveredDebt: 0n, members: [A], period: 3600n, revealWindow: 1800n,
};
const tarik = (o: Partial<Anggota>) => {
  const m: Anggota = {
    address: A, joined: true, won: true, expelled: false, wonRound: 3, lastPaidRound: 3, commitRound: 3, revealedRound: 3,
    deferredRound: 0, missCount: 0, collateral: 0n, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
    commitment: `0x${"00".repeat(32)}`, ...o,
  };
  return daftarAksi(g, m, 0n).find((a) => a.jenis === "tarik-sisa")!;
};

test("hanya hadiah: kalimat tidak menyebut jaminan dan uang ditahan", () => {
  const a = tarik({ claimable: 297_000_000n });
  assert.equal(a.akibat, "Hadiah yang belum ditarik pindah ke dompetmu.");
  assert.equal(a.penjelasan, "Arisan sudah selesai. Hadiah yang belum ditarik pindah ke dompetmu.");
});

test("dua komponen dan tiga komponen", () => {
  assert.equal(tarik({ claimable: 297_000_000n, collateral: C }).akibat, "Jaminan dan hadiah yang belum ditarik pindah ke dompetmu.");
  assert.equal(tarik({ collateral: C, withheld: C }).akibat, "Jaminan dan uang yang ditahan pindah ke dompetmu.");
  assert.equal(
    tarik({ claimable: 197_000_000n, collateral: C, withheld: C }).akibat,
    "Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu.",
  );
  assert.equal(tarik({ collateral: C }).akibat, "Jaminan pindah ke dompetmu.");
});

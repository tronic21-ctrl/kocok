// Temuan 0 uji C1 testnet (grup 2): kartu Selamat Uji 2 (pembayar denda) hanya menulis "Bisa ditarik sekarang: 177"
// tanpa rincian. Event grup 2 di testnet diputar ulang: buku besar cocok dengan chain, termasuk untuk Uji 2. Jadi
// rinciannya hilang karena event dibaca hanya sekali saat status berubah menjadi selesai. Kalau pembacaan itu terjadi
// sebelum log blok kocok terakhir tersedia di RPC (atau satu pembacaan gagal), buku besar tidak cocok dan tidak pernah
// dibaca ulang. Sekarang buku besar dibaca ulang selama belum cocok.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bukuCocok, bukuPerluDibacaUlang, putarBukuBesar, rincianPenarikan, type Peristiwa } from "../src/logika/bukubesar.ts";

const C = 100_000_000n;
const KETUA = "0x414378194b3f5182e6565637412556cbe7b2cba7";
const UJI2 = "0x01c8ab2de68ab9a519f5754bee74e82199827752";
const UJI3 = "0x5a0bfb19f9350d8d22e39d554c001ac605acba32";
const e = (nama: string, args: Record<string, unknown>): Peristiwa => ({ nama, args: { groupId: 2n, ...args } });

// event grup 2 testnet sampai kocok terakhir, tanpa penarikan akhir (urutan sama dengan chain)
const sampaiPutaran2: Peristiwa[] = [
  e("Joined", { member: KETUA, collateral: C }),
  e("Joined", { member: UJI2, collateral: C }),
  e("Joined", { member: UJI3, collateral: C }),
  e("Contributed", { round: 1, member: UJI3 }),
  e("Contributed", { round: 1, member: KETUA }),
  e("DueCovered", { round: 1, member: UJI2, fromWithheld: 0n, fromCollateral: C }),
  e("Drawn", { round: 1, winner: UJI3, toClaim: 197_000_000n, withheld: C, fee: 3_000_000n, fallbackSeed: false }),
  e("Claimed", { member: UJI3, amount: 197_000_000n }),
  e("Contributed", { round: 2, member: UJI3 }),
  e("Contributed", { round: 2, member: KETUA }),
  e("Deferred", { round: 2, member: UJI2 }),
  e("DueCovered", { round: 2, member: UJI2, fromWithheld: 0n, fromCollateral: 0n }),
  e("Drawn", { round: 2, winner: KETUA, toClaim: 198_000_000n, withheld: 0n, fee: 2_000_000n, fallbackSeed: true }),
  e("Contributed", { round: 3, member: KETUA }),
  e("Claimed", { member: KETUA, amount: 198_000_000n }),
  e("Contributed", { round: 3, member: UJI3 }),
  e("Contributed", { round: 3, member: UJI2 }),
];
// blok kocok terakhir: Drawn, pelunasan, dan grup selesai dalam satu transaksi
const kocokTerakhir: Peristiwa[] = [
  e("Drawn", { round: 3, winner: UJI2, toClaim: 297_000_000n, withheld: 0n, fee: 3_000_000n, fallbackSeed: false }),
  e("DebtsSettled", { paid: C, uncovered: 0n, fines: 20_000_000n }),
  e("GroupCompleted", {}),
];

// keadaan getMember on-chain tepat sesudah kocok terakhir, sebelum ada yang menarik
const chain = [
  { address: KETUA, collateral: C, withheld: 0n, claimable: 120_000_000n },
  { address: UJI2, collateral: 0n, withheld: 0n, claimable: 177_000_000n },
  { address: UJI3, collateral: C, withheld: C, claimable: 0n },
];

test("event lengkap: buku besar cocok, pembayar denda mendapat rincian, dan tidak perlu dibaca ulang", () => {
  const buku = putarBukuBesar([...sampaiPutaran2, ...kocokTerakhir], C);
  assert.equal(bukuCocok(buku, chain), true);
  assert.deepEqual(rincianPenarikan(buku, UJI2), [
    ["hadiah", 297_000_000n],
    ["pelunasan utang", -C],
    ["denda antrean", -20_000_000n],
  ]);
  assert.equal(bukuPerluDibacaUlang(3, buku, chain), false);
});

test("log blok kocok terakhir belum terbaca: buku besar tidak cocok dan harus dibaca ulang", () => {
  const buku = putarBukuBesar(sampaiPutaran2, C);
  assert.equal(bukuCocok(buku, chain), false);
  assert.equal(bukuPerluDibacaUlang(3, buku, chain), true);
});

test("pembacaan gagal (belum ada buku besar): dibaca ulang; grup belum selesai atau anggota belum dimuat: tidak", () => {
  assert.equal(bukuPerluDibacaUlang(3, undefined, chain), true);
  assert.equal(bukuPerluDibacaUlang(2, undefined, chain), false);
  assert.equal(bukuPerluDibacaUlang(3, undefined, []), false);
});

test("layar grup membaca ulang buku besar selama belum cocok, bukan sekali saat status berubah", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /bukuPerluDibacaUlang\(/);
});

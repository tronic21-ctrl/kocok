// Temuan 2 dan 3 uji testnet grup 3: (2) kalimat potongan muncul dua kali (banner atas dan bagian "Setoran yang diambil
// otomatis"); banner cukup versi pendek. (3) Kartu Selamat dan banner potongan putaran sebelumnya tetap paling atas walau
// sudah tidak ada yang perlu dilakukan; sekarang diciutkan jadi satu baris riwayat.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { bannerPotonganRingkas, kartuSelamatRingkas } from "../src/logika/aturan.ts";
import { aturSimbolToken } from "../src/logika/format.ts";
import { kalimatPotonganPendek } from "../src/logika/kalimat.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../src/logika/tipe.ts";

aturSimbolToken("MockQUSDC");
const C = 100_000_000n;
const A = "0x1111111111111111111111111111111111111111" as Address;
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 3n, creator: A, size: 3, round: 2, unwonActive: 2, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [A], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 1, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: C, withheld: C, claimable: 197_000_000n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});
const u1: Undian = { putaran: 1, pemenang: A, bisaDitarik: 197_000_000n, ditahan: C, upah: 3_000_000n, cadangan: false };

test("banner potongan versi pendek, rincian tetap di bagiannya", () => {
  assert.equal(
    kalimatPotonganPendek({ putaran: 1, dariDitahan: 0n, dariJaminan: C }),
    'Kamu belum setor di putaran 1, jadi setoranmu diambil otomatis saat kocok. Rinciannya di bagian "Setoran yang diambil otomatis".',
  );
  assert.equal(
    kalimatPotonganPendek({ putaran: 2, dariDitahan: 0n, dariJaminan: 0n }),
    'Kamu belum setor di putaran 2, dan tidak ada jaminan yang bisa diambil saat kocok. Rinciannya di bagian "Setoran yang diambil otomatis".',
  );
});

test("kartu Selamat: tetap kartu selama hadiah belum ditarik, satu baris riwayat sesudah ditarik", () => {
  assert.equal(kartuSelamatRingkas(u1, g(), m(), 0n), undefined);
  // jumlah yang sudah ditarik cukup disebut sekali, di Uangku (keputusan Riko sesudah tahap 1 dua bahasa)
  assert.equal(kartuSelamatRingkas(u1, g(), m({ claimable: 0n }), 197_000_000n), "Putaran 1: kamu dapat giliran.");
  assert.equal(kartuSelamatRingkas(u1, g(), undefined, 0n), undefined, "anggota lain: judul pemenang tetap");
  const selesai = g({ status: STATUS.Completed, round: 1 });
  // grup selesai: jumlah yang sudah ditarik cukup disebut sekali, di Uangku (dua bahasa, tahap 1; izin Riko)
  assert.equal(kartuSelamatRingkas(u1, selesai, m({ claimable: 0n, collateral: 0n, withheld: 0n }), 297_000_000n), "Putaran 1: kamu dapat giliran.");
  assert.equal(kartuSelamatRingkas(u1, selesai, m({ claimable: 0n }), 197_000_000n), undefined, "grup selesai, masih ada sisa: kartu tetap");
});

test("banner potongan: tetap selama fase setor dan belum setor, satu baris riwayat sesudahnya", () => {
  const p = { putaran: 1, dariDitahan: 0n, dariJaminan: C };
  const biasa = m({ won: false, wonRound: 0, withheld: 0n, claimable: 0n, collateral: 0n });
  assert.equal(bannerPotonganRingkas(p, g(), biasa, "setor"), undefined);
  assert.equal(bannerPotonganRingkas(p, g(), { ...biasa, lastPaidRound: 2 }, "setor"), "Putaran 1: setoranmu diambil otomatis saat kocok.");
  assert.equal(bannerPotonganRingkas(p, g(), biasa, "buka"), "Putaran 1: setoranmu diambil otomatis saat kocok.");
  assert.equal(bannerPotonganRingkas({ ...p, dariJaminan: 0n }, g(), biasa, "buka"), "Putaran 1: tidak ada jaminan yang bisa diambil saat kocok.");
});

test("layar grup memakai versi pendek dan baris riwayat", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /kalimatPotonganPendek\(/);
  assert.match(src, /kartuSelamatRingkas\(/);
  assert.match(src, /bannerPotonganRingkas\(/);
});

// Dua bahasa, perbaikan teks sesudah tahap 1 (keputusan Riko):
// (1) "X MockQUSDC sudah kamu tarik" tampil sekali saja, di Uangku, bukan juga di baris riwayat kartu Selamat.
// (2) "Putaran N: tidak ada jaminan yang bisa diambil saat kocok." tidak tampil di grup yang sudah selesai: artinya
//     "kamu tidak setor di putaran N dan jaminan (serta uang ditahan) sudah habis, jadi tidak ada yang bisa diambil
//     otomatis", dan akibatnya (setoran itu jadi utang yang dipotong dari hadiah) sudah dijelaskan lengkap di Uangku,
//     bagian "Setoran yang diambil otomatis". Di grup selesai tidak ada lagi yang bisa dilakukan anggota.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { aturBahasa } from "../src/bahasa/index.ts";
import { bannerPotonganRingkas, kartuSelamatRingkas, uangkuBisaDitarik } from "../src/logika/aturan.ts";
import { aturSimbolToken } from "../src/logika/format.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../src/logika/tipe.ts";

aturSimbolToken("MockQUSDC");
const C = 100_000_000n;
const A = "0x1111111111111111111111111111111111111111" as Address;
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 3n, creator: A, size: 3, round: 3, unwonActive: 0, feeBps: 100, status: STATUS.Completed, contribution: C, minCollateral: C,
  contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [A], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 2, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 1, collateral: 0n, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});
const u1: Undian = { putaran: 1, pemenang: A, bisaDitarik: 197_000_000n, ditahan: C, upah: 3_000_000n, cadangan: false };

/** Semua teks atas layar dan Uangku untuk grup selesai yang uangnya sudah ditarik semua. */
function teksLayar(ditarik: bigint): string[] {
  const u = uangkuBisaDitarik(g(), m(), undefined, ditarik);
  return [kartuSelamatRingkas(u1, g(), m(), ditarik) ?? "", u.jumlah, ...u.catatan];
}

test("grup selesai: jumlah yang sudah ditarik disebut sekali, di Uangku", () => {
  const teks = teksLayar(297_000_000n);
  assert.equal(teks[0], "Putaran 1: kamu dapat giliran.");
  assert.equal(teks.filter((t) => /sudah kamu tarik/.test(t)).length, 1);
  assert.ok(teks.slice(1).includes("297 MockQUSDC sudah kamu tarik."), "disebut di Uangku");
  aturBahasa("en");
  try {
    const en = teksLayar(297_000_000n);
    assert.equal(en[0], "Round 1: you got your turn.");
    assert.equal(en.filter((t) => /You have withdrawn/.test(t)).length, 1);
  } finally {
    aturBahasa("id");
  }
});

test("grup berjalan: baris riwayat juga tanpa jumlah, jumlahnya di Uangku (keputusan Riko sesudah tahap 1)", () => {
  const berjalan = g({ status: STATUS.Active, round: 2 });
  const an = m({ lastPaidRound: 2 });
  assert.equal(kartuSelamatRingkas(u1, berjalan, an, 197_000_000n), "Putaran 1: kamu dapat giliran.");
  assert.deepEqual(uangkuBisaDitarik(berjalan, an, undefined, 197_000_000n).catatan, ["197 MockQUSDC sudah kamu tarik."]);
});

test("grup selesai: baris tidak ada jaminan yang bisa diambil tidak tampil; grup berjalan tetap", () => {
  const kosong = { putaran: 2, dariDitahan: 0n, dariJaminan: 0n, pernahMenang: true };
  assert.equal(bannerPotonganRingkas(kosong, g(), m(), "selesai"), null, "grup selesai: tidak tampil");
  // ada yang diambil: di grup selesai juga tidak tampil (keputusan Riko sesudah tahap 1), rinciannya di Uangku
  assert.equal(bannerPotonganRingkas({ ...kosong, dariJaminan: C }, g(), m(), "selesai"), null);
  // grup selesai yang masih punya uang untuk ditarik: banner lengkap seperti sebelumnya
  assert.equal(bannerPotonganRingkas(kosong, g(), m({ collateral: C }), "selesai"), undefined);
  // grup berjalan: baris lama tetap (masih ada putaran berikutnya)
  const berjalan = g({ status: STATUS.Active, round: 3 });
  assert.equal(bannerPotonganRingkas(kosong, berjalan, m({ lastPaidRound: 3 }), "setor"), "Putaran 2: tidak ada uang ditahan atau jaminan yang bisa diambil saat kocok.");
  // layar menyembunyikan baris kalau hasilnya null
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /ringkasPotongan === null \? null :/);
});

test("bahasa Inggris: dekat tombol tanda tangan amplop dan tautan Telegram, disebut bahwa pesan dompet berbahasa Indonesia", async () => {
  const { KAMUS } = await import("../src/bahasa/index.ts");
  assert.equal(KAMUS.id.ui.komponen.pesanDompetIndonesia, "", "tidak perlu di bahasa Indonesia");
  assert.match(KAMUS.en.ui.komponen.pesanDompetIndonesia, /Indonesian/);
  const komponen = readFileSync(new URL("../src/ui/komponen.tsx", import.meta.url), "utf8");
  const amplop = komponen.slice(komponen.indexOf("export function PeringatanAmplop"));
  assert.match(amplop.slice(0, amplop.indexOf("\n}\n")), /t\.pesanDompetIndonesia && <p className="catatan">/);
  assert.match(readFileSync(new URL("../src/ui/Tautkan.tsx", import.meta.url), "utf8"), /ui\.komponen\.pesanDompetIndonesia && <p className="catatan">/);
});

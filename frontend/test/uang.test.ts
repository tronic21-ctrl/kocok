// Prioritas 1 dari uji testnet: informasi uang harus mengikuti angka sebenarnya, dan undian cadangan tidak
// boleh ditampilkan sebagai "Tidak ikut undian".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import type { Address } from "viem";
import { daftarAksi } from "../src/logika/aturan.ts";
import { akibatTarikHadiah, sumberSetoranTerlewat, TEKS_UNDIAN_CADANGAN } from "../src/logika/kalimat.ts";
import { statusAnggota, undianCadangan } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const A = "0x1111111111111111111111111111111111111111" as Address;
const B = "0x2222222222222222222222222222222222222222" as Address;
const D = "0x3333333333333333333333333333333333333333" as Address;
const C = 100_000_000n;
const BATAS = 1_794_632_400n;

const grup = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: A, size: 3, round: 2, unwonActive: 2, feeBps: 100, status: STATUS.Active, contribution: C,
  minCollateral: C, contributeDeadline: BATAS - 3600n, revealDeadline: BATAS, pot: 0n, coverageBps: 10_000,
  deferredCount: 0, uncoveredDebt: 0n, members: [A, B, D], period: 3600n, revealWindow: 3600n, ...o,
});
const anggota = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 2, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

test("sumber setoran terlewat mengikuti urutan kontrak: uang ditahan, lalu jaminan, lalu utang atau antre", () => {
  const s = (won: boolean, withheld: bigint, collateral: bigint) => sumberSetoranTerlewat({ won, withheld, collateral }, C);
  assert.equal(s(true, 2n * C, C), "setoran diambil dari uangmu yang ditahan");
  assert.equal(s(true, 0n, C), "setoran diambil dari jaminanmu", "uang ditahan 0: sebut jaminan, bukan uang ditahan");
  assert.equal(s(true, C / 2n, C), "setoran diambil dari uangmu yang ditahan, kurangnya dari jaminanmu");
  assert.equal(s(true, C / 2n, 0n), "setoran diambil dari uangmu yang ditahan, dan kekurangannya jadi utangmu");
  assert.equal(s(true, 0n, C / 2n), "setoran diambil dari jaminanmu, dan kekurangannya jadi utangmu");
  assert.equal(s(true, 0n, 0n), "seluruh setoran jadi utangmu, dipotong dari hadiahmu");
  assert.equal(s(false, 0n, C), "setoran diambil dari jaminanmu");
  assert.match(s(false, 0n, C / 2n), /^setoran diambil dari jaminanmu, tapi tidak cukup, jadi kamu pindah ke antrean terakhir/);
  assert.match(s(false, 0n, 0n), /^kamu pindah ke antrean terakhir/);
});

test("pemenang dengan uang ditahan 0: tombol setor menyebut jaminan, tarik hadiah tidak menyebut bagian yang ditahan", () => {
  const g = grup();
  const setor = daftarAksi(g, anggota(A, { won: true, wonRound: 1, lastPaidRound: 1, withheld: 0n }), BATAS - 7200n)[0]!;
  assert.equal(setor.jenis, "setor");
  assert.match(setor.akibat, /setoran diambil dari jaminanmu\.$/);
  assert.doesNotMatch(setor.akibat + setor.penjelasan, /ditahan/);

  const ditahan = daftarAksi(g, anggota(A, { won: true, wonRound: 1, lastPaidRound: 1, withheld: 2n * C }), BATAS - 7200n)[0]!;
  assert.match(ditahan.akibat, /setoran diambil dari uangmu yang ditahan\.$/);

  const tarik0 = daftarAksi(g, anggota(A, { won: true, wonRound: 1, claimable: C, withheld: 0n }), BATAS - 7200n).find((a) => a.jenis === "tarik-hadiah")!;
  assert.equal(tarik0.akibat, "Uang giliranmu pindah ke dompetmu.");
  assert.equal(akibatTarikHadiah(C), "Uang giliranmu pindah ke dompetmu. Bagian yang ditahan tetap menjamin setoranmu berikutnya.");
});

test("kalimat keluar tidak terbaca seolah jaminan sudah dikembalikan", () => {
  const keluar = daftarAksi(grup({ status: STATUS.Open }), anggota(A), 0n).find((a) => a.jenis === "keluar")!;
  assert.equal(keluar.akibat, "Kalau keluar, jaminanmu kembali utuh ke dompetmu.");
});

test("tidak ada yang membuka amplop: undian cadangan, calon yang belum dapat giliran tertulis ikut undian cadangan, pemenang lama tertulis sudah dapat giliran", () => {
  const g = grup();
  const daftar = [anggota(A, { won: true, wonRound: 1 }), anggota(B), anggota(D, { commitRound: 1, lastPaidRound: 1 })];
  const sesudahBatas = "siap-dikocok" as const;
  assert.equal(undianCadangan(g, daftar, sesudahBatas), true);
  assert.equal(undianCadangan(g, daftar, "buka"), false, "belum pasti selama waktu buka belum habis");
  assert.deepEqual(
    daftar.map((m) => statusAnggota(g, m, sesudahBatas, true).teks),
    ["Sudah dapat giliran (putaran 1)", "Ikut undian cadangan", "Ikut undian cadangan"],
  );
  assert.ok(!daftar.some((m) => statusAnggota(g, m, sesudahBatas, true).teks.includes("Tidak ikut undian")));
  assert.match(TEKS_UNDIAN_CADANGAN, /^Tidak ada yang membuka amplop\. Undian memakai cara cadangan/);
});

test("ada yang membuka amplop: undian biasa, yang tidak membuka memang tidak ikut", () => {
  const g = grup();
  const daftar = [anggota(A, { revealedRound: 2 }), anggota(B)];
  assert.equal(undianCadangan(g, daftar, "siap-dikocok"), false);
  assert.deepEqual(daftar.map((m) => statusAnggota(g, m, "siap-dikocok", false).teks), ["Ikut undian", "! Tidak ikut undian"]);
});

test("fase buka: yang tidak setor ditandai tidak menyerahkan amplop, bukan tidak ikut undian", () => {
  const s = statusAnggota(grup(), anggota(B, { commitRound: 1, lastPaidRound: 1 }), "buka", false);
  assert.equal(s.teks, "! Tidak setor, setoran diambil dari jaminan saat kocok");
  assert.equal(statusAnggota(grup(), anggota(B, { won: true, wonRound: 1 }), "buka", false).teks, "Sudah dapat giliran (putaran 1)");
});

test("baris status tidak pernah ada di antara tombol dan kalimat akibatnya", () => {
  const folder = new URL("../src/ui/", import.meta.url);
  for (const nama of readdirSync(folder).filter((f) => f.endsWith(".tsx"))) {
    const isi = readFileSync(new URL(nama, folder), "utf8");
    for (const m of isi.matchAll(/<StatusTransaksi\b|\{status\}/g)) {
      const sesudah = isi.slice(m.index!, m.index! + 250);
      assert.doesNotMatch(sesudah, /className="akibat"/, `${nama}: status muncul sebelum kalimat akibat`);
    }
  }
});

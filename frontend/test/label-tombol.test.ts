// Uji pratinjau desain di HP 360 px: "Tarik semua sisa uang 207 MockQUSDC" patah jadi dua baris. Tombol memakai label
// pendek (Aksi.tombol) dengan jumlah uang yang sama persis dengan label lengkap; label lengkap tetap dipakai sebagai
// nama aksi. Lebar sungguhan di Chrome diukur di test/tampilan/layar-aplikasi-360.tampilan.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { daftarAksi } from "../src/logika/aturan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const C = 100_000_000n;
const A = "0x1111111111111111111111111111111111111111" as Address;
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: A, size: 3, round: 3, unwonActive: 0, feeBps: 100, status: STATUS.Completed, contribution: C, minCollateral: C,
  contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [A], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: 0n, withheld: 0n, claimable: 207_000_000n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});
const jumlah = (t: string) => /\d[\d.,]* \S*QUSDC/.exec(t)?.[0];

test("label tombol pendek dengan jumlah yang sama dengan label lengkap", () => {
  const tarik = daftarAksi(g(), m(), 0n).find((a) => a.jenis === "tarik-sisa")!;
  assert.equal(tarik.tombol, "Tarik 207 QUSDC");
  assert.equal(jumlah(tarik.tombol!), jumlah(tarik.label));

  const buka = g({ status: STATUS.Open, round: 0, members: [] });
  const gabung = daftarAksi(buka, undefined, 0n).find((a) => a.jenis === "gabung")!;
  assert.equal(gabung.tombol, "Gabung, titip 100 QUSDC");
  assert.equal(jumlah(gabung.tombol!), jumlah(gabung.label));
});

test("layar grup memakai label pendek untuk tombol, dan Tarik hadiah tombol kedua, bukan tautan", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /label: a\.tombol \?\? a\.label/);
  assert.match(src, /<BlokAksi aksi=\{sebagaiTombol\(utama\)\}/);
  assert.match(src, /a\.jenis === "tarik-hadiah" \? \([\s\S]*?<button className="kedua"/);
});

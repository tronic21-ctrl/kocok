// Landing dua bahasa (tahap 2): isi bahasa Inggris berbentuk sama dengan isi Indonesia, angka bukti dari BUKTI_UJI
// dengan format Inggris, aturan denda sama dengan aplikasi, dan teks yang menyebut testnet dikumpulkan di satu tempat
// per bahasa (kunci `jaringan`) supaya mudah diganti sesudah mainnet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KAMUS } from "../src/bahasa/index.ts";
import { landingEn } from "../src/bahasa/landing-en.ts";
import { landingId } from "../src/bahasa/landing-id.ts";
import { MEMUAT } from "../src/bahasa/memuat.ts";
import * as isi from "../src/landing/isi.ts";

const ID = isi.isiLanding("id");
const EN = isi.isiLanding("en");

function semuaTeks(x: unknown): string[] {
  if (typeof x === "string") return [x];
  if (Array.isArray(x)) return x.flatMap(semuaTeks);
  if (x && typeof x === "object") return Object.values(x).flatMap(semuaTeks);
  return [];
}
function bentuk(o: unknown, awal = ""): string[] {
  if (Array.isArray(o)) return [`${awal}:array${o.length}`];
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => bentuk(v, awal ? `${awal}.${k}` : k)).sort();
  return [`${awal}:${typeof o}`];
}

test("ekspor bernama isi.ts tetap versi Indonesia, sama dengan isiLanding('id')", () => {
  assert.deepEqual(semuaTeks(isi.HERO), semuaTeks(ID.HERO));
  assert.deepEqual(semuaTeks(isi.RISIKO), semuaTeks(ID.RISIKO));
  assert.deepEqual(semuaTeks(isi.TANYA), semuaTeks(ID.TANYA));
  assert.equal(isi.TOMBOL_APLIKASI, "Buka aplikasi");
  assert.equal(isi.BUKTI_UJI.label, ID.BUKTI_UJI.label);
});

test("kamus landing Inggris punya kunci, jumlah kartu, dan jenis nilai yang sama", () => {
  assert.deepEqual(bentuk(landingEn), bentuk(landingId));
  assert.deepEqual(bentuk(EN.BUKTI_UJI), bentuk(ID.BUKTI_UJI));
  assert.deepEqual(MEMUAT, { id: "Memuat Kocok...", en: "Loading Kocok..." });
});

test("angka bukti bahasa Inggris dari BUKTI_UJI yang sama, dengan koma ribuan", () => {
  assert.deepEqual(EN.BUKTI_UJI.anggota.map((a) => [a.huruf, a.selisih, a.saldoAwal, a.saldoAkhir]), ID.BUKTI_UJI.anggota.map((a) => [a.huruf, a.selisih, a.saldoAwal, a.saldoAkhir]));
  assert.equal(EN.BUKTI.saldo(1_015, 1_043), "Wallet balance 1,015 to 1,043");
  assert.equal(ID.BUKTI.saldo(1_015, 1_043), "Saldo dompet 1.015 jadi 1.043");
  assert.equal(EN.BUKTI.ringkas[0]!.teks, "sum of all differences: -32, -3, +28, and a draw fee of +7 for the keeper. No money was lost or created.");
  assert.equal(EN.BUKTI.lead, "Three members, a contribution of 100 per round. One member never contributed and never came back.");
  assert.equal(isi.angkaIndonesia(3_000, false, "en"), "3,000");
  assert.equal(isi.angkaIndonesia(3_000), "3.000");
});

test("FAQ denda bahasa Inggris memakai kalimat aturan yang sama dengan aplikasi", () => {
  const denda = EN.TANYA.daftar[0]!;
  assert.ok(denda.jawab.endsWith(KAMUS.en.buku.aturanDenda));
  assert.equal(EN.TANYA.daftar.length, ID.TANYA.daftar.length);
});

test("teks testnet di luar bukti uji hanya di kunci jaringan, satu tempat per bahasa", () => {
  for (const k of [landingId, landingEn]) {
    const { jaringan, bukti, ...lain } = k;
    assert.ok(semuaTeks(jaringan).some((t) => /testnet/.test(t)));
    // bukti uji memang dilakukan di testnet: tetap benar sesudah mainnet
    assert.match(bukti.labelUji, /testnet/);
    for (const t of semuaTeks(lain)) assert.doesNotMatch(t, /testnet|token uji|test token|MockQUSDC/i, t);
  }
});

test("bahasa Inggris: tanpa em dash, tanpa kata pot, tanpa kata Indonesia, frasa sorotan hero tanpa huruf berekor", () => {
  const teks = semuaTeks(landingEn);
  assert.ok(teks.length > 40);
  for (const t of teks) {
    assert.doesNotMatch(t, /[—–]/, t);
    assert.doesNotMatch(t, /\bpot\b/i, t);
    assert.doesNotMatch(t, /\b(yang|dan|tidak|setor|jaminan|putaran|anggota|ketua)\b/, t);
  }
  assert.doesNotMatch(landingEn.hero.judulSorot, /[gjpqy,;]/);
  assert.match(landingEn.hero.lead, /^An arisan is a rotating savings group\./, "arisan dijelaskan di penyebutan pertama");
  for (const f of ["../src/bahasa/landing-id.ts", "../src/bahasa/landing-en.ts"]) {
    assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /[—–]/, f);
  }
});

test("landing: tombol ID / EN di navigasi, ganti bahasa memasang ulang isi dan menyimpan pilihan", () => {
  const src = readFileSync(new URL("../src/landing/Landing.tsx", import.meta.url), "utf8");
  assert.match(src, /<TombolBahasa bahasa=\{bahasa\} ganti=\{ganti\} label=\{k\.pilihBahasa\} kelas="kl-bahasa" \/>/);
  assert.match(src, /<IsiLanding key=\{bahasa\}/);
  assert.match(src, /simpanBahasa\(b\)/);
  assert.match(src, /bahasaTersimpan\(\)/);
});

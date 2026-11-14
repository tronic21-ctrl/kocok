// Isi landing tanpa browser: angka bukti hanya dari satu konstanta, teks risiko dan denda sesuai aturan terbaru, tidak
// ada kata "pot" atau em dash, tombol Buka aplikasi menuju rute aplikasi, dan aturan animasi (gsap.matchMedia,
// SplitText di-revert, hanya transform dan opacity). Tampilan sungguhan diuji di landing-headless.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as isi from "../src/landing/isi.ts";
import { ATURAN_DENDA_ANTREAN } from "../src/logika/bukubesar.ts";

const { BUKTI_UJI, RISIKO, TANYA, angkaIndonesia } = isi;
const baca = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const SUMBER = { isi: baca("../src/landing/isi.ts"), landing: baca("../src/landing/Landing.tsx"), animasi: baca("../src/landing/animasi.ts"), css: baca("../src/landing/landing.css") };

/** Semua string di modul isi (rekursif), yaitu teks yang tampil di landing. */
function semuaTeks(x: unknown): string[] {
  if (typeof x === "string") return [x];
  if (Array.isArray(x)) return x.flatMap(semuaTeks);
  if (x && typeof x === "object") return Object.values(x).flatMap(semuaTeks);
  return [];
}

test("angka bukti grup 3 dari satu konstanta, dan totalnya cocok", () => {
  assert.equal(BUKTI_UJI.label, "QIE testnet, 11-12 November 2026, token uji MockQUSDC");
  assert.deepEqual(BUKTI_UJI.anggota.map((a) => [a.huruf, a.selisih]), [["A", -32], ["B", -3], ["C", 28]]);
  assert.deepEqual(BUKTI_UJI.anggota.map((a) => a.warna), ["rugi", "netral", "untung"]);
  assert.equal(BUKTI_UJI.totalSebelum, 3_000);
  assert.equal(BUKTI_UJI.sisaKontrak, 0);
  // total sebelum = saldo awal semua anggota; total sesudah = saldo akhir anggota + upah kocok yang keluar ke keeper
  assert.equal(BUKTI_UJI.totalSebelum, BUKTI_UJI.jumlahAnggota * BUKTI_UJI.saldoAwal);
  const akhirAnggota = BUKTI_UJI.anggota.reduce((s, a) => s + BUKTI_UJI.saldoAwal + a.selisih, 0);
  assert.equal(akhirAnggota + BUKTI_UJI.upahKocok, BUKTI_UJI.totalSesudah);
  assert.equal(BUKTI_UJI.totalSesudah, BUKTI_UJI.totalSebelum);
  assert.equal(BUKTI_UJI.anggota.length, BUKTI_UJI.jumlahAnggota);
});

test("komponen tidak menulis angka bukti sendiri", () => {
  // angka -32, -3, +28, 3.000, dan 7 hanya boleh datang dari BUKTI_UJI: teks JSX di Landing.tsx tidak berisi angka,
  // dan angkaIndonesia hanya dipanggil dengan nilai dari konstanta itu
  const teksJsx = [...SUMBER.landing.matchAll(/(?<!=)>([^<>{}();=]+)</g)].map((m) => m[1]!.trim()).filter(Boolean);
  for (const t of teksJsx) assert.doesNotMatch(t, /\d/, `teks JSX berisi angka: ${t}`);
  const panggilan = [...SUMBER.landing.matchAll(/angkaIndonesia\(([^)]*)\)/g)].map((m) => m[1]!);
  assert.ok(panggilan.length >= 1);
  for (const p of panggilan) assert.match(p, /^(a\.selisih|BUKTI_UJI\.)/, p);
  assert.match(SUMBER.landing, /BUKTI_UJI\.anggota\.map/);
  assert.match(SUMBER.landing, /\{BUKTI_UJI\.label\}/);
  assert.equal(angkaIndonesia(-32, true), "-32");
  assert.equal(angkaIndonesia(-3, true), "-3");
  assert.equal(angkaIndonesia(28, true), "+28");
  assert.equal(angkaIndonesia(3_000), "3.000");
  assert.equal(angkaIndonesia(0, true), "0");
  assert.equal(angkaIndonesia(1_234_567), "1.234.567");
});

test("tidak ada kata pot dan tidak ada em dash di teks landing", () => {
  const teks = semuaTeks(isi);
  assert.ok(teks.length > 40);
  for (const t of teks) {
    assert.doesNotMatch(t, /\bpot\b/i, t);
    assert.doesNotMatch(t, /[—–]/, t);
  }
  for (const [nama, src] of Object.entries(SUMBER)) {
    assert.doesNotMatch(src, /\bpot\b/i, nama);
    assert.doesNotMatch(src, /[—–]/, nama);
  }
});

test("tiga kartu risiko: dua kalimat wajib apa adanya, kartu ketiga menyebut dompet ganda dan QUSDC", () => {
  assert.equal(RISIKO.kartu.length, 3);
  assert.equal(
    RISIKO.kartu[0].teks,
    "Kalau tidak ada yang membuka amplop, undian memakai cara cadangan yang hasilnya bisa diketahui atau diatur sebelum kocok. Cukup satu orang membuka amplop supaya undiannya benar-benar acak.",
  );
  assert.equal(
    RISIKO.kartu[1].teks,
    "Anggota yang membuka amplop paling akhir bisa memilih siapa orang lain yang menang, tapi tidak bisa memenangkan dirinya atau mengambil uang. Siapa yang menahan amplop terlihat oleh semua anggota.",
  );
  assert.match(RISIKO.kartu[2].teks, /dua dompet/);
  assert.match(RISIKO.kartu[2].teks, /QUSDC/);
});

test("FAQ denda memakai kalimat aturan yang sama dengan aplikasi", () => {
  const denda = TANYA.daftar.find((t) => /tidak bisa setor/.test(t.tanya));
  assert.ok(denda);
  assert.ok(denda.jawab.includes(ATURAN_DENDA_ANTREAN));
  // aturan terbaru: 10% per putaran tidak setor, termasuk yang ditutup jaminan dan putaran giliran sendiri, ke penanggung
  assert.match(ATURAN_DENDA_ANTREAN, /denda 10% setoran untuk setiap putaran yang tidak ia setor/);
  assert.match(ATURAN_DENDA_ANTREAN, /termasuk yang ditutup jaminan dan putaran gilirannya sendiri/);
  assert.match(ATURAN_DENDA_ANTREAN, /Denda diberikan ke anggota yang menanggung kekurangan setorannya/);
  assert.match(SUMBER.isi, /\$\{ATURAN_DENDA_ANTREAN\}/);
});

test("semua tombol Buka aplikasi menuju rute aplikasi", () => {
  const tombol = [...SUMBER.landing.matchAll(/<a href=\{?"?([^\s>"}]+)"?\}?[^>]*data-buka-aplikasi[^>]*>\s*\{TOMBOL_APLIKASI\}/g)];
  assert.equal(tombol.length, 3);
  for (const t of tombol) assert.equal(t[1], "RUTE_APLIKASI");
  assert.equal(isi.RUTE_APLIKASI, "#/aplikasi");
  assert.equal(isi.TOMBOL_APLIKASI, "Buka aplikasi");
});

test("animasi hanya lewat gsap.matchMedia, SplitText di-revert, dan hanya transform serta opacity", () => {
  const a = SUMBER.animasi;
  assert.match(a, /gsap\.matchMedia\(\)/);
  assert.match(a, /"\(prefers-reduced-motion: no-preference\)"/);
  assert.match(a, /mm\.add\(BOLEH_GERAK,/);
  assert.match(a, /mm\.revert\(\)/);
  // setiap SplitText punya revert di onComplete-nya
  const pecah = [...a.matchAll(/const (\w+) = new SplitText\(/g)].map((m) => m[1]!);
  assert.equal(pecah.length, 2);
  for (const nama of pecah) assert.match(a, new RegExp(`onComplete: \\(\\) => ${nama}\\.revert\\(\\)`), nama);
  // properti tata letak tidak pernah dianimasikan
  assert.doesNotMatch(a, /\b(width|height|top|left|right|bottom|margin\w*|padding\w*|fontSize|lineHeight)\s*:/);
  // GSAP tidak ikut ke bundel aplikasi: diperiksa dari hasil build di landing-headless.test.ts
  // tanpa gerak: CSS mematikan semua animasi dan transisi landing
  assert.match(SUMBER.css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.kl \*, \.kl \*::before, \.kl \*::after \{ animation: none !important; transition: none !important; \}/);
});

test("font di-host sendiri, tidak memakai Google Fonts", () => {
  assert.match(SUMBER.landing, /import "@fontsource\/anton\/latin-400\.css";/);
  assert.match(SUMBER.landing, /import "@fontsource\/dm-sans\/latin-400\.css";/);
  for (const src of [...Object.values(SUMBER), baca("../index.html")]) assert.doesNotMatch(src, /fonts\.(googleapis|gstatic)\.com/);
});

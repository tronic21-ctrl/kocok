// Isi landing tanpa browser: angka bukti hanya dari satu konstanta, teks risiko dan denda sesuai aturan terbaru, tidak
// ada kata "pot" atau em dash, tombol Buka aplikasi menuju rute aplikasi, dan aturan animasi (gsap.matchMedia,
// SplitText di-revert, hanya transform dan opacity). Tampilan sungguhan diuji di test/tampilan/landing.tampilan.ts (npm run test:tampilan).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as isi from "../src/landing/isi.ts";
import { ATURAN_DENDA_ANTREAN } from "../src/logika/bukubesar.ts";

const { BUKTI, BUKTI_UJI, RISIKO, TANYA, angkaIndonesia, jumlahSelisih } = isi;
const baca = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const SUMBER = { isi: baca("../src/landing/isi.ts"), landing: baca("../src/landing/Landing.tsx"), animasi: baca("../src/landing/animasi.ts"), css: baca("../src/landing/landing.css") };

/** Semua string di modul isi (rekursif), yaitu teks yang tampil di landing. */
function semuaTeks(x: unknown): string[] {
  if (typeof x === "string") return [x];
  if (Array.isArray(x)) return x.flatMap(semuaTeks);
  if (x && typeof x === "object") return Object.values(x).flatMap(semuaTeks);
  return [];
}

test("angka bukti grup 3 dari satu konstanta: saldo testnet, selisih, dan jumlah selisih 0", () => {
  assert.equal(BUKTI_UJI.label, "QIE testnet, 11-12 November 2026, token uji MockQUSDC");
  assert.deepEqual(BUKTI_UJI.anggota.map((a) => [a.huruf, a.selisih]), [["A", -32], ["B", -3], ["C", 28]]);
  assert.deepEqual(BUKTI_UJI.anggota.map((a) => a.warna), ["rugi", "netral", "untung"]);
  // saldo testnet yang dicek dengan cast balanceOf (12 November 2026)
  assert.deepEqual(BUKTI_UJI.anggota.map((a) => [a.dompet, a.saldoAwal, a.saldoAkhir]), [["Uji 2", 974, 942], ["Uji 3", 997, 994], ["Uji Ketua", 1_015, 1_043]]);
  assert.deepEqual(BUKTI_UJI.keeper, { saldoAwal: 14, saldoAkhir: 21, selisih: 7 });
  // selisih ditulis dua kali (saldo dan selisih), jadi salah ketik di salah satunya ketahuan
  for (const a of BUKTI_UJI.anggota) assert.equal(a.saldoAkhir - a.saldoAwal, a.selisih, a.huruf);
  assert.equal(BUKTI_UJI.keeper.saldoAkhir - BUKTI_UJI.keeper.saldoAwal, BUKTI_UJI.keeper.selisih);
  // tidak ada uang yang hilang atau muncul: semua selisih (anggota dan keeper) berjumlah 0, kontrak tersisa 0
  assert.equal(jumlahSelisih(), 0);
  assert.equal(BUKTI_UJI.sisaKontrak, 0);
  assert.equal(BUKTI_UJI.anggota.length, BUKTI_UJI.jumlahAnggota);
  assert.equal(BUKTI.ringkas[0]!.angka, "0");
  assert.match(BUKTI.ringkas[0]!.teks, /^jumlah semua selisih: -32, -3, \+28, dan upah kocok \+7 untuk keeper\. Tidak ada uang yang hilang atau muncul\.$/);
  assert.doesNotMatch(JSON.stringify(BUKTI), /3\.000/);
  assert.match(SUMBER.isi, /cast balanceOf pada\s+\* 12 November 2026/);
  assert.match(SUMBER.isi, /Simulasi anvil kasus C2/);
});

test("komponen tidak menulis angka bukti sendiri", () => {
  // angka -32, -3, +28, 3.000, dan 7 hanya boleh datang dari BUKTI_UJI: teks JSX di Landing.tsx tidak berisi angka,
  // dan angkaIndonesia hanya dipanggil dengan nilai dari konstanta itu
  const teksJsx = [...SUMBER.landing.matchAll(/(?<!=)>([^<>{}();=]+)</g)].map((m) => m[1]!.trim()).filter(Boolean);
  for (const t of teksJsx) assert.doesNotMatch(t, /\d/, `teks JSX berisi angka: ${t}`);
  const panggilan = [...SUMBER.landing.matchAll(/angkaIndonesia\(([^)]*)\)/g)].map((m) => m[1]!);
  assert.ok(panggilan.length >= 1);
  for (const p of panggilan) assert.match(p, /^(a\.selisih|BUKTI_UJI\.)/, p);
  assert.match(SUMBER.landing, /BUKTI\.saldo\(a\.saldoAwal, a\.saldoAkhir\)/);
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

test("frasa yang digaris bawahi di judul hero tidak punya huruf berekor ke bawah, jadi garisnya tidak menyentuh huruf", () => {
  assert.equal(isi.HERO.judulSorot, "tidak bisa");
  assert.doesNotMatch(isi.HERO.judulSorot, /[gjpqy,;]/);
});

test("empat kartu risiko: dua kalimat wajib apa adanya, lalu dompet ganda dan token QUSDC di kartu masing-masing", () => {
  assert.equal(RISIKO.kartu.length, 4);
  assert.equal(
    RISIKO.kartu[0].teks,
    "Kalau tidak ada yang membuka amplop, undian memakai cara cadangan yang hasilnya bisa diketahui atau diatur sebelum kocok. Cukup satu orang membuka amplop supaya undian tidak memakai cara cadangan.",
  );
  assert.equal(
    RISIKO.kartu[1].teks,
    "Anggota yang membuka amplop paling akhir bisa memilih siapa orang lain yang menang, tapi tidak bisa memenangkan dirinya atau mengambil uang. Siapa yang menahan amplop terlihat oleh semua anggota.",
  );
  // poin S uji pratinjau desain: kartu dompet ganda dan QUSDC dipisah, kalimatnya tidak diubah
  assert.equal(RISIKO.kartu[2].judul, "Dompet ganda");
  assert.equal(
    RISIKO.kartu[2].teks,
    "Kontrak tidak bisa tahu kalau dua dompet milik orang yang sama. Orang yang memegang dua dompet di satu grup bisa mengarahkan undian ke salah satu dompetnya, jadi ajak orang yang kamu kenal.",
  );
  assert.equal(RISIKO.kartu[3].judul, "Token QUSDC");
  // bagian QUSDC spesifik lagi, karena kuasa admin QUSDC sudah diperiksa di chain (docs/cek-qusdc-mainnet.md)
  assert.equal(
    RISIKO.kartu[3].teks,
    "Setoran memakai token QUSDC. Kami sudah memeriksa kontrak QUSDC langsung di chain: pengelolanya satu dompet biasa, dan dompet itu bisa memberi izin membakar token dari alamat mana pun, termasuk saldo di kontrak Kocok. Karena itu di mainnet kami mulai dengan jumlah kecil.",
  );
  assert.match(RISIKO.kartu[3].teks, /di chain/);
  assert.match(RISIKO.kartu[3].teks, /di mainnet kami mulai dengan jumlah kecil\.$/);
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
  // GSAP tidak ikut ke bundel aplikasi: diperiksa dari hasil build di test/tampilan/landing.tampilan.ts
  // semua animasi lewat GSAP: CSS landing tidak punya keyframes atau animation, hanya transisi tombol dan FAQ
  assert.doesNotMatch(SUMBER.css, /@keyframes/);
  assert.doesNotMatch(SUMBER.css.replace(/animation: none !important/, ""), /\banimation(-[a-z]+)?\s*:/);
  // tanpa gerak: CSS mematikan semua animasi dan transisi landing
  assert.match(SUMBER.css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.kl \*, \.kl \*::before, \.kl \*::after \{ animation: none !important; transition: none !important; \}/);
});

test("footer menautkan kode sumber di repo publik, dibuka di tab baru, di kedua bahasa", () => {
  assert.equal(isi.TAUTAN_KODE, "https://github.com/tronic21-ctrl/kocok");
  for (const jaringan of ["testnet", "mainnet"] as const) {
    for (const bahasa of ["id", "en"] as const) {
      const l = isi.isiLanding(bahasa, jaringan);
      assert.equal(l.KAKI.tautanKode, isi.TAUTAN_KODE);
      assert.equal(l.teks.kaki.tautan.kode, bahasa === "id" ? "Kode sumber" : "Source code");
    }
  }
  assert.match(SUMBER.landing, /<a href=\{KAKI\.tautanKode\} target="_blank" rel="noreferrer">\s*\{k\.kaki\.tautan\.kode\}/);
  assert.doesNotMatch(SUMBER.isi, /TODO\(repo publik\)/);
});

test("font di-host sendiri, tidak memakai Google Fonts", () => {
  assert.match(SUMBER.landing, /import "@fontsource\/anton\/latin-400\.css";/);
  assert.match(SUMBER.landing, /import "@fontsource\/dm-sans\/latin-400\.css";/);
  for (const src of [...Object.values(SUMBER), baca("../index.html")]) assert.doesNotMatch(src, /fonts\.(googleapis|gstatic)\.com/);
});

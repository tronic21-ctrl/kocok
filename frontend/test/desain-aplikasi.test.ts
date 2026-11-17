// Token desain di aplikasi (docs/desain/desain-kocok.md): token satu tempat, warna status hanya untuk status dengan
// titik dan kata, angka uang di tombol memakai DM Sans, pemberitahuan tanpa garis kiri dan tanpa bayangan, tidak ada
// teks krem atau putih di atas oranye, aplikasi tanpa GSAP, dan semua gerak mati saat prefers-reduced-motion.
// Tata letak sungguhan di Chrome 360 px diuji di test/tampilan/layar-aplikasi-360.tampilan.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { kataStatus, pisahAngka, tingkatStatus } from "../src/ui/status.ts";

const baca = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const TOKEN = baca("../src/token.css");
const APP = baca("../src/ui/styles.css");
const LANDING = baca("../src/landing/landing.css");

/** Aturan CSS sederhana: selektor dan isinya, tanpa @media dan @keyframes. */
function aturan(css: string): { selektor: string; isi: string }[] {
  const tanpaKomentar = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...tanpaKomentar.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => ({ selektor: m[1]!.trim(), isi: m[2]! }));
}

test("token desain hanya di src/token.css, dipakai landing dan aplikasi lewat @import", () => {
  for (const t of ["--kocok-ungu: #3c0d25", "--kocok-krem: #fff8e8", "--kocok-oranye: #ff6a4d", "--kocok-aman: #007956", "--kocok-perhatian: #953d00", "--kocok-bahaya: #bf000f", "--kocok-garis-tebal: 2px solid var(--kocok-ungu)", "--kocok-bayangan: 0 5px 0 0 var(--kocok-ungu)"]) {
    assert.ok(TOKEN.includes(`${t};`), t);
  }
  assert.match(LANDING, /^[\s\S]*?@import "\.\.\/token\.css";/);
  assert.match(APP, /@import "\.\.\/token\.css";/);
  // nilai token tidak disalin ke CSS lain
  for (const css of [APP, LANDING]) assert.doesNotMatch(css, /--kocok-[a-z-]+:\s*#/, "token didefinisikan ulang");
  assert.doesNotMatch(APP, /#0b3d5c|--laut/, "warna biru laut lama masih ada");
  // font aplikasi dari paket yang di-host sendiri, bukan Google
  assert.match(APP, /@import "@fontsource\/anton\/latin-400\.css";/);
  assert.match(APP, /@import "@fontsource\/dm-sans\/latin-400\.css";/);
  assert.doesNotMatch(APP, /fonts\.googleapis/);
});

test("Anton hanya untuk judul layar, judul kartu, tombol, dan label tab; angka uang DM Sans dengan angka rata", () => {
  const pakaiAnton = aturan(APP).filter((a) => /--kocok-huruf-judul|Anton/.test(a.isi)).map((a) => a.selektor);
  const boleh = /^(\.bilah h1|\.merek|\.sisa|button\.utama, button\.kedua|h2|\.inisial|\.info > \.tab)$/;
  for (const s of pakaiAnton) assert.match(s, boleh, `Anton dipakai di ${s}`);
  assert.match(APP, /body \{[^}]*font-family: var\(--kocok-huruf-teks\);[^}]*font-variant-numeric: tabular-nums;/);
  assert.match(APP, /\.angka \{ font-family: var\(--kocok-huruf-teks\);[^}]*font-variant-numeric: tabular-nums;/);
  assert.match(APP, /\.nilai \{[^}]*tabular-nums/);
});

test("angka uang di label tombol dipisah supaya memakai DM Sans", () => {
  assert.deepEqual(pisahAngka("Setor 100 MockQUSDC"), [{ teks: "Setor ", angka: false }, { teks: "100 MockQUSDC", angka: true }]);
  assert.deepEqual(pisahAngka("Tarik semua sisa uang 1.015,5 QUSDC"), [{ teks: "Tarik semua sisa uang ", angka: false }, { teks: "1.015,5 QUSDC", angka: true }]);
  assert.deepEqual(pisahAngka("Buka amplop"), [{ teks: "Buka amplop", angka: false }]);
  assert.equal(pisahAngka("Gabung dengan jaminan 100 MockQUSDC").map((p) => p.teks).join(""), "Gabung dengan jaminan 100 MockQUSDC");
  const komponen = baca("../src/ui/komponen.tsx");
  assert.match(komponen, /<TeksAngka teks=\{aksi\.label\} \/>/, "label tombol aksi memakai TeksAngka");
});

test("warna status: aman, perhatian, bahaya sesuai arti; tanda ! pindah ke dalam titik", () => {
  assert.equal(tingkatStatus({ teks: "Sudah setor", jenis: "baik" }), "baik");
  assert.equal(tingkatStatus({ teks: "! Belum setor", jenis: "perhatian" }), "perhatian");
  assert.equal(tingkatStatus({ teks: "! Belum buka", jenis: "perhatian" }), "perhatian");
  assert.equal(tingkatStatus({ teks: "! Tidak ikut undian", jenis: "perhatian" }), "perhatian");
  for (const t of ["! Tidak setor, setoran diambil dari jaminan saat kocok", "! Antre", "! Antre, belum setor", "! Dikeluarkan", "! Masuk antrean saat kocok (jaminan tidak cukup)", "! Dikeluarkan saat kocok (antrean penuh)"]) {
    assert.equal(tingkatStatus({ teks: t, jenis: "perhatian" }), "bahaya", t);
  }
  assert.equal(tingkatStatus({ teks: "Masuk antrean saat kocok, lalu dapat giliran putaran ini", jenis: "biasa" }), "biasa");
  assert.equal(kataStatus("! Belum setor"), "Belum setor");
  assert.equal(kataStatus("Sudah setor"), "Sudah setor");
  // setiap status punya titik dan kata
  const komponen = baca("../src/ui/komponen.tsx");
  assert.match(komponen, /<span className="titik" aria-hidden="true">/);
  assert.match(komponen, /\{kataStatus\(status\.teks\)\}/);
});

test("warna status hanya di status, tab, dan tanda pemberitahuan, dan tidak di latar pastel", () => {
  for (const a of aturan(APP)) {
    if (!/var\(--kocok-(aman|perhatian|bahaya)\)/.test(a.isi)) continue;
    assert.match(a.selektor, /status|titik|\.info|aria-invalid/, `warna status dipakai di ${a.selektor}`);
  }
  assert.doesNotMatch(APP, /--kocok-(mint|lavender|pink|peach|langit)/, "pastel tidak dipakai di aplikasi");
});

test("pemberitahuan: garis 2 px di keempat sisi, latar krem tua, tanpa bayangan, tanpa garis kiri", () => {
  const info = aturan(APP).find((a) => a.selektor === ".info")!;
  assert.match(info.isi, /border: var\(--kocok-garis-tebal\);/);
  assert.match(info.isi, /background: var\(--kocok-krem-tua\);/);
  assert.doesNotMatch(info.isi, /box-shadow/);
  assert.doesNotMatch(APP, /border-left/, "tidak ada border-left aksen");
  assert.doesNotMatch(LANDING, /border-left/);
  const komponen = baca("../src/ui/komponen.tsx");
  for (const label of ["Perhatian", "Penting", "Beres"]) assert.ok(komponen.includes(`"${label}"`), label);
});

test("tombol utama oranye dengan teks ungu, tombol lain krem; tidak ada teks krem atau putih di atas oranye", () => {
  const a = aturan(APP);
  // latar oranye hanya tombol utama, dan titik logo di sebelah merek (tanpa teks, content: "")
  for (const r of a.filter((x) => /background: var\(--kocok-oranye\)/.test(x.isi))) {
    if (r.selektor === ".merek::after") assert.match(r.isi, /content: "";/);
    else assert.equal(r.selektor, "button.utama", `latar oranye di ${r.selektor}`);
  }
  const tombol = a.find((x) => x.selektor === "button.utama, button.kedua")!;
  assert.match(tombol.isi, /color: var\(--kocok-ungu\);/);
  assert.match(a.find((x) => x.selektor === "button.kedua")!.isi, /background: var\(--kocok-krem\);/);
  assert.doesNotMatch(APP, /#fff\b|#ffffff|:\s*white\b/i, "tidak ada putih di aplikasi");
  assert.match(APP, /button\.utama:active:not\(:disabled\), button\.kedua:active:not\(:disabled\) \{ transform: translateY\(4px\);/, "tombol turun saat ditekan");
});

test("animasi aplikasi hanya CSS: status berganti 150-200 ms, Selamat sekali, semua mati saat gerak dikurangi", () => {
  assert.match(APP, /\.status \{ transition: color 0\.18s ease; \}/);
  assert.match(APP, /\.selamat\.gulung \{ animation: buka-gulungan/);
  assert.match(APP, /@media \(prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ animation: none !important; transition: none !important; \}/);
  // angka uang tidak dianimasikan: tidak ada transisi atau animasi di .angka dan .nilai
  for (const r of aturan(APP).filter((x) => /\.angka|\.nilai/.test(x.selektor))) assert.doesNotMatch(r.isi, /transition|animation/, r.selektor);
  // aplikasi tanpa GSAP
  const ui = readdirSync(new URL("../src/ui/", import.meta.url)).map((f) => baca(`../src/ui/${f}`)).join("\n");
  assert.doesNotMatch(ui, /from "gsap|@gsap\//);
  // Selamat terbuka sekali per putaran, dicatat di perangkat
  assert.match(baca("../src/ui/DetailGrup.tsx"), /useGulungSekali<HTMLElement>\(pemenang \? `kocok:selamat:/);
});

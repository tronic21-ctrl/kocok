// Layar memuat: ada di index.html sebelum JS, sama dengan fallback Suspense, dan animasinya CSS saja.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MEMUAT } from "../src/bahasa/memuat.ts";

const baca = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("layar memuat: animasi CSS saja, mati saat gerak dikurangi, dan sama di index.html serta fallback React", () => {
  const html = baca("../index.html");
  const pemuat = baca("../src/Pemuat.tsx");
  const cangkang = baca("../src/Cangkang.tsx");
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!.replace(/\/\*[\s\S]*?\*\//g, "");

  // di dalam #root, jadi tampil sebelum JS dan diganti React; tanpa skrip tambahan atau animasi SVG (SMIL)
  const awal = /<div id="root">([\s\S]*?)<script/.exec(html)![1]!;
  assert.match(awal, /<div class="muat" role="status">/);
  assert.equal([...html.matchAll(/<script/g)].length, 1);
  assert.doesNotMatch(html + pemuat, /<animate|<set\b/);
  assert.match(cangkang, /<Suspense fallback=\{<Pemuat \/>\}>/);

  // animasi hanya di dalam media gerak normal, jadi gerak dikurangi berarti gelas diam
  const media = /@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?\}\s*)\}/.exec(css)!;
  assert.equal([...media[1]!.matchAll(/animation:/g)].length, 2);
  assert.doesNotMatch(css.replace(media[0], ""), /animation|transition/);
  // keyframes hanya transform atau opacity, sudut goyang 6 sampai 8 derajat
  const kunci = [...css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!);
  assert.equal(kunci.length, 2);
  for (const k of kunci) for (const d of k.matchAll(/([\w-]+)\s*:/g)) assert.ok(["transform", "opacity"].includes(d[1]!), d[1]);
  for (const s of css.matchAll(/rotate\(-?(\d+)deg\)/g)) assert.ok(Number(s[1]) >= 6 && Number(s[1]) <= 8, s[0]);
  // tanpa pustaka animasi, timer, atau jeda buatan
  const tanpaKomentar = (pemuat + cangkang).replace(/\/\/.*/g, "");
  assert.doesNotMatch(tanpaKomentar, /gsap|setTimeout|setInterval|requestAnimationFrame|\.animate\(/i);

  // gambar sama persis di index.html, Pemuat.tsx, dan favicon
  const bentuk = (s: string) => [...s.matchAll(/<(?:rect|path) [^>]*>/g)].map((m) => m[0].replace(/\s*\/>$/, ""));
  const gambar = bentuk(awal);
  assert.equal(gambar.length, 4);
  assert.deepEqual(bentuk(pemuat), gambar);
  assert.deepEqual(bentuk(baca("../public/favicon.svg")).slice(1), gambar);
  // kelas sama, jadi gaya dan animasinya sama
  const kelas = (s: string) => [...s.matchAll(/class(?:Name)?="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(kelas(pemuat), kelas(awal));
  // warna hanya dari token.css
  const token = baca("../src/token.css");
  for (const w of new Set([...(awal + css).matchAll(/#[0-9a-f]{6}\b/g)].map((m) => m[0]))) assert.ok(token.includes(`: ${w};`), w);

  // pembaca layar: dua bahasa sebelum JS, bahasa aktif sesudahnya
  for (const b of ["id", "en"] as const) assert.ok(awal.includes(`<span lang="${b}">${MEMUAT[b]}</span>`), b);
  assert.match(pemuat, /lang=\{bahasa\}>\{MEMUAT\[bahasa\]\}/);
  assert.doesNotMatch(awal + pemuat + Object.values(MEMUAT).join(""), /[–—]/);
});

// Kamus bahasa (src/bahasa/): kunci yang sama di kedua bahasa (dijaga juga oleh tipe Kamus dan tsconfig.kamus.json
// saat npm run build), tanpa em dash, dan istilah yang dilarang tetap tidak dipakai.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KAMUS } from "../src/bahasa/index.ts";

/** Semua jalur kunci dan jenis nilainya: "ui.detail.selamat:string", "uang.bisaDitarik:function". Panjang daftar
 *  boleh berbeda (misalnya satuan waktu yang diterima). */
function bentuk(o: unknown, awal = ""): string[] {
  if (Array.isArray(o)) return [`${awal}:array`];
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => bentuk(v, awal ? `${awal}.${k}` : k)).sort();
  return [`${awal}:${typeof o}`];
}

test("kamus Indonesia dan Inggris punya kunci dan jenis nilai yang sama", () => {
  assert.deepEqual(bentuk(KAMUS.en), bentuk(KAMUS.id));
  assert.equal(KAMUS.id.kode, "id");
  assert.equal(KAMUS.en.kode, "en");
});

test("kamus tanpa em dash dan tanpa en dash", () => {
  for (const f of ["../src/bahasa/id.ts", "../src/bahasa/en.ts"]) {
    const isi = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.doesNotMatch(isi, /—|–/, f);
  }
});

test("tidak ada kata pot di teks kamus (istilahnya uang terkumpul / collected money)", () => {
  for (const f of ["../src/bahasa/id.ts", "../src/bahasa/en.ts"]) {
    const teks = readFileSync(new URL(f, import.meta.url), "utf8")
      .split("\n")
      .filter((b) => !/^\s*(\/\/|\*|\/\*)/.test(b))
      .flatMap((b) => [...b.matchAll(/["`]([^"`]*)["`]/g)].map((x) => x[1]!.replace(/\$\{[^}]*\}/g, "")));
    for (const t of teks) assert.doesNotMatch(t, /(^|[^.\w])[Pp]ot\b(?!\s*[:=(])/, `${f}: "${t}"`);
  }
});

test("istilah bahasa Inggris konsisten dengan daftar istilah di desain-kocok.md", () => {
  const isi = readFileSync(new URL("../src/bahasa/en.ts", import.meta.url), "utf8");
  // kata yang sudah diganti istilah tetap: setor = contribute, jaminan = collateral, ketua = organizer, hadiah = payout
  for (const [dilarang, istilah] of [
    [/\bdeposit(?:ed)? (?:money|funds) each round\b/i, "contribute"],
    [/\bguarantee\b/i, "collateral"],
    [/\b(?:leader|admin|host)\b/i, "organizer"],
    [/\bprize\b/i, "payout"],
    [/\blottery\b/i, "draw"],
    [/\bpenalty fee\b/i, "queue penalty"],
    [/\bshake\b/i, "draw"],
  ] as const) {
    assert.doesNotMatch(isi, dilarang, `pakai "${istilah}"`);
  }
  assert.match(KAMUS.en.ui.beranda.tagline, /^The arisan \(rotating savings group\)/, "arisan dijelaskan di penyebutan pertama");
  assert.deepEqual(KAMUS.en.ui.info, { Perhatian: "Note", Penting: "Important", Beres: "Done" });
});

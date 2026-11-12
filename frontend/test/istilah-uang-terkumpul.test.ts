// Temuan 6 uji testnet grup 3: istilah "pot" diganti "uang terkumpul" di semua teks yang dibaca pengguna (keputusan Riko).
// Ringkasan buat grup tetap tidak menjanjikan angka hadiah pemenang, karena pemenang awal hanya bisa menarik sebagian.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ringkasanGrup } from "../src/logika/aturan.ts";
import { aturSimbolToken } from "../src/logika/format.ts";

aturSimbolToken("QUSDC");

test("ringkasan buat grup menyebut uang terkumpul, bukan pot dan bukan hadiah pemenang", () => {
  const r = ringkasanGrup({ size: 3, contribution: 100_000_000n, minCollateral: 100_000_000n, period: 3600n, revealWindow: 1800n, feeBps: 100, coverageBps: 10_000 }).join(" ");
  assert.match(r, /Kalau semua setor, uang terkumpul 100\.000 QUSDC|Kalau semua setor, uang terkumpul 300 QUSDC/);
  assert.doesNotMatch(r, /\bpot\b|hadiah/i);
});

test("tidak ada kata pot di teks pengguna aplikasi dan lembar fakta AI", () => {
  const berkas = ["../src/logika/aturan.ts", "../src/logika/kalimat.ts", "../src/logika/tampilan.ts", "../src/logika/bukubesar.ts", "../src/ui/BuatGrup.tsx", "../src/ui/DetailGrup.tsx", "../../agent/src/penjelas/fakta.ts"];
  for (const f of berkas) {
    // hanya isi string dan teks JSX, bukan nama variabel (g.pot, bagianSisaPot) atau komentar
    const teks = readFileSync(new URL(f, import.meta.url), "utf8")
      .split("\n")
      .filter((b) => !/^\s*(\/\/|\*|\/\*)/.test(b))
      .flatMap((b) => [...b.matchAll(/["`]([^"`]*)["`]/g)].map((x) => x[1]!.replace(/\$\{[^}]*\}/g, "")));
    for (const t of teks) assert.doesNotMatch(t, /(^|[^.\w])[Pp]ot\b(?!\s*[:=(])/, `${f}: "${t}"`);
  }
});

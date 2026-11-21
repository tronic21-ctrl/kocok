// Temuan 4 dan 5 uji testnet grup 3: "Fase setor" dan "Fase buka amplop" menjadi "Waktu setor" dan "Waktu buka amplop"
// di semua teks yang dibaca pengguna, dan "Batas kontrak: paling cepat 1 jam." menjadi "Paling cepat 1 jam.".
import { KAMUS } from "../src/bahasa/index.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { periksaGrup } from "../src/logika/aturan.ts";

const baik = { size: 5, contribution: 100_000_000n, minCollateral: 100_000_000n, period: 60n, revealWindow: 60n, feeBps: 100, coverageBps: 10_000 };
const batas = { minPeriod: 3600n, minRevealWindow: 1800n, minCoverageBps: 6000 };

test("galat dan peringatan buat grup memakai Waktu, tanpa (batas kontrak)", () => {
  const h = periksaGrup(baik, batas);
  assert.ok(h.galat.includes("Waktu setor paling cepat 1 jam."), h.galat.join(" | "));
  assert.ok(h.galat.includes("Waktu buka amplop paling cepat 30 menit."), h.galat.join(" | "));
  assert.match(h.peringatan.join(" "), /Waktu setor kurang dari 24 jam/);
  assert.doesNotMatch([...h.galat, ...h.peringatan].join(" "), /Fase|batas kontrak/i);
});

test("layar buat grup dan Aturan grup ini tidak lagi menyebut Fase atau Batas kontrak", () => {
  // teks layar pindah ke kamus (dua bahasa), jadi kamus Indonesia ikut diperiksa
  for (const f of ["../src/ui/BuatGrup.tsx", "../src/ui/DetailGrup.tsx", "../src/bahasa/id.ts"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8").split("\n").filter((b) => !/^\s*(\/\/|\*|\/\*)/.test(b)).join("\n");
    assert.doesNotMatch(src, />\s*Fase |"Fase |Batas kontrak/, f);
  }
  assert.match(readFileSync(new URL("../src/ui/BuatGrup.tsx", import.meta.url), "utf8"), /t\.palingCepat\(batas \? durasi\(batas\.minPeriod\)/);
  assert.equal(KAMUS.id.ui.buat.palingCepat("1 jam"), "Paling cepat 1 jam.");
});

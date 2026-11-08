// /jaminan di bot memakai parser angka yang sama dengan frontend (frontend/src/logika/masukan.ts):
// titik ribuan, koma desimal, "100.5" ditolak dengan saran, lebih dari 6 desimal ditolak.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openDb } from "../src/indexer/db.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { createExplainer } from "../src/penjelas/penjelas.ts";

function explainer() {
  setLogSink(() => {});
  return createExplainer({
    db: openDb(":memory:"),
    log: createLogger("tes"),
    apiKey: undefined,
    perChatPerDay: 5,
    totalPerDay: 100,
    today: () => "2026-11-08",
    minCoverageBps: async () => 6_400,
  });
}

test("bot meng-import parser dari frontend, bukan salinan sendiri", () => {
  const src = readFileSync(new URL("../src/penjelas/penjelas.ts", import.meta.url), "utf8");
  assert.match(src, /import \{ bacaAngka \} from "\.\.\/\.\.\/\.\.\/frontend\/src\/logika\/masukan\.ts";/);
  assert.doesNotMatch(src, /Number\(setoran/, "tidak ada jalur baca angka lain");
});

test("/jaminan 5 1.000 dibaca seribu", async () => {
  const out = await explainer().suggest("c", "5 1.000");
  assert.match(out, /setoran 1\.000 QUSDC/);
  assert.match(out, /Saran jaminan: 1\.000 QUSDC \(1x setoran\)/);
});

test("/jaminan 5 1.000,5 dan 5 100,5 memakai koma desimal", async () => {
  assert.match(await explainer().suggest("c", "5 1.000,5"), /setoran 1\.000,5 QUSDC/);
  assert.match(await explainer().suggest("c", "5 100,5"), /setoran 100,5 QUSDC/);
});

test("/jaminan 5 100.5 dan 5 1.00 ditolak dengan saran memakai koma", async () => {
  const a = await explainer().suggest("c", "5 100.5");
  assert.match(a, /^Tulis 100,5 untuk desimal\. Titik hanya untuk ribuan, misalnya 1\.000\./);
  assert.match(a, /Format: \/jaminan/);
  assert.doesNotMatch(a, /Saran jaminan/);
  assert.match(await explainer().suggest("c", "5 1.00"), /^Tulis 1,00 untuk desimal/);
});

test("/jaminan dengan lebih dari 6 desimal ditolak", async () => {
  const out = await explainer().suggest("c", "5 1,1234567");
  assert.match(out, /^Paling banyak 6 angka di belakang koma\./);
  assert.doesNotMatch(out, /Saran jaminan/);
});

test("/jaminan tanpa angka atau ukuran grup salah tetap memberi format", async () => {
  for (const arg of ["", "5", "2 100", "21 100", "5,5 100", "5 0", "5 2.000.000"]) {
    assert.match(await explainer().suggest("c", arg), /^Format: \/jaminan/, arg);
  }
});

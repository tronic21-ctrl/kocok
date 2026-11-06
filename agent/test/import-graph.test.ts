// Tes struktur: bagian yang membaca teks dari luar (bot, penjelas AI, pengingat, API, indexer) tidak boleh
// bisa menjangkau modul penandatangan transaksi, langsung maupun lewat import berantai.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));

function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const stack = [resolve(SRC, entry)];
  while (stack.length) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const code = readFileSync(file, "utf8");
    for (const m of code.matchAll(/(?:import|export)[^"']*from\s+["'](\.[^"']+)["']|import\(\s*["'](\.[^"']+)["']\s*\)/g)) {
      stack.push(resolve(dirname(file), (m[1] ?? m[2])!));
    }
  }
  return seen;
}

const READ_ONLY_ENTRIES = [
  "layanan.ts",
  "bot.ts",
  "api.ts",
  "penjelas/penjelas.ts",
  "pengingat/kirim.ts",
  "indexer/indexer.ts",
];

for (const entry of READ_ONLY_ENTRIES) {
  test(`${entry} tidak bisa menjangkau keeper/signer`, () => {
    const files = [...reachable(entry)].map((f) => f.slice(SRC.length));
    assert.ok(!files.some((f) => f.startsWith("keeper/")), `menjangkau: ${files.filter((f) => f.startsWith("keeper/")).join(", ")}`);
  });
}

test("keeper tidak meng-import Telegram, penjelas AI, atau indexer", () => {
  const files = [...reachable("keeper/main.ts")].map((f) => f.slice(SRC.length));
  for (const forbidden of ["telegram.ts", "bot.ts", "penjelas/", "indexer/", "pengingat/"]) {
    assert.ok(!files.some((f) => f.startsWith(forbidden)), `keeper menjangkau ${forbidden}`);
  }
});

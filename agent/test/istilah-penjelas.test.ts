// Review Riko sesudah dua bahasa: lembar fakta dan saran jaminan penjelas AI memakai istilah pengguna ("upah kocok",
// "jaminan untuk pemenang"), tidak mengklaim undian "benar-benar acak", dan menyebut pilihan pembuka amplop terakhir
// supaya bot menjawab jujur kalau ditanya soal keadilan undian.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ATURAN } from "../src/penjelas/fakta.ts";

/** Teks yang sampai ke AI dan pengguna: isi string, tanpa komentar dan tanpa ekspresi ${...} (nama variabel). */
function teksPengguna(f: string): string {
  return readFileSync(new URL(f, import.meta.url), "utf8")
    .split("\n")
    .filter((b) => !/^\s*(\/\/|\*|\/\*)/.test(b))
    .join("\n")
    .replace(/\$\{[^}]*\}/g, "");
}

test("lembar fakta dan saran jaminan tanpa istilah fee dan coverage", () => {
  for (const f of ["../src/penjelas/fakta.ts", "../src/penjelas/penjelas.ts"]) {
    const strings = [...teksPengguna(f).matchAll(/[`"]([^`"]*)[`"]/g)].map((m) => m[1]!);
    for (const s of strings) {
      // instruksi untuk AI boleh menyebut kata yang dilarang, dalam tanda kutip
      if (/^(fee|coverage|tahanan|uang ditahan|upah kocok|jaminan untuk pemenang)$/.test(s)) continue;
      assert.doesNotMatch(s, /\b[Ff]ee\b|[Cc]overage/, `${f}: "${s.slice(0, 80)}"`);
    }
  }
  assert.match(ATURAN, /dikurangi upah kocok/);
  assert.match(ATURAN, /Sebut "upah kocok" dan "jaminan untuk pemenang", bukan "fee" dan "coverage"\./);
});

test("tidak mengklaim undian benar-benar acak; menyebut pilihan pembuka amplop terakhir", () => {
  assert.doesNotMatch(ATURAN, /benar-benar acak/);
  assert.match(ATURAN, /Cukup satu orang membuka amplop supaya undian tidak memakai\s+cara cadangan\./);
  assert.match(ATURAN, /membuka amplop paling akhir sudah bisa\s+menghitung hasilnya sebelum membuka/);
  assert.match(ATURAN, /membuka atau membiarkan cara cadangan/);
  assert.match(ATURAN, /tidak bisa memenangkan dirinya sendiri/);
});

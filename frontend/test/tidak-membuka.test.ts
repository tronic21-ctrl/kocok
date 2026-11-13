// Penanganan risiko "anggota terakhir memilih membuka amplop atau tidak" (SPEC.md): sesudah kocok, siapa yang menyerahkan
// amplop tapi tidak membukanya disebut dengan kalimat netral. Tidak untuk cara cadangan, calon tunggal, atau putaran
// tanpa undian.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kalimatTidakMembuka, tidakMembukaAmplop, type PeristiwaAmplop } from "../src/logika/tidakmembuka.ts";

const [K, D, X] = ["0xK", "0xD", "0xX"];
const ev = (nama: string, round: number, member: string): PeristiwaAmplop => ({ nama, args: { groupId: 1n, round, member } });
const m = (address: string, o: Partial<{ won: boolean; wonRound: number; deferredRound: number }> = {}) => ({ address, won: false, wonRound: 0, deferredRound: 0, ...o });

test("tiga calon menyetor, dua membuka: yang tidak membuka disebut", () => {
  const p = [ev("Contributed", 1, K), ev("Contributed", 1, D), ev("Contributed", 1, X), ev("Revealed", 1, D), ev("Revealed", 1, X)];
  assert.deepEqual(tidakMembukaAmplop(1, false, p, [m(K), m(D, { won: true, wonRound: 1 }), m(X)]), [K]);
  assert.equal(kalimatTidakMembuka(["0x4143...cbA7"]), "Tidak membuka amplop: 0x4143...cbA7.");
  assert.equal(kalimatTidakMembuka(["Kamu", "Uji 3", "0x01C8...7752"]), "Tidak membuka amplop: Kamu, Uji 3, dan 0x01C8...7752.");
  assert.equal(kalimatTidakMembuka([]), undefined);
});

test("event putaran lain dan nilai commitRound yang sudah tertimpa tidak mengubah hasil", () => {
  const p = [ev("Contributed", 1, K), ev("Contributed", 1, D), ev("Revealed", 1, D), ev("Contributed", 2, K), ev("Revealed", 2, K)];
  assert.deepEqual(tidakMembukaAmplop(1, false, p, [m(K), m(D, { won: true, wonRound: 1 })]), [K]);
});

test("cara cadangan: tidak disebut (semua calon tidak membuka, sudah ada catatan cara cadangan)", () => {
  const p = [ev("Contributed", 1, K), ev("Contributed", 1, D)];
  assert.deepEqual(tidakMembukaAmplop(1, true, p, [m(K), m(D)]), []);
});

test("pemenang lama dan anggota antre yang menyetor tidak disebut; putaran tanpa undian kosong", () => {
  // putaran 3 tanpa undian: K dan X sudah menang, D antre lalu menang lewat antrean
  const p = [ev("Contributed", 3, K), ev("Contributed", 3, D), ev("Contributed", 3, X)];
  const anggota = [m(K, { won: true, wonRound: 1 }), m(D, { won: true, wonRound: 3, deferredRound: 2 }), m(X, { won: true, wonRound: 2 })];
  assert.deepEqual(tidakMembukaAmplop(3, false, p, anggota), []);
});

test("calon tunggal yang membuka: kosong", () => {
  const p = [ev("Contributed", 2, K), ev("Contributed", 2, X), ev("Revealed", 2, X)];
  assert.deepEqual(tidakMembukaAmplop(2, false, p, [m(K, { won: true, wonRound: 1 }), m(D, { deferredRound: 2 }), m(X, { won: true, wonRound: 2 })]), []);
});

test("pengumuman di layar grup menyebut yang tidak membuka", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /tidakMembukaAmplop\(/);
  assert.match(src, /kalimatTidakMembuka\(/);
});

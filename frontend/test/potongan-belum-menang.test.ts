// Temuan 9 uji testnet grup 3: pesan potongan "jaminan serta uang ditahanmu sudah habis" dikirim ke anggota yang belum
// pernah menang, padahal ia tidak punya uang ditahan. Sekarang uang ditahan hanya disebut untuk yang sudah menang di
// putaran sebelumnya.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kalimatPotongan, kalimatPotonganPendek } from "../src/logika/kalimat.ts";

const C = 100_000_000n;
const fmt = (n: bigint) => `${n / 1_000_000n} MockQUSDC`;
const kosong = { putaran: 2, dariDitahan: 0n, dariJaminan: 0n };

test("belum pernah menang: hanya jaminan yang disebut", () => {
  assert.match(kalimatPotongan({ ...kosong, pernahMenang: false }, C, undefined, fmt), /^kamu belum setor di putaran 2, dan jaminanmu sudah habis\. /);
  assert.match(kalimatPotonganPendek({ ...kosong, pernahMenang: false }), /tidak ada jaminan yang bisa diambil/);
});

test("sudah menang di putaran sebelumnya: jaminan dan uang ditahan disebut", () => {
  assert.match(kalimatPotongan({ ...kosong, pernahMenang: true }, C, undefined, fmt), /^kamu belum setor di putaran 2, dan jaminan serta uang ditahanmu sudah habis\. /);
  assert.match(kalimatPotonganPendek({ ...kosong, pernahMenang: true }), /tidak ada uang ditahan atau jaminan yang bisa diambil/);
});

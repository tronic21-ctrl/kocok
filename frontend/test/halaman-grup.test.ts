// Uji pratinjau desain di HP 360 px, halaman grup: Ajak anggota hanya selama grup menerima anggota (D), urutan kartu
// Selamat (E), "Bisa ditarik sekarang" satu tempat di grup selesai (K), judul pemenang tidak patah (O), petunjuk tarik
// tanpa "Arisan sudah selesai" (W), baris jumlah singkat dengan rincian di tabel (X), dan label "lewat antrean" (Y).
import { KAMUS } from "../src/bahasa/index.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { daftarAksi, teksBisaDitarik, uangkuBisaDitarik } from "../src/logika/aturan.ts";
import { aturSimbolToken } from "../src/logika/format.ts";
import { menangLewatAntrean } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../src/logika/tipe.ts";

aturSimbolToken("MockQUSDC");
const J = 1_000_000n;
const A = "0x1111111111111111111111111111111111111111" as Address;
const B = "0x2222222222222222222222222222222222222222" as Address;
const SRC = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: A, size: 3, round: 3, unwonActive: 0, feeBps: 100, status: STATUS.Completed, contribution: 100n * J, minCollateral: 100n * J,
  contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [A, B], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 3, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: 0n, withheld: 0n, claimable: 207n * J, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});
/** "+ 10 MockQUSDC" -> 10 juta satuan terkecil, bertanda */
const nilai = (t: string) => {
  const angka = BigInt(/([\d.]+)(?:,(\d+))?/.exec(t)![1]!.replaceAll(".", "")) * J;
  return t.startsWith("-") ? -angka : angka;
};

test("X: rincian pelunasan jadi baris tabel bertanda, baris jumlah singkat, jumlahnya sama dengan teks lama", () => {
  const rincian: [string, bigint][] = [["hadiah", 197n * J], ["bagian denda antrean", 10n * J]];
  const u = uangkuBisaDitarik(g(), m(), rincian);
  assert.deepEqual(u.rincian, [["Hadiah", "197 MockQUSDC"], ["Bagian denda antrean", "+ 10 MockQUSDC"]]);
  assert.equal(u.jumlah, "Bisa ditarik sekarang: 207 MockQUSDC");
  assert.deepEqual(u.catatan, []);
  assert.equal(u.rincian!.reduce((t, [, v]) => t + nilai(v), 0n), 207n * J, "baris tabel dijumlah sama dengan baris jumlah");
  assert.ok(teksBisaDitarik(g(), m(), rincian).startsWith(u.jumlah), "angka sama dengan teks yang dicocokkan simulasi");

  const denda = uangkuBisaDitarik(g(), m({ claimable: 0n, collateral: 80n * J }), [["jaminan", 100n * J], ["denda antrean", -20n * J]]);
  assert.deepEqual(denda.rincian, [["Jaminan", "100 MockQUSDC"], ["Denda antrean", "- 20 MockQUSDC"]]);
  assert.equal(denda.jumlah, "Bisa ditarik sekarang: 80 MockQUSDC");
});

test("K: jumlah yang sudah ditarik dan hadiah tertunda jadi catatan, bukan bagian baris jumlah", () => {
  const habis = uangkuBisaDitarik(g(), m({ claimable: 0n }), undefined, 68n * J);
  assert.equal(habis.jumlah, "Bisa ditarik sekarang: 0 MockQUSDC");
  assert.deepEqual(habis.catatan, ["68 MockQUSDC sudah kamu tarik."]);
  assert.equal(habis.rincian, undefined);

  const antre = uangkuBisaDitarik(g({ status: STATUS.Active }), m({ deferredRound: 2, claimable: 197n * J }));
  assert.equal(antre.jumlah, "Bisa ditarik sekarang: 0 MockQUSDC");
  assert.deepEqual(antre.catatan, ["Hadiah 197 MockQUSDC menunggu sampai arisan selesai karena kamu sedang antre."]);
});

test("K dan E: di kartu Selamat, Bisa ditarik hanya selama arisan berjalan; urutan tabel, jumlah, langkah, catatan", () => {
  assert.match(SRC, /r\.bisaDitarikSekarang && grup\.status === STATUS\.Active && <p className="akibat">/);
  // teks pindah ke kamus (dua bahasa): bagian kartu Selamat dibatasi judul kunci kamusnya
  const selamat = SRC.slice(SRC.indexOf("<h2>{t.selamat}"), SRC.indexOf("<h2>{t.pemenang}"));
  assert.ok(selamat.length > 0, "kartu Selamat tidak ditemukan");
  const urutan = ['<ul className="daftar">', 'className="akibat"', 'className="langkah"', "t.ditahanDipakai"].map((t) => selamat.indexOf(t));
  assert.ok(urutan.every((x) => x >= 0), `ada bagian yang hilang: ${urutan.join(", ")}`);
  assert.deepEqual([...urutan].sort((x, y) => x - y), urutan, "urutan kartu Selamat berubah");
  assert.doesNotMatch(selamat, /className="petunjuk"/, "langkah berikutnya memakai ukuran teks badan");
});

test("O: judul pemenang tanpa alamat, angka putaran tidak terpisah, alamat di baris sendiri", () => {
  // teks pindah ke kamus (dua bahasa): "putaran N" tetap di span tanpa-patah, teks Indonesianya dicek di kamus
  assert.match(SRC, /<h2>\{t\.pemenang\}<span className="tanpa-patah">\{t\.pemenangPutaran\(u\.putaran\)\}<\/span><\/h2>/);
  assert.match(SRC, /<h2>\{t\.selamat\}<span className="tanpa-patah">\{t\.selamatPutaran\(u\.putaran\)\}<\/span><\/h2>/);
  const d = KAMUS.id.ui.detail;
  assert.equal(`${d.pemenang}${d.pemenangPutaran(3)}`, "Pemenang putaran 3");
  assert.equal(`${d.selamat}${d.selamatPutaran(1)}`, "Selamat, kamu dapat giliran putaran 1!");
  assert.equal(d.ditahanDipakai, "Uang ditahan dipakai kalau kamu tidak setor di putaran berikutnya. Sisanya kembali ke dompetmu saat arisan selesai.");
  assert.match(SRC, /<p className="pemenang-nama">/);
  assert.doesNotMatch(SRC, /Pemenang putaran \{u\.putaran\}: \{nama\}/);
});

test("W: petunjuk tombol tarik tidak mengulang Arisan sudah selesai", () => {
  const tarik = daftarAksi(g(), m(), 0n).find((a) => a.jenis === "tarik-sisa")!;
  assert.equal(tarik.petunjuk, "Tekan, lalu setujui di dompet.");
});

test("Y: putaran yang didapat lewat antrean dikenali dari pemenang yang pernah antre", () => {
  const u = (putaran: number, pemenang: Address): Undian => ({ putaran, pemenang, bisaDitarik: 0n, ditahan: 0n, upah: 0n, cadangan: false });
  const anggota = [m({ wonRound: 1 }), m({ address: B, wonRound: 3, deferredRound: 2 })];
  assert.equal(menangLewatAntrean(u(1, A), anggota), false);
  assert.equal(menangLewatAntrean(u(3, B), anggota), true);
  assert.equal(menangLewatAntrean(u(3, B), [m({ address: B, wonRound: 3, deferredRound: 3 })]), true, "masuk antrean dan menang di kocok yang sama");
  assert.equal(menangLewatAntrean(u(3, B), [m({ address: B, won: false, wonRound: 0, deferredRound: 2 })]), false);
  assert.match(SRC, /menangLewatAntrean\(u, anggota\) && <span className="kanan kecil">\{t\.lewatAntrean\}<\/span>/);
  assert.equal(KAMUS.id.ui.detail.lewatAntrean, "lewat antrean");
});

test("D: Ajak anggota hanya selama grup belum penuh dan belum berjalan", () => {
  assert.match(SRC, /\{fase === "menunggu-anggota" && grup\.members\.length < grup\.size && \(\s*<section>\s*<h2>\{t\.ajakAnggota\}<\/h2>/);
});

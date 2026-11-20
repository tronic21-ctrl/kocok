// Dua bahasa, tahap 1: kalimat logika (tombol, status, peringatan, uang) dalam bahasa Inggris tidak membawa kata
// Indonesia, angkanya memakai format Inggris, dan tingkat warna status sama dengan versi Indonesianya. Bahasa Indonesia
// tetap bawaan: semua tes lama memakai kalimat Indonesia tanpa memanggil aturBahasa.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { aturBahasa, KAMUS } from "../src/bahasa/index.ts";
import { daftarAksi, kalimatLamaGrup, kartuSelamatRingkas, periksaGrup, rincianPengumuman, ringkasanGrup, teksBisaDitarik, uangkuBisaDitarik } from "../src/logika/aturan.ts";
import { aturSimbolToken } from "../src/logika/format.ts";
import { kalimatPotongan, kalimatPotonganPendek, kalimatTidakSetor, teksCadanganBelumBuka } from "../src/logika/kalimat.ts";
import { terjemahkanGalat } from "../src/logika/galat.ts";
import { peringatanBelumSetor, statusAnggota, statusDaftarSemua } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../src/logika/tipe.ts";
import { tingkatStatus } from "../src/ui/status.ts";

aturSimbolToken("MockQUSDC");
const J = 1_000_000n;
const C = 1_000n * J; // setoran 1.000 supaya pemisah ribuan ikut diuji
const A = "0x1111111111111111111111111111111111111111" as Address;
const B = "0x2222222222222222222222222222222222222222" as Address;
const D = "0x3333333333333333333333333333333333333333" as Address;
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: A, size: 3, round: 2, unwonActive: 2, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: 1_795_489_200n, revealDeadline: 1_795_492_800n, pot: 0n, coverageBps: 10_000, deferredCount: 0, uncoveredDebt: 0n,
  members: [A, B, D], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 1, commitRound: 1, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

/** Kata Indonesia yang tidak boleh ada di teks bahasa Inggris (nama "Kocok" dan "MockQUSDC" boleh). */
const KATA_ID = /\b(kamu|setor|setoran|jaminan|putaran|yang|tidak|dari|dan|sudah|belum|uang|hadiah|denda|antre|antrean|amplop|undian|kocok|giliran|tarik|gabung|ketua|anggota)\b/;

function dalamInggris<T>(f: () => T): T {
  aturBahasa("en");
  try {
    return f();
  } finally {
    aturBahasa("id");
  }
}

function semuaTeks(): string[] {
  const t1 = 1_795_489_000n; // fase setor
  const t2 = 1_795_490_000n; // fase buka
  const keadaan: [Grup, Anggota, bigint][] = [
    [g(), m({ lastPaidRound: 1 }), t1],
    [g(), m({ won: true, wonRound: 1, withheld: C, claimable: 1_980n * J }), t1],
    [g(), m({ deferredRound: 1, collateral: 0n }), t1],
    [g({ status: STATUS.Open, round: 0, members: [A, B] }), m({ joined: false }), 0n],
    [g({ status: STATUS.Open, round: 0, members: [A, B] }), m(), 0n],
    [g(), m({ commitRound: 2, lastPaidRound: 2 }), t2],
    [g({ status: STATUS.Completed }), m({ won: true, wonRound: 1, claimable: 1_234_567_891n }), t2],
    [g(), m(), 1_795_500_000n],
  ];
  const teks: string[] = [];
  for (const [gr, an, t] of keadaan) {
    for (const a of daftarAksi(gr, an, t, true, [an])) teks.push(a.label, a.tombol ?? "", a.petunjuk, a.akibat, a.penjelasan);
    teks.push(teksBisaDitarik(gr, an), ...Object.values(uangkuBisaDitarik(gr, an, undefined, 50n * J)).flat(2).map(String));
  }
  const semua = [m(), m({ address: B, lastPaidRound: 1, collateral: 0n }), m({ address: D, won: true, wonRound: 1, lastPaidRound: 1, withheld: 500n * J })];
  for (const fase of ["setor", "buka", "siap-dikocok", "selesai", "menunggu-anggota"] as const) {
    teks.push(...statusDaftarSemua(g(), semua, fase, t2).map((s) => s.teks));
    for (const a of semua) teks.push(peringatanBelumSetor(g(), semua, a.address, fase)?.teks ?? "");
  }
  const u: Undian = { putaran: 1, pemenang: A, bisaDitarik: 2_970n * J, ditahan: C, upah: 30n * J, cadangan: false };
  teks.push(...rincianPengumuman(u, g(), m({ won: true, wonRound: 1, claimable: 2_970n * J })).baris.flat());
  teks.push(kartuSelamatRingkas(u, g({ round: 3 }), m({ won: true, wonRound: 1 }), 2_970n * J) ?? "");
  const input = { size: 3, contribution: C, minCollateral: C, period: 3600n, revealWindow: 1800n, feeBps: 100, coverageBps: 6_400 };
  const h = periksaGrup(input, { minPeriod: 7_200n, minRevealWindow: 3_600n, minCoverageBps: 7_000 });
  teks.push(...h.galat, ...h.peringatan, h.lamaArisan, ...ringkasanGrup(input), kalimatLamaGrup(input));
  for (const p of [{ putaran: 1, dariDitahan: 0n, dariJaminan: C }, { putaran: 2, dariDitahan: 0n, dariJaminan: 0n }, { putaran: 2, dariDitahan: 500n * J, dariJaminan: 200n * J }]) {
    teks.push(kalimatPotonganPendek(p), kalimatPotongan(p, C, { jaminan: 0n, ditahan: 0n }, (x) => `${x}`));
  }
  teks.push(kalimatTidakSetor(m({ collateral: 0n }), C, "If you don't contribute"), teksCadanganBelumBuka());
  teks.push(terjemahkanGalat({ data: { errorName: "GroupFull" } }), terjemahkanGalat({ code: 4001 }), terjemahkanGalat({ data: { errorName: "SafeERC20FailedOperation" } }));
  return teks.filter((x) => x !== "");
}

test("kalimat logika dalam bahasa Inggris tanpa kata Indonesia dan tanpa em dash", () => {
  const teks = dalamInggris(semuaTeks);
  assert.ok(teks.length > 60, `hanya ${teks.length} kalimat`);
  for (const t of teks) {
    assert.doesNotMatch(t.replace(/Kocok|MockQUSDC|Amplop Kocok/g, ""), KATA_ID, t);
    assert.doesNotMatch(t, /—/, t);
  }
});

test("angka uang di kalimat bahasa Inggris memakai format Inggris", () => {
  const [setor, tarik] = dalamInggris(() => [
    daftarAksi(g(), m({ lastPaidRound: 1 }), 1_795_489_000n)[0]!.label,
    daftarAksi(g({ status: STATUS.Completed }), m({ won: true, wonRound: 1, claimable: 1_234_567_891n }), 0n)[0]!,
  ] as const);
  assert.equal(setor, "Contribute 1,000 MockQUSDC");
  assert.equal(tarik.label, "Withdraw all remaining money 2,234.56 MockQUSDC");
  assert.equal(tarik.tombol, "Withdraw 2,234.56 MockQUSDC");
  // kembali ke Indonesia
  assert.equal(daftarAksi(g(), m({ lastPaidRound: 1 }), 1_795_489_000n)[0]!.label, "Setor 1.000 MockQUSDC");
});

test("kalimat Indonesia tidak berubah oleh adanya bahasa Inggris (bahasa bawaan tetap id)", () => {
  const id1 = semuaTeks();
  dalamInggris(semuaTeks);
  assert.deepEqual(semuaTeks(), id1);
  assert.match(id1.join(" "), /Setor 1\.000 MockQUSDC/);
});

test("tingkat warna setiap status sama di kedua bahasa", () => {
  const id = KAMUS.id.status;
  const en = KAMUS.en.status;
  for (const k of Object.keys(id) as (keyof typeof id)[]) {
    const a = id[k];
    const b = en[k];
    if (typeof a !== "string" || typeof b !== "string") continue;
    for (const jenis of ["perhatian", "baik", "biasa"] as const) {
      const awal = jenis === "perhatian" ? "! " : "";
      assert.equal(tingkatStatus({ teks: `${awal}${b}`, jenis }), tingkatStatus({ teks: `${awal}${a}`, jenis }), `${k}: "${a}" / "${b}"`);
    }
  }
  // status dari statusAnggota, termasuk yang memakai nomor putaran
  const semua = [m(), m({ address: B, lastPaidRound: 1, collateral: 0n }), m({ address: D, deferredRound: 1, collateral: 0n })];
  for (const fase of ["setor", "buka", "siap-dikocok"] as const) {
    const idS = statusDaftarSemua(g(), semua, fase).map(tingkatStatus);
    const enS = dalamInggris(() => statusDaftarSemua(g(), semua, fase).map(tingkatStatus));
    assert.deepEqual(enS, idS, fase);
  }
  assert.equal(dalamInggris(() => statusAnggota(g(), m({ expelled: true }), "setor").teks), "! Removed");
});

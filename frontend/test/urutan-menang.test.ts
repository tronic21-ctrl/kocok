// Catatan (6) prediksi grup 2: jangan tampilkan "!" tepat setelah ucapan selamat. Urutan di layar pemenang:
// ucapan selamat dan rincian, lalu langkah berikutnya dengan kalimat tenang, lalu tombol setor. Status pemenang
// terbaru tanpa "!" selama dua pertiga awal fase setor; "!" baru muncul di sepertiga terakhir, bersamaan dengan
// pengingat kedua di Telegram.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { langkahSesudahMenang } from "../src/logika/aturan.ts";
import { statusAnggota } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";
import { aturZonaWaktu } from "../src/logika/format.ts";

// jam di harapan tes ini dalam WIT: zona disetel eksplisit supaya hasilnya tidak bergantung pada mesin (dua bahasa,
// tahap 3: jam aplikasi sekarang mengikuti zona perangkat)
aturZonaWaktu("Asia/Jayapura");

const A = "0x1111111111111111111111111111111111111111" as Address;
const C = 100_000_000n;
const BATAS = 1_794_632_400n; // Sabtu 14 November 2026, 14.00 WIT
const PERIOD = 3_600n;
const MULAI = BATAS - PERIOD;
const g: Grup = {
  id: 1n, creator: A, size: 3, round: 2, unwonActive: 2, feeBps: 100, status: STATUS.Active, contribution: C,
  minCollateral: C, contributeDeadline: BATAS, revealDeadline: BATAS + 1800n, pot: 0n, coverageBps: 10_000,
  deferredCount: 0, uncoveredDebt: 0n, members: [A], period: PERIOD, revealWindow: 1800n,
};
const pemenang = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: true, expelled: false, wonRound: 1, lastPaidRound: 1, commitRound: 1, revealedRound: 1,
  deferredRound: 0, missCount: 0, collateral: C, withheld: C, claimable: 197_000_000n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

test("pemenang terbaru di awal fase setor: belum setor tanpa tanda !", () => {
  const s = statusAnggota(g, pemenang(), "setor", false, MULAI + 60n);
  assert.equal(s.teks, "Belum setor (giliran putaran 1)");
  assert.equal(s.jenis, "biasa");
});

test("sepertiga terakhir fase setor: tanda ! muncul, sama dengan pengingat kedua Telegram", () => {
  const s = statusAnggota(g, pemenang(), "setor", false, MULAI + (PERIOD * 2n) / 3n + 1n);
  assert.equal(s.teks, "! Belum setor (giliran putaran 1)");
  assert.equal(s.jenis, "perhatian");
});

test("pemenang lama (bukan undian terakhir) di awal fase setor: tanpa tanda !; tanpa waktu: tetap bertanda !", () => {
  const lama = { ...g, round: 3 };
  assert.equal(statusAnggota(lama, pemenang(), "setor", false, BATAS - PERIOD + 60n).teks, "Belum setor (giliran putaran 1)");
  assert.equal(statusAnggota(g, pemenang(), "setor").teks, "! Belum setor (giliran putaran 1)");
});

test("langkah berikutnya sesudah menang: kalimat tenang dengan jumlah dan batas waktu", () => {
  assert.equal(
    langkahSesudahMenang(g, pemenang()),
    "Langkah berikutnya: setor 100 QUSDC untuk putaran 2 sebelum Sabtu 14.00 WIT. Pemenang tetap setor sampai arisan selesai.",
  );
  assert.equal(langkahSesudahMenang(g, pemenang({ lastPaidRound: 2 })), "Setoranmu untuk putaran 2 sudah masuk.");
  assert.equal(langkahSesudahMenang({ ...g, round: 3 }, pemenang()), undefined, "bukan pemenang undian terakhir");
  assert.equal(langkahSesudahMenang({ ...g, status: STATUS.Completed }, pemenang()), undefined);
});

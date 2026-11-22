import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { daftarAksi } from "../src/logika/aturan.ts";
import { jamPanjang, jamPendek } from "../src/logika/format.ts";
import { namaKembar, namaPanggilan, simpanNama } from "../src/logika/nama.ts";
import { ringkasanBuka, statusAnggota, urutkanAnggota } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";
import { aturZonaWaktu } from "../src/logika/format.ts";

// jam di harapan tes ini dalam WIT: zona disetel eksplisit supaya hasilnya tidak bergantung pada mesin (dua bahasa,
// tahap 3: jam aplikasi sekarang mengikuti zona perangkat)
aturZonaWaktu("Asia/Jayapura");

const A = "0x1111111111111111111111111111111111111111" as Address;
const B = "0x2222222222222222222222222222222222222222" as Address;
const C = 100_000_000n;
// Sabtu 14 November 2026, 14.00 WIT
const SABTU_14 = 1_794_632_400n;

class Simpan {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const grup = (o: Partial<Grup> = {}): Grup => ({
  id: 12n, creator: A, size: 5, round: 2, unwonActive: 4, feeBps: 100, status: STATUS.Active, contribution: C,
  minCollateral: C, contributeDeadline: SABTU_14 - 3600n, revealDeadline: SABTU_14, pot: 0n, coverageBps: 10_000,
  deferredCount: 0, uncoveredDebt: 0n, members: [A, B], period: 3600n, revealWindow: 3600n, ...o,
});
const anggota = (address: Address, o: Partial<Anggota> = {}): Anggota => ({
  address, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 2, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

test("format waktu WIT pendek dan panjang", () => {
  assert.equal(jamPendek(SABTU_14), "Sabtu 14.00 WIT");
  assert.equal(jamPanjang(SABTU_14), "Sabtu 14 November, pukul 14.00 WIT");
});

test("akibat buka amplop satu kalimat tegas dengan batas waktu, petunjuk singkat", () => {
  const [buka] = daftarAksi(grup(), anggota(A), SABTU_14 - 100n);
  assert.equal(buka?.jenis, "buka");
  assert.equal(buka?.petunjuk, "Tekan sekali, lalu setujui di dompet.");
  assert.equal(buka?.akibat, "Kalau belum dibuka sampai Sabtu 14.00 WIT sementara anggota lain membuka, kamu tidak ikut undian putaran ini.");
  const [bukaDenda] = daftarAksi(grup({ coverageBps: 7000 }), anggota(A), SABTU_14 - 100n);
  assert.match(bukaDenda!.akibat, /dan didenda 100 QUSDC\.$/);
});

test("status yang perlu perhatian selalu diawali tanda !, tidak hanya warna", () => {
  const g = grup();
  const fase = "buka" as const;
  const cases: [Partial<Anggota>, string][] = [
    [{}, "! Belum buka"],
    [{ revealedRound: 2 }, "Sudah buka"],
    [{ won: true, wonRound: 1 }, "Sudah dapat giliran (putaran 1)"],
    [{ deferredRound: 2 }, "! Antre"],
    [{ expelled: true }, "! Dikeluarkan"],
    [{ commitRound: 1, lastPaidRound: 1 }, "! Tidak setor, setoran diambil dari jaminan saat kocok"],
  ];
  for (const [o, teks] of cases) {
    const s = statusAnggota(g, anggota(A, o), fase);
    assert.equal(s.teks, teks);
    assert.equal(s.jenis === "perhatian", teks.startsWith("! "), `${teks}: jenis perhatian selalu bertanda !`);
  }
  assert.equal(statusAnggota(g, anggota(A, { lastPaidRound: 1 }), "setor").teks, "! Belum setor");
});

test("judul daftar buka amplop tidak menghitung yang sudah dapat giliran", () => {
  const g = grup();
  const daftar = [
    anggota(A),
    anggota(B, { revealedRound: 2 }),
    anggota("0x3333333333333333333333333333333333333333", { revealedRound: 2 }),
    anggota("0x4444444444444444444444444444444444444444", { revealedRound: 2 }),
    anggota("0x5555555555555555555555555555555555555555", { won: true, wonRound: 1, commitRound: 1 }),
  ];
  assert.equal(ringkasanBuka(g, daftar).judul, "3 dari 4 sudah buka");
  assert.deepEqual(urutkanAnggota(daftar, B.toUpperCase().replace("0X", "0x")).map((m) => m.address)[0], B, "kamu paling atas");
});

test("nama panggilan hanya di perangkat, dirapikan, dan ada peringatan nama kembar", () => {
  const s = new Simpan();
  assert.deepEqual(simpanNama(s, 1983, A, "  Mama   Ina "), []);
  assert.equal(namaPanggilan(s, 1983, A), "Mama Ina");
  assert.equal(namaPanggilan(s, 31337, A), undefined, "per jaringan");
  assert.deepEqual(simpanNama(s, 1983, B, "mama ina"), [A.toLowerCase()], "nama yang sama untuk alamat lain diperingatkan");
  assert.deepEqual(namaKembar(s, 1983, A, "Mama Ina"), [B.toLowerCase()]);
  simpanNama(s, 1983, B, "");
  assert.equal(namaPanggilan(s, 1983, B), undefined, "nama kosong menghapus");
  assert.equal(simpanNama(s, 1983, A, "x".repeat(50)).length, 0);
  assert.equal(namaPanggilan(s, 1983, A)?.length, 30, "dibatasi 30 huruf");
  s.setItem("kocok:nama:1983", "bukan json");
  assert.equal(namaPanggilan(s, 1983, A), undefined, "data rusak tidak membuat aplikasi macet");
});

test("peringatan situs resmi: alamat tampil kalau sudah diisi, dan situs lain diperingatkan", async () => {
  const { bukanSitusResmi, pesanPenting } = await import("../src/logika/situs.ts");
  assert.match(pesanPenting("kocok-arisan.vercel.app"), /hanya di kocok-arisan\.vercel\.app\./);
  assert.match(pesanPenting(undefined), /hanya di aplikasi Kocok resmi\./);
  assert.equal(bukanSitusResmi("kocok-arisan.vercel.app", "kocok-arisan.vercel.app"), false);
  assert.equal(bukanSitusResmi("https://kocok-arisan.vercel.app/", "kocok-arisan.vercel.app"), false);
  assert.equal(bukanSitusResmi("kocok-arisan.vercel.app", "kocok-arisan-palsu.vercel.app"), true);
  assert.equal(bukanSitusResmi("kocok-arisan.vercel.app", "172.27.54.255:5174"), false, "uji lokal tidak diperingatkan");
  assert.equal(bukanSitusResmi(undefined, "apa.saja"), false, "sebelum deploy tidak ada peringatan");
});

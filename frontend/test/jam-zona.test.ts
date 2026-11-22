// Tahap 3 dua bahasa: jam dan tanggal di aplikasi memakai zona waktu perangkat. Di Indonesia labelnya WIB, WITA, atau
// WIT; di luar Indonesia selisihnya dari UTC. Nama hari dan bulan ikut bahasa. Hitung mundur tidak berubah. Setiap tes
// menyetel zona secara eksplisit (aturZonaWaktu, atau TZ untuk zona perangkat), jadi hasilnya tidak bergantung mesin.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { aturBahasa } from "../src/bahasa/index.ts";
import { aturZonaWaktu, durasi, jamPanjang, jamPendek, labelZona, sisaWaktu, zonaWaktu } from "../src/logika/format.ts";

// Sabtu 14 November 2026, 14.00 WIT = 05.00 UTC
const SABTU = 1_794_632_400n;
// Selasa 14 Juli 2026, 05.00 UTC (musim panas di Eropa dan Amerika)
const JULI = 1_784_005_200n;

afterEach(() => {
  aturZonaWaktu(undefined);
  aturBahasa("id");
});

test("zona Indonesia: WIT, WIB, WITA dengan jam masing-masing", () => {
  const kasus: [string, string, string][] = [
    ["Asia/Jayapura", "Sabtu 14.00 WIT", "Sabtu 14 November, pukul 14.00 WIT"],
    ["Asia/Jakarta", "Sabtu 12.00 WIB", "Sabtu 14 November, pukul 12.00 WIB"],
    ["Asia/Pontianak", "Sabtu 12.00 WIB", "Sabtu 14 November, pukul 12.00 WIB"],
    ["Asia/Makassar", "Sabtu 13.00 WITA", "Sabtu 14 November, pukul 13.00 WITA"],
  ];
  for (const [zona, pendek, panjang] of kasus) {
    aturZonaWaktu(zona);
    assert.equal(jamPendek(SABTU), pendek, zona);
    assert.equal(jamPanjang(SABTU), panjang, zona);
  }
});

test("zona luar negeri: UTC+X pada tanggal itu, termasuk musim panas dan setengah jam", () => {
  const kasus: [string, bigint, string][] = [
    ["Europe/Amsterdam", SABTU, "Sabtu 06.00 UTC+1"],
    ["Europe/Amsterdam", JULI, "Selasa 07.00 UTC+2"],
    ["America/New_York", SABTU, "Sabtu 00.00 UTC-5"],
    ["Asia/Kolkata", SABTU, "Sabtu 10.30 UTC+5:30"],
    ["Asia/Singapore", SABTU, "Sabtu 13.00 UTC+8"],
    ["UTC", SABTU, "Sabtu 05.00 UTC"],
  ];
  for (const [zona, waktu, harap] of kasus) {
    aturZonaWaktu(zona);
    assert.equal(jamPendek(waktu), harap, zona);
  }
  assert.equal(labelZona(SABTU, "Asia/Bangkok"), "UTC+7", "zona +7 di luar Indonesia bukan WIB");
  assert.equal(labelZona(SABTU, "Asia/Ujung_Pandang"), "WITA");
});

test("tanggal bisa berbeda per zona: tengah malam di Jayapura masih hari sebelumnya di Jakarta", () => {
  const tengahMalam = SABTU + 10n * 3600n; // Minggu 00.00 WIT
  aturZonaWaktu("Asia/Jayapura");
  assert.equal(jamPanjang(tengahMalam), "Minggu 15 November, pukul 00.00 WIT");
  aturZonaWaktu("Asia/Jakarta");
  assert.equal(jamPanjang(tengahMalam), "Sabtu 14 November, pukul 22.00 WIB");
});

test("nama hari dan bulan ikut bahasa", () => {
  aturBahasa("en");
  aturZonaWaktu("Asia/Makassar");
  assert.equal(jamPendek(SABTU), "Saturday 13:00 WITA");
  assert.equal(jamPanjang(SABTU), "Saturday 14 November, at 13:00 WITA");
  aturZonaWaktu("Europe/London");
  assert.equal(jamPanjang(JULI), "Tuesday 14 July, at 06:00 UTC+1");
});

test("tanpa zona yang dipaksa, zona perangkat yang dipakai (TZ)", () => {
  const asli = process.env.TZ;
  try {
    for (const [tz, label] of [["Asia/Jakarta", "WIB"], ["Asia/Makassar", "WITA"], ["Asia/Jayapura", "WIT"], ["Europe/Berlin", "UTC+1"]] as const) {
      process.env.TZ = tz;
      assert.equal(zonaWaktu(), tz);
      assert.ok(jamPendek(SABTU).endsWith(` ${label}`), `${tz}: ${jamPendek(SABTU)}`);
    }
  } finally {
    if (asli === undefined) delete process.env.TZ;
    else process.env.TZ = asli;
  }
});

test("hitung mundur tidak bergantung zona", () => {
  for (const zona of ["Asia/Jayapura", "Asia/Jakarta", "America/New_York"]) {
    aturZonaWaktu(zona);
    assert.equal(durasi(90_000), "1 hari 1 jam");
    assert.equal(sisaWaktu(SABTU + 3_600n, SABTU), "1 jam lagi");
  }
});

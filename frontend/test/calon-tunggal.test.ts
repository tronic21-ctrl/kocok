// Catatan (3) prediksi grup 2: calon satu-satunya tetap dapat giliran walau tidak membuka amplop (kontrak memakai
// undian cadangan dengan dia sebagai satu-satunya calon, tanpa denda). Kalimat "sementara anggota lain membuka"
// tidak boleh dipakai, dan tombol buka amplop tidak mendesak.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { daftarAksi } from "../src/logika/aturan.ts";
import { statusAnggota } from "../src/logika/tampilan.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";

const A = "0x1111111111111111111111111111111111111111" as Address;
const C = 100_000_000n;
const BATAS = 1_794_632_400n;
const grup = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: A, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C,
  minCollateral: C, contributeDeadline: BATAS - 3600n, revealDeadline: BATAS, pot: 0n, coverageBps: 7_000,
  deferredCount: 0, uncoveredDebt: 0n, members: [A], period: 3600n, revealWindow: 3600n, ...o,
});
const calon = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 3, commitRound: 3, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

for (const [judul, g] of [
  ["satu-satunya yang belum menang", grup()],
  ["satu-satunya yang tidak antre", grup({ unwonActive: 2, deferredCount: 1 })],
] as const) {
  test(`calon tunggal (${judul}): buka amplop tidak wajib dan tidak mendesak`, () => {
    const buka = daftarAksi(g, calon(), BATAS - 100n).find((a) => a.jenis === "buka")!;
    assert.equal(buka.label, "Buka amplop (tidak wajib)");
    assert.equal(buka.utama, false, "bukan tombol mendesak (Beranda tidak menampilkannya paling atas)");
    assert.equal(buka.petunjuk, "Kamu satu-satunya yang belum dapat giliran.");
    assert.equal(buka.akibat, "Dibuka atau tidak, kamu tetap dapat giliran putaran ini, tanpa denda.");
    assert.doesNotMatch(buka.akibat + buka.penjelasan, /sementara anggota lain/);
    const s = statusAnggota(g, calon(), "buka");
    assert.equal(s.teks, "Belum buka (tidak wajib)");
    assert.equal(s.jenis, "biasa");
  });
}

test("dua calon atau lebih: kalimat dan tanda tetap seperti biasa", () => {
  const g = grup({ unwonActive: 2 });
  const buka = daftarAksi(g, calon(), BATAS - 100n).find((a) => a.jenis === "buka")!;
  assert.equal(buka.utama, true);
  assert.match(buka.akibat, /sementara anggota lain membuka/);
  assert.equal(statusAnggota(g, calon(), "buka").teks, "! Belum buka");
});

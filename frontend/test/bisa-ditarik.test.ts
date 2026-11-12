// D2: angka "bisa ditarik" sudah tiga kali berbeda dengan angka sebenarnya (297/397, 197/397, 297/177). Akarnya:
// angka diambil dari tempat berbeda-beda. Sekarang satu fungsi, sama dengan perilaku kontrak:
// grup selesai = withdraw (jaminan + uang ditahan + hadiah), grup berjalan = claim (0 kalau antre atau berutang).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { daftarAksi, rincianPengumuman } from "../src/logika/aturan.ts";
import { bisaDitarik } from "../src/logika/uang.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../src/logika/tipe.ts";

const A = "0x1111111111111111111111111111111111111111" as Address;
const C = 100_000_000n;
const uang = (o: Partial<Anggota> = {}) => ({ collateral: C, withheld: 0n, claimable: 0n, debt: 0n, deferredRound: 0, ...o });

test("grup selesai: sama dengan withdraw, jaminan + uang ditahan + hadiah", () => {
  assert.deepEqual(bisaDitarik(STATUS.Completed, uang({ withheld: C, claimable: 197_000_000n })), { jumlah: 397_000_000n, cara: "tarik-sisa" });
  assert.deepEqual(bisaDitarik(STATUS.Completed, uang({ collateral: 0n })), { jumlah: 0n, cara: "tidak-ada" });
});

test("grup berjalan: sama dengan claim, hanya hadiah, dan 0 kalau antre atau berutang", () => {
  assert.deepEqual(bisaDitarik(STATUS.Active, uang({ withheld: C, claimable: 197_000_000n })), { jumlah: 197_000_000n, cara: "tarik-hadiah" });
  assert.deepEqual(bisaDitarik(STATUS.Active, uang({ claimable: 297_000_000n, debt: C })), {
    jumlah: 0n, cara: "tidak-ada", tertunda: { jumlah: 297_000_000n, alasan: "utang" },
  });
  assert.deepEqual(bisaDitarik(STATUS.Active, uang({ claimable: 50n, deferredRound: 2 })), {
    jumlah: 0n, cara: "tidak-ada", tertunda: { jumlah: 50n, alasan: "antre" },
  });
  assert.deepEqual(bisaDitarik(STATUS.Open, uang()), { jumlah: 0n, cara: "tidak-ada" });
});

const g = (o: Partial<Grup> = {}): Grup => ({
  id: 1n, creator: A, size: 3, round: 3, unwonActive: 0, feeBps: 100, status: STATUS.Completed, contribution: C,
  minCollateral: C, contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000,
  deferredCount: 1, uncoveredDebt: 0n, members: [A], period: 3600n, revealWindow: 1800n, ...o,
});
const m = (o: Partial<Anggota> = {}): Anggota => ({
  address: A, joined: true, won: true, expelled: false, wonRound: 3, lastPaidRound: 3, commitRound: 3, revealedRound: 0,
  deferredRound: 2, missCount: 2, collateral: 0n, withheld: 0n, claimable: 177_000_000n, debt: 0n, credit: 0n,
  commitment: `0x${"00".repeat(32)}`, ...o,
});

test("tombol tarik memakai fungsi yang sama", () => {
  assert.equal(daftarAksi(g(), m(), 0n).find((a) => a.jenis === "tarik-sisa")!.label, "Tarik semua sisa uang 177 QUSDC");
  const berjalan = g({ status: STATUS.Active, round: 2 });
  const menang = m({ deferredRound: 0, wonRound: 1, claimable: 197_000_000n, withheld: C, collateral: C });
  assert.equal(daftarAksi(berjalan, menang, 0n).find((a) => a.jenis === "tarik-hadiah")!.label, "Tarik hadiah 197 QUSDC");
  assert.ok(!daftarAksi(berjalan, { ...menang, debt: 1n }, 0n).some((a) => a.jenis === "tarik-hadiah"), "berutang: claim akan gagal");
});

test("pengumuman pemenang: hadiah putaran ini dipisah dari bisa ditarik sekarang (297 lawan 177 di kasus C1)", () => {
  const u: Undian = { putaran: 3, pemenang: A, bisaDitarik: 297_000_000n, ditahan: 0n, upah: 3_000_000n, cadangan: false };
  const r = rincianPengumuman(u, g(), m());
  assert.deepEqual(r.baris, [
    ["Uang terkumpul putaran 3", "300 QUSDC"],
    ["Upah kocok", "- 3 QUSDC"],
    ["Uang ditahan", "- 0 QUSDC"],
    ["Hadiah putaran ini", "= 297 QUSDC"],
  ]);
  assert.equal(r.bisaDitarikSekarang, "Bisa ditarik sekarang: 177 QUSDC");
});

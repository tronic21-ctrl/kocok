// Temuan 7 uji C1 testnet: kartu Selamat Uji Ketua sesudah hadiah ditarik menampilkan "Hadiah 198" lalu "Bisa ditarik
// sekarang: 0" tanpa penjelasan. Sekarang disebut "198 MockQUSDC sudah kamu tarik." Saat grup berjalan, hadiah hanya
// berkurang lewat claim (yang selalu menarik semuanya); saat grup selesai, jumlahnya dari event Claimed dan Withdrawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Address } from "viem";
import { rincianPengumuman, sudahDitarik, teksBisaDitarik } from "../src/logika/aturan.ts";
import { putarBukuBesar, type Peristiwa } from "../src/logika/bukubesar.ts";
import { aturSimbolToken } from "../src/logika/format.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../src/logika/tipe.ts";

aturSimbolToken("MockQUSDC");
const C = 100_000_000n;
const K = "0x1111111111111111111111111111111111111111" as Address;
const g = (o: Partial<Grup> = {}): Grup => ({
  id: 2n, creator: K, size: 3, round: 3, unwonActive: 1, feeBps: 100, status: STATUS.Active, contribution: C, minCollateral: C,
  contributeDeadline: 0n, revealDeadline: 0n, pot: 0n, coverageBps: 10_000, deferredCount: 1, uncoveredDebt: 0n,
  members: [K], period: 3600n, revealWindow: 1800n, ...o,
});
const ketua = (o: Partial<Anggota> = {}): Anggota => ({
  address: K, joined: true, won: true, expelled: false, wonRound: 2, lastPaidRound: 3, commitRound: 2, revealedRound: 0,
  deferredRound: 0, missCount: 0, collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: C, commitment: `0x${"00".repeat(32)}`, ...o,
});
const u2: Undian = { putaran: 2, pemenang: K, bisaDitarik: 198_000_000n, ditahan: 0n, upah: 2_000_000n, cadangan: true };

test("grup berjalan, hadiah sudah ditarik: kartu Selamat menyebut jumlah yang sudah ditarik", () => {
  const d = sudahDitarik(g(), ketua(), [u2]);
  assert.equal(d, 198_000_000n);
  assert.equal(
    rincianPengumuman(u2, g(), ketua(), undefined, d).bisaDitarikSekarang,
    "Bisa ditarik sekarang: 0 MockQUSDC. 198 MockQUSDC sudah kamu tarik.",
  );
});

test("hadiah belum ditarik atau bukan pemenang: tanpa kalimat sudah ditarik", () => {
  assert.equal(sudahDitarik(g(), ketua({ claimable: 198_000_000n }), [u2]), 0n);
  assert.equal(teksBisaDitarik(g(), ketua({ claimable: 198_000_000n }), undefined, 0n), "Bisa ditarik sekarang: 198 MockQUSDC");
  assert.equal(sudahDitarik(g(), ketua({ won: false, wonRound: 0 }), [u2]), undefined);
});

test("grup selesai: jumlah dari event Claimed dan Withdrawn di buku besar", () => {
  const e = (nama: string, args: Record<string, unknown>): Peristiwa => ({ nama, args });
  const buku = putarBukuBesar(
    [
      e("Joined", { member: K, collateral: C }),
      e("Drawn", { round: 2, winner: K, toClaim: 198_000_000n, withheld: 0n, fee: 0n }),
      e("Claimed", { member: K, amount: 198_000_000n }),
      e("Withdrawn", { member: K, amount: 220_000_000n }),
    ],
    C,
  );
  const selesai = g({ status: STATUS.Completed });
  const sesudah = ketua({ collateral: 0n, credit: 0n });
  assert.equal(sudahDitarik(selesai, sesudah, [u2], buku), 418_000_000n);
  assert.equal(teksBisaDitarik(selesai, sesudah, undefined, 418_000_000n), "Bisa ditarik sekarang: 0 MockQUSDC. 418 MockQUSDC sudah kamu tarik.");
  assert.equal(sudahDitarik(selesai, sesudah, [u2], undefined), undefined, "tanpa buku besar tidak ditebak");
});

test("layar grup memberi jumlah yang sudah ditarik ke kartu Selamat dan Uangku", () => {
  const src = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  assert.match(src, /sudahDitarik\(grup, saya, undian, bukuSah\)/);
});

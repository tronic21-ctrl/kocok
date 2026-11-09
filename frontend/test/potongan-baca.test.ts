// Aplikasi membaca setoran yang diambil otomatis (event DueCovered) untuk akun yang tersambung, supaya panel
// Uangku bisa memberi tahu berapa, dari mana, dan sisa jaminannya.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PublicClient } from "viem";
import { bacaPotongan } from "../src/chain/baca.ts";
import { anvilDari } from "../src/config.ts";

const j = anvilDari({
  VITE_KOCOK_ANVIL: "0x1111111111111111111111111111111111111111",
  VITE_TOKEN_ANVIL: "0x2222222222222222222222222222222222222222",
})!;
const AKUN = "0x3333333333333333333333333333333333333333" as const;

class Simpan {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

test("bacaPotongan: difilter grup dan akun, urut putaran, blok tanpa cache, hasil disimpan", async () => {
  const diminta: unknown[] = [];
  let blok = 5n;
  const log = (round: number, w: bigint, c: bigint) => ({ args: { groupId: 7n, round, member: AKUN, fromWithheld: w, fromCollateral: c } });
  const tiruan = {
    getBlockNumber: async (a?: unknown) => (diminta.push(a), blok),
    getContractEvents: async (a: { eventName: string; args: unknown; fromBlock: bigint }) => {
      diminta.push({ eventName: a.eventName, args: a.args });
      return a.fromBlock === 0n ? [log(3, 0n, 100n), log(2, 100n, 0n)] : [log(4, 0n, 50n)];
    },
  } as unknown as PublicClient;
  const simpan = new Simpan();
  const hasil = await bacaPotongan(tiruan, j, 7n, AKUN, simpan);
  assert.deepEqual(hasil, [
    { putaran: 2, dariDitahan: 100n, dariJaminan: 0n },
    { putaran: 3, dariDitahan: 0n, dariJaminan: 100n },
  ]);
  assert.deepEqual(diminta[0], { cacheTime: 0 });
  assert.deepEqual(diminta[1], { eventName: "DueCovered", args: { groupId: 7n, member: AKUN } });

  blok = 9n; // pembacaan berikutnya hanya blok baru, hasil lama dari simpanan
  const lagi = await bacaPotongan(tiruan, j, 7n, AKUN, simpan);
  assert.deepEqual(lagi.map((p) => p.putaran), [2, 3, 4]);
});

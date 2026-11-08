// Riwayat undian harus membaca nomor blok tanpa cache viem. Dengan cache, undian yang terjadi beberapa detik
// sebelumnya bisa terlewat dan pengumuman pemenang tidak muncul (ditemukan saat tes penuh di laptop yang sibuk).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PublicClient } from "viem";
import { bacaUndian } from "../src/chain/baca.ts";
import { anvilDari } from "../src/config.ts";

const j = anvilDari({
  VITE_KOCOK_ANVIL: "0x1111111111111111111111111111111111111111",
  VITE_TOKEN_ANVIL: "0x2222222222222222222222222222222222222222",
})!;

test("bacaUndian meminta nomor blok dengan cacheTime 0", async () => {
  const diminta: unknown[] = [];
  const tiruan = {
    getBlockNumber: async (a?: unknown) => {
      diminta.push(a);
      return 5n;
    },
    getContractEvents: async () => [],
  } as unknown as PublicClient;
  assert.deepEqual(await bacaUndian(tiruan, j, 1n), []);
  assert.deepEqual(diminta, [{ cacheTime: 0 }]);
});

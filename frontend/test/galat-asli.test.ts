// Pesan galat aksi diterjemahkan ke bahasa sehari-hari untuk pengguna, tapi galat aslinya harus tetap ikut sebagai
// cause. Tanpa itu, tes anvil yang gagal hanya mencetak "Jaringan sedang bermasalah" dan penyebabnya hilang (kegagalan
// R-FE-1 dan R-FE-2 yang tidak bisa dilacak, 14 November 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PublicClient, WalletClient } from "viem";
import { GalatAksi, keluar, type Konteks } from "../src/chain/aksi.ts";
import { TESTNET } from "../src/config.ts";
import type { Grup } from "../src/logika/tipe.ts";

const AKUN = "0x1111111111111111111111111111111111111111";
const grup = { id: 1n } as Grup;

function konteks(pub: Partial<PublicClient>, wallet: Partial<WalletClient> = {}): Konteks {
  return { pub: pub as PublicClient, wallet: wallet as WalletClient, akun: AKUN, j: TESTNET, simpan: { getItem: () => null, setItem: () => {} } };
}

test("galat saat simulasi atau kirim ikut sebagai cause, pesan untuk pengguna tetap terjemahan", async () => {
  const asli = new Error("connect ECONNREFUSED 127.0.0.1:8545");
  const ctx = konteks({ simulateContract: async () => { throw asli; } });
  await assert.rejects(keluar(ctx, grup), (e: unknown) => {
    assert.ok(e instanceof GalatAksi);
    assert.equal(e.cause, asli);
    assert.notEqual(e.message, asli.message);
    return true;
  });
});

test("galat saat menunggu receipt ikut sebagai cause", async () => {
  const asli = new Error("waitForTransactionReceipt: batas waktu habis");
  const ctx = konteks(
    {
      simulateContract: (async () => ({ request: {} })) as never,
      waitForTransactionReceipt: async () => { throw asli; },
    },
    { writeContract: (async () => "0xabc") as never },
  );
  await assert.rejects(keluar(ctx, grup), (e: unknown) => e instanceof GalatAksi && e.cause === asli);
});

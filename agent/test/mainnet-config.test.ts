// Config mainnet (Lapisan 4): nilai dari dokumentasi resmi QIE, QUSDC asli, dan agent menolak jalan sebelum alamat
// Kocok mainnet diisi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig, MAINNET_BASE, MAINNET_DEPLOY, MAINNET_QUSDC, MAINNET_RPC_URLS, mainnetConfig, validateRpcUrls } from "../src/config.ts";

test("mainnet: chain 1990, rpc1, rpc2, rpc4, rpc5 mainnet, explorer mainnet.qie.digital, token QUSDC asli", () => {
  assert.equal(MAINNET_BASE.chainId, 1990);
  assert.deepEqual(MAINNET_RPC_URLS, [
    "https://rpc1mainnet.qie.digital",
    "https://rpc2mainnet.qie.digital",
    "https://rpc4mainnet.qie.digital",
    "https://rpc5mainnet.qie.digital",
  ]);
  assert.equal(MAINNET_BASE.explorer, "https://mainnet.qie.digital");
  assert.equal(MAINNET_QUSDC, "0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5");
  assert.equal(MAINNET_BASE.tokenSymbol, "QUSDC");
  assert.ok(MAINNET_BASE.logChunk <= 10_000n);
});

test("selama alamat Kocok mainnet kosong, agent menolak jalan di mainnet; sesudah diisi, mainnet terbaca", () => {
  const kosong = { kocok: undefined, startBlock: undefined, appUrl: undefined };
  assert.throws(() => mainnetConfig(kosong), /belum diisi/);
  assert.throws(() => mainnetConfig({ ...kosong, kocok: "0x5fbdb2315678afecb367f032d93f642f64180aa3" }), /belum diisi/, "blok deploy juga wajib");
  // keadaan repo sekarang: kosong sampai Riko deploy (docs/mainnet.md langkah 4); sesudah diisi, cabang kedua yang berlaku
  if (MAINNET_DEPLOY.kocok === undefined) assert.throws(() => loadConfig({ network: "mainnet" }), /belum diisi/);
  else assert.equal(loadConfig({ network: "mainnet" }).chainId, 1990);
});

test("sesudah diisi: config mainnet lengkap, alamat tidak bisa diganti lewat argumen, rpc3 mainnet ditolak", () => {
  const cfg = mainnetConfig({ kocok: "0x5fbdb2315678afecb367f032d93f642f64180aa3", startBlock: 12_000_000n, appUrl: undefined });
  assert.equal(cfg.name, "mainnet");
  assert.equal(cfg.chainId, 1990);
  assert.equal(cfg.kocok, "0x5FbDB2315678afecb367f032d93F642f64180aa3");
  assert.equal(cfg.token, MAINNET_QUSDC);
  assert.equal(cfg.tokenSymbol, "QUSDC");
  assert.equal(cfg.startBlock, 12_000_000n);
  assert.equal(cfg.maxGasGwei, "10", "batas gas testnet 1 gwei di bawah gas price mainnet 1,125 gwei");
  assert.throws(() => loadConfig({ network: "mainnet", kocok: "0x0000000000000000000000000000000000000001" }), /tidak bisa diganti/);
  assert.throws(() => validateRpcUrls(["https://rpc3mainnet.qie.digital"]), /rpc3/);
});

test("testnet tetap memakai MockQUSDC dan batas gas 1 gwei", () => {
  const t = loadConfig({ network: "testnet" });
  assert.equal(t.tokenSymbol, "MockQUSDC");
  assert.equal(t.maxGasGwei, "1");
});

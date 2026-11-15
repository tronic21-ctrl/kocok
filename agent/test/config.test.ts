import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig, TESTNET_RPC_URLS, validateRpcUrls } from "../src/config.ts";

test("testnet memakai rpc1, rpc2, rpc4, rpc5 dan alamat resmi", () => {
  const cfg = loadConfig({ network: "testnet" });
  assert.equal(cfg.chainId, 1983);
  assert.deepEqual(cfg.rpcUrls, [
    "https://rpc1testnet.qie.digital",
    "https://rpc2testnet.qie.digital",
    "https://rpc4testnet.qie.digital",
    "https://rpc5testnet.qie.digital",
  ]);
  assert.equal(cfg.kocok, "0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A");
  assert.equal(cfg.startBlock, 9_542_807n);
  assert.ok(cfg.logChunk <= 10_000n, "QIE menolak lebih dari 10.000 blok per eth_getLogs");
  assert.ok(!TESTNET_RPC_URLS.some((u) => u.includes("rpc3")));
});

test("rpc3 ditolak, termasuk lewat override", () => {
  assert.throws(() => validateRpcUrls(["https://rpc3testnet.qie.digital"]), /rpc3/);
  assert.throws(
    () => loadConfig({ network: "testnet", rpcUrls: "https://rpc1testnet.qie.digital,https://rpc3testnet.qie.digital" }),
    /rpc3/,
  );
});

test("alamat testnet tidak bisa diganti", () => {
  assert.throws(() => loadConfig({ network: "testnet", kocok: "0x0000000000000000000000000000000000000001" }));
});

test("anvil butuh alamat Kocok dan RPC harus http", () => {
  assert.throws(() => loadConfig({ network: "anvil" }), /Kocok/);
  assert.throws(() => validateRpcUrls(["ws://127.0.0.1:8546"]), /http/);
  assert.throws(() => validateRpcUrls([" ", ""]), /kosong/);
  const cfg = loadConfig({ network: "anvil", kocok: "0x5fbdb2315678afecb367f032d93f642f64180aa3" });
  assert.equal(cfg.chainId, 31_337);
  assert.equal(cfg.kocok, "0x5FbDB2315678afecb367f032d93F642f64180aa3");
});

test("jaringan lain ditolak", () => {
  assert.throws(() => loadConfig({ network: "jaringan-fiktif" }), /tidak dikenal/);
});

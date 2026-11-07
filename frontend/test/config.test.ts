import { test } from "node:test";
import assert from "node:assert/strict";
import { anvilDari, pilihJaringan, TESTNET } from "../src/config.ts";
import { loadConfig } from "../../agent/src/config.ts";

test("alamat dan RPC testnet frontend sama dengan agent, tanpa rpc3", () => {
  const agent = loadConfig({ network: "testnet" });
  assert.equal(TESTNET.kocok, agent.kocok);
  assert.equal(TESTNET.token, agent.token);
  assert.equal(TESTNET.chainId, agent.chainId);
  assert.equal(TESTNET.startBlock, agent.startBlock);
  assert.deepEqual(TESTNET.rpcUrls, agent.rpcUrls);
  assert.ok(!TESTNET.rpcUrls.some((u) => u.includes("rpc3")));
  assert.ok(TESTNET.logChunk <= 10_000n);
});

test("bawaan testnet; anvil hanya dengan alamat dari env", () => {
  assert.equal(pilihJaringan({}).chainId, 1983);
  assert.throws(() => pilihJaringan({ VITE_JARINGAN: "anvil" }), /VITE_KOCOK_ANVIL/);
  const anvil = anvilDari({ VITE_KOCOK_ANVIL: "0x5fbdb2315678afecb367f032d93f642f64180aa3", VITE_TOKEN_ANVIL: "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512" });
  assert.equal(anvil?.chainId, 31_337);
  assert.equal(pilihJaringan({ VITE_JARINGAN: "anvil", VITE_KOCOK_ANVIL: anvil!.kocok, VITE_TOKEN_ANVIL: anvil!.token }).nama, "anvil");
});

test("situs resmi testnet bawaan kocokarisan.vercel.app, bisa ditimpa env, anvil tanpa situs resmi", async () => {
  const { situsResmiDari, TESTNET: T, anvilDari: A } = await import("../src/config.ts");
  assert.equal(situsResmiDari({}, T), "kocokarisan.vercel.app");
  assert.equal(situsResmiDari({ VITE_SITUS_RESMI: " lain.example " }, T), "lain.example");
  const anvil = A({ VITE_KOCOK_ANVIL: "0x5fbdb2315678afecb367f032d93f642f64180aa3", VITE_TOKEN_ANVIL: "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512" })!;
  assert.equal(situsResmiDari({}, anvil), undefined);
});

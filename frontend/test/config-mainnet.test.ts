// Config mainnet frontend (Lapisan 4): sama dengan agent, QUSDC asli tanpa token uji, dan menolak jalan sebelum
// alamat Kocok mainnet diisi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MAINNET_DEPLOY, mainnetDari, pilihJaringan } from "../src/config.ts";
import { MAINNET_BASE, MAINNET_DEPLOY as AGENT_DEPLOY, mainnetConfig } from "../../agent/src/config.ts";

const CONTOH = { kocok: "0x5fbdb2315678afecb367f032d93f642f64180aa3", startBlock: 12_000_000n };

test("selama alamat Kocok mainnet kosong, mainnet menolak jalan; isian frontend sama dengan agent", () => {
  assert.throws(() => mainnetDari({ kocok: undefined, startBlock: undefined }), /belum diisi/);
  assert.throws(() => mainnetDari({ kocok: CONTOH.kocok, startBlock: undefined }), /belum diisi/);
  assert.equal(MAINNET_DEPLOY.kocok, AGENT_DEPLOY.kocok);
  assert.equal(MAINNET_DEPLOY.startBlock, AGENT_DEPLOY.startBlock);
  if (MAINNET_DEPLOY.kocok === undefined) assert.throws(() => pilihJaringan({ VITE_JARINGAN: "mainnet" }), /belum diisi/);
  else assert.equal(pilihJaringan({ VITE_JARINGAN: "mainnet" }).chainId, 1990);
  assert.equal(pilihJaringan({}).nama, "testnet", "bawaan tetap testnet");
});

test("mainnet frontend sama dengan agent: chain, RPC tanpa rpc3, QUSDC, explorer, simbol QUSDC, tanpa token uji", () => {
  const j = mainnetDari(CONTOH);
  const a = mainnetConfig({ ...CONTOH, appUrl: undefined });
  assert.equal(j.chainId, a.chainId);
  assert.equal(j.chainId, 1990);
  assert.deepEqual(j.rpcUrls, a.rpcUrls);
  assert.ok(!j.rpcUrls.some((u) => u.includes("rpc3")));
  assert.equal(j.kocok, a.kocok);
  assert.equal(j.token, a.token);
  assert.equal(j.startBlock, a.startBlock);
  assert.equal(j.explorer, MAINNET_BASE.explorer);
  assert.equal(j.simbolToken, "QUSDC");
  assert.equal(a.tokenSymbol, "QUSDC");
  assert.equal(j.tokenUji, false, "QUSDC asli tidak bisa di-mint dari aplikasi");
  assert.equal(j.faucet, undefined);
  assert.ok(j.logChunk <= 10_000n);
});

test("build mainnet gagal dengan pesan jelas selama alamat Kocok mainnet kosong", { skip: MAINNET_DEPLOY.kocok !== undefined && "alamat sudah diisi" }, () => {
  const cwd = fileURLToPath(new URL("..", import.meta.url));
  let out = "";
  try {
    execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--outDir", "/dev/null/tidak-dipakai"], {
      cwd,
      env: { ...process.env, VITE_JARINGAN: "mainnet" },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    assert.fail("build mainnet seharusnya gagal");
  } catch (e) {
    out = String((e as { stderr?: string }).stderr ?? e);
  }
  assert.match(out, /Kocok mainnet belum diisi/);
});

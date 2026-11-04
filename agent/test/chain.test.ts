import { test } from "node:test";
import assert from "node:assert/strict";
import { createChain } from "../src/chain.ts";
import { loadConfig } from "../src/config.ts";
import { closedPortUrl, startFakeRpc } from "./helpers/fake-rpc.ts";

const KOCOK = "0x5fbdb2315678afecb367f032d93f642f64180aa3";

test("RPC pertama port tertutup, kedua mengembalikan 500: tetap terbaca dari RPC ketiga", async () => {
  const dead = await closedPortUrl();
  const broken = await startFakeRpc("http500");
  const good = await startFakeRpc("ok", 0x2a);
  try {
    const cfg = loadConfig({ network: "anvil", kocok: KOCOK, rpcUrls: [dead, broken.url, good.url].join(",") });
    const chain = createChain(cfg);
    assert.equal(await chain.client.getBlockNumber({ cacheTime: 0 }), 0x2an);

    const health = new Map(chain.health().map((h) => [h.url, h]));
    assert.ok(health.get(dead)!.fail >= 1, "port tertutup tercatat gagal");
    assert.ok(health.get(broken.url)!.fail >= 1, "HTTP 500 tercatat gagal");
    assert.ok(health.get(good.url)!.ok >= 1);
    assert.equal(chain.preferredUrls()[0], good.url, "cast send memakai RPC yang terakhir sehat");
  } finally {
    await broken.close();
    await good.close();
  }
});

test("semua RPC mati: error dilempar, tidak menggantung", async () => {
  const dead1 = await closedPortUrl();
  const dead2 = await closedPortUrl();
  const cfg = loadConfig({ network: "anvil", kocok: KOCOK, rpcUrls: [dead1, dead2].join(",") });
  const chain = createChain(cfg);
  await assert.rejects(() => chain.client.getBlockNumber({ cacheTime: 0 }));
});

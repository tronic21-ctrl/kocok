// Client baca dengan fallback RPC. Kalau satu RPC mati, viem pindah ke RPC berikutnya.
// Waktu yang dipakai agent selalu timestamp blok terbaru, bukan jam laptop, karena kontrak membandingkan
// deadline dengan block.timestamp.
import { createPublicClient, defineChain, fallback, http, type PublicClient } from "viem";
import type { NetworkConfig } from "./config.ts";

export interface RpcHealth {
  url: string;
  ok: number;
  fail: number;
  lastError: string | undefined;
  lastOkAt: number | undefined; // ms, jam lokal, hanya untuk /health
}

export interface Chain {
  client: PublicClient;
  health: () => RpcHealth[];
  /** RPC yang terakhir menjawab dengan benar, dipakai untuk `cast send`. */
  preferredUrls: () => string[];
}

export function createChain(net: NetworkConfig): Chain {
  const health = new Map<string, RpcHealth>(
    net.rpcUrls.map((url) => [url, { url, ok: 0, fail: 0, lastError: undefined, lastOkAt: undefined }]),
  );
  let lastOk: string | undefined;

  const chain = defineChain({
    id: net.chainId,
    name: `qie-${net.name}`,
    nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
    rpcUrls: { default: { http: net.rpcUrls } },
  });

  const client = createPublicClient({
    chain,
    pollingInterval: net.pollMs,
    transport: fallback(
      net.rpcUrls.map((url) => http(url, { timeout: 8_000, retryCount: 0 })),
      { rank: false, retryCount: 1 },
    ),
  });

  client.transport.onResponse(({ transport, status, error }) => {
    const url = (transport.value as { url?: string } | undefined)?.url;
    const entry = url ? health.get(url) : undefined;
    if (!entry) return;
    if (status === "success") {
      entry.ok++;
      entry.lastOkAt = Date.now();
      lastOk = entry.url;
    } else {
      entry.fail++;
      entry.lastError = error.message.split("\n")[0]?.slice(0, 200);
    }
  });

  return {
    client: client as PublicClient,
    health: () => [...health.values()].map((h) => ({ ...h })),
    preferredUrls: () => (lastOk ? [lastOk, ...net.rpcUrls.filter((u) => u !== lastOk)] : [...net.rpcUrls]),
  };
}

/** Nomor dan timestamp blok terbaru. */
export async function chainTime(client: PublicClient): Promise<{ number: bigint; timestamp: bigint }> {
  const block = await client.getBlock({ blockTag: "latest" });
  return { number: block.number, timestamp: block.timestamp };
}

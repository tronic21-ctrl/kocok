// Konfigurasi jaringan. Alamat testnet resmi dikunci di sini (lihat README), tidak bisa diganti lewat env,
// supaya keeper tidak bisa diarahkan ke kontrak lain.
import { getAddress, type Address } from "viem";

export type NetworkName = "anvil" | "testnet";

export interface NetworkConfig {
  name: NetworkName;
  chainId: number;
  rpcUrls: string[];
  kocok: Address;
  token: Address | undefined;
  tokenSymbol: string; // nama token di pesan Telegram; testnet dan anvil memakai MockQUSDC
  appUrl: string | undefined; // aplikasi resmi, untuk tautan langsung ke grup di pengingat Telegram
  startBlock: bigint; // blok deploy Kocok, indexer mulai dari sini
  confirmations: bigint; // indexer hanya membaca sampai latest - confirmations
  logChunk: bigint; // QIE menolak eth_getLogs lebih dari 10.000 blok
  pollMs: number;
}

// rpc3 sengaja tidak dipakai (keputusan Riko).
export const TESTNET_RPC_URLS = [1, 2, 4, 5].map((n) => `https://rpc${n}testnet.qie.digital`);

const TESTNET: NetworkConfig = {
  name: "testnet",
  chainId: 1983,
  rpcUrls: TESTNET_RPC_URLS,
  kocok: getAddress("0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A"),
  token: getAddress("0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4"),
  tokenSymbol: "MockQUSDC",
  appUrl: "https://kocokarisan.vercel.app",
  startBlock: 9_542_807n,
  confirmations: 5n,
  logChunk: 5_000n,
  pollMs: 4_000,
};

export interface ConfigInput {
  network: string;
  kocok?: string | undefined; // hanya untuk anvil
  token?: string | undefined; // hanya untuk anvil
  rpcUrls?: string | undefined; // daftar dipisah koma, menimpa default
}

export function validateRpcUrls(urls: string[]): string[] {
  const clean = [...new Set(urls.map((u) => u.trim()).filter((u) => u.length > 0))];
  if (clean.length === 0) throw new Error("Daftar RPC kosong");
  for (const url of clean) {
    if (!/^https?:\/\//.test(url)) throw new Error(`RPC harus http atau https: ${url}`);
    if (/\/\/rpc3(testnet)?\./.test(url)) throw new Error(`rpc3 tidak boleh dipakai: ${url}`);
  }
  return clean;
}

export function loadConfig(input: ConfigInput): NetworkConfig {
  const override = input.rpcUrls ? validateRpcUrls(input.rpcUrls.split(",")) : undefined;

  if (input.network === "testnet") {
    if (input.kocok || input.token) throw new Error("Alamat testnet resmi tidak bisa diganti");
    return { ...TESTNET, rpcUrls: override ?? TESTNET.rpcUrls };
  }

  if (input.network === "anvil") {
    if (!input.kocok) throw new Error("Anvil butuh alamat Kocok (--kocok)");
    return {
      name: "anvil",
      chainId: 31_337,
      rpcUrls: override ?? ["http://127.0.0.1:8546"],
      kocok: getAddress(input.kocok),
      token: input.token ? getAddress(input.token) : undefined,
      tokenSymbol: "MockQUSDC",
      appUrl: undefined, // anvil tidak punya situs resmi
      startBlock: 0n,
      confirmations: 0n,
      logChunk: 5_000n,
      pollMs: 500,
    };
  }

  throw new Error(`Jaringan tidak dikenal: ${input.network}. Pilih anvil atau testnet`);
}

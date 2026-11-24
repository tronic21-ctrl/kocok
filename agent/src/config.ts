// Konfigurasi jaringan. Alamat testnet dan mainnet resmi dikunci di sini (lihat README), tidak bisa diganti lewat env,
// supaya keeper tidak bisa diarahkan ke kontrak lain.
//
// Sumber chain ID, RPC, dan explorer: dokumentasi resmi QIE, halaman "4. Access Mainnet or Testnet"
// (https://docs.qie.digital/getting-started-with-qie-blockchain/4.-access-mainnet-or-testnet), dicek 15 November 2026,
// dan setiap RPC mainnet menjawab eth_chainId 1990 saat dicek.
import { getAddress, type Address } from "viem";

export type NetworkName = "anvil" | "testnet" | "mainnet";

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
  /** Batas gas price bawaan keeper (gwei), bisa diganti --max-gas-gwei. */
  maxGasGwei: string;
}

// rpc3 sengaja tidak dipakai (keputusan Riko), di testnet dan mainnet.
export const TESTNET_RPC_URLS = [1, 2, 4, 5].map((n) => `https://rpc${n}testnet.qie.digital`);
export const MAINNET_RPC_URLS = [1, 2, 4, 5].map((n) => `https://rpc${n}mainnet.qie.digital`);

/** QUSDC di QIE mainnet (6 desimal). Hasil cek peran dan kode ada di docs/cek-qusdc-mainnet.md. */
export const MAINNET_QUSDC = getAddress("0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5");

/** Diisi Riko sesudah deploy mainnet (docs/mainnet.md langkah 4). Selama kocok kosong, agent menolak jalan di mainnet.
 *  startBlock = blok transaksi deploy Kocok. appUrl = situs resmi build mainnet, kosong = pengingat tanpa tautan. */
export const MAINNET_DEPLOY: { kocok: string | undefined; startBlock: bigint | undefined; appUrl: string | undefined } = {
  kocok: "0x1De5501321A6AE82Dc24cd7Aa9F34d2bC2d8bdCe",
  startBlock: 12_139_367n,
  appUrl: undefined, // situs mainnet belum ada; pengingat terkirim tanpa tautan
};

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
  maxGasGwei: "1", // gas price testnet sekitar 7 wei
};

/** Bagian mainnet yang tidak bergantung pada deploy. */
export const MAINNET_BASE = {
  name: "mainnet",
  chainId: 1990,
  rpcUrls: MAINNET_RPC_URLS,
  token: MAINNET_QUSDC,
  tokenSymbol: "QUSDC",
  explorer: "https://mainnet.qie.digital",
  confirmations: 5n,
  logChunk: 5_000n,
  pollMs: 4_000,
  maxGasGwei: "10", // gas price mainnet 1,125 gwei saat dicek 15 November 2026; batas testnet 1 gwei akan menolak semua draw
} as const;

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
    if (/\/\/rpc3(testnet|mainnet)?\./.test(url)) throw new Error(`rpc3 tidak boleh dipakai: ${url}`);
  }
  return clean;
}

export function loadConfig(input: ConfigInput): NetworkConfig {
  const override = input.rpcUrls ? validateRpcUrls(input.rpcUrls.split(",")) : undefined;

  if (input.network === "testnet") {
    if (input.kocok || input.token) throw new Error("Alamat testnet resmi tidak bisa diganti");
    return { ...TESTNET, rpcUrls: override ?? TESTNET.rpcUrls };
  }

  if (input.network === "mainnet") {
    if (input.kocok || input.token) throw new Error("Alamat mainnet resmi tidak bisa diganti");
    return mainnetConfig(MAINNET_DEPLOY, override);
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
      maxGasGwei: "1",
    };
  }

  throw new Error(`Jaringan tidak dikenal: ${input.network}. Pilih anvil, testnet, atau mainnet`);
}

/** Config mainnet dari isian deploy. Menolak kalau alamat Kocok atau blok deploy belum diisi. */
export function mainnetConfig(deploy: typeof MAINNET_DEPLOY, rpcOverride?: string[]): NetworkConfig {
  if (!deploy.kocok || deploy.startBlock === undefined) {
    throw new Error(
      "Jaringan mainnet belum bisa dipakai: alamat kontrak Kocok mainnet belum diisi, jadi kontraknya tidak dikenal. " +
        "Isi MAINNET_DEPLOY di agent/src/config.ts sesudah deploy (docs/mainnet.md)",
    );
  }
  const { explorer: _explorer, ...base } = MAINNET_BASE;
  return {
    ...base,
    rpcUrls: rpcOverride ?? [...MAINNET_RPC_URLS],
    kocok: getAddress(deploy.kocok),
    appUrl: deploy.appUrl,
    startBlock: deploy.startBlock,
  };
}

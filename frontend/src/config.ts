// Jaringan dan alamat resmi. Aplikasi hanya mengenali alamat Kocok di sini (temuan R3-2):
// salinan kontrak di alamat lain, walau kodenya sama, tidak bisa dipakai lewat aplikasi ini.
// Alamat testnet harus sama dengan agent/src/config.ts (dijaga test/config.test.ts).
import { getAddress, type Address } from "viem";

export interface Jaringan {
  nama: "testnet" | "anvil";
  label: string;
  chainId: number;
  rpcUrls: string[];
  kocok: Address;
  token: Address;
  startBlock: bigint; // blok deploy Kocok, pemindaian event mulai dari sini
  logChunk: bigint; // QIE menolak eth_getLogs lebih dari 10.000 blok
  explorer: string | undefined;
  faucet: string | undefined;
  tokenUji: boolean; // token boleh di-mint siapa pun (MockQUSDC)
  simbolToken: string; // nama token yang ditampilkan
}

// rpc3 sengaja tidak dipakai (keputusan Riko)
export const TESTNET: Jaringan = {
  nama: "testnet",
  label: "QIE Testnet",
  chainId: 1983,
  rpcUrls: [1, 2, 4, 5].map((n) => `https://rpc${n}testnet.qie.digital`),
  kocok: getAddress("0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A"),
  token: getAddress("0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4"),
  startBlock: 9_542_807n,
  logChunk: 10_000n,
  explorer: "https://testnet.qie.digital",
  faucet: "https://www.qie.digital/faucet",
  tokenUji: true,
  simbolToken: "MockQUSDC",
};

type Env = Record<string, string | undefined>;

/** Alamat anvil hanya dari env saat build (VITE_KOCOK_ANVIL dan VITE_TOKEN_ANVIL), dan hanya untuk chain 31337. */
export function anvilDari(env: Env): Jaringan | undefined {
  if (!env.VITE_KOCOK_ANVIL || !env.VITE_TOKEN_ANVIL) return undefined;
  return {
    nama: "anvil",
    label: "Anvil (lokal)",
    chainId: 31_337,
    rpcUrls: [env.VITE_RPC_ANVIL ?? "http://127.0.0.1:8546"],
    kocok: getAddress(env.VITE_KOCOK_ANVIL),
    token: getAddress(env.VITE_TOKEN_ANVIL),
    startBlock: 0n,
    logChunk: 10_000n,
    explorer: undefined,
    faucet: undefined,
    tokenUji: true,
    simbolToken: "MockQUSDC",
  };
}

/** Satu jaringan per build. Bawaan testnet; VITE_JARINGAN=anvil untuk uji lokal. */
export function pilihJaringan(env: Env): Jaringan {
  if (env.VITE_JARINGAN === "anvil") {
    const anvil = anvilDari(env);
    if (!anvil) throw new Error("VITE_JARINGAN=anvil butuh VITE_KOCOK_ANVIL dan VITE_TOKEN_ANVIL");
    return anvil;
  }
  return TESTNET;
}

const viteEnv = (import.meta as { env?: Env }).env ?? {};
export const JARINGAN: Jaringan = pilihJaringan(viteEnv);

/** Alamat situs resmi testnet. Ditampilkan di peringatan "Penting", dan aplikasi memberi tanda kalau dibuka dari
 *  alamat lain. Tidak ikut ditandatangani, jadi menggantinya tidak mengubah rahasia amplop. */
export const SITUS_RESMI_TESTNET = "kocokarisan.vercel.app";

/** VITE_SITUS_RESMI saat build menimpa nilai bawaan. Build anvil tidak punya situs resmi. */
export function situsResmiDari(env: Env, j: Jaringan): string | undefined {
  const dariEnv = env.VITE_SITUS_RESMI?.trim();
  if (dariEnv) return dariEnv;
  return j.nama === "testnet" ? SITUS_RESMI_TESTNET : undefined;
}

export const SITUS_RESMI: string | undefined = situsResmiDari(viteEnv, JARINGAN);

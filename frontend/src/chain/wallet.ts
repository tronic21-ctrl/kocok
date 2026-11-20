// Menyambung dompet bawaan browser: daftar EIP-6963 (Rabby, MetaMask, dan lain-lain), atau window.ethereum
// untuk browser di dalam aplikasi dompet HP. Tanpa paket tambahan dan tanpa akun pihak ketiga.
import { kamus } from "../bahasa/index.ts";
import { createWalletClient, custom, getAddress, numberToHex, type Address, type EIP1193Provider, type WalletClient } from "viem";
import type { Jaringan } from "../config.ts";
import { chainViem } from "./baca.ts";

export interface InfoDompet {
  id: string;
  nama: string;
  ikon: string | undefined;
  provider: EIP1193Provider;
}

interface AnnounceEvent extends Event {
  detail: { info: { uuid: string; name: string; icon: string; rdns: string }; provider: EIP1193Provider };
}

/** Mengumpulkan dompet yang tersedia selama `tungguMs`. */
export function cariDompet(tungguMs = 400): Promise<InfoDompet[]> {
  return new Promise((resolve) => {
    const daftar = new Map<string, InfoDompet>();
    const terima = (e: Event) => {
      const { info, provider } = (e as AnnounceEvent).detail;
      daftar.set(info.rdns || info.uuid, { id: info.rdns || info.uuid, nama: info.name, ikon: info.icon, provider });
    };
    window.addEventListener("eip6963:announceProvider", terima);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    setTimeout(() => {
      window.removeEventListener("eip6963:announceProvider", terima);
      const bawaan = (window as { ethereum?: EIP1193Provider }).ethereum;
      if (daftar.size === 0 && bawaan) daftar.set("bawaan", { id: "bawaan", nama: kamus().galat.dompetBawaan, ikon: undefined, provider: bawaan });
      resolve([...daftar.values()]);
    }, tungguMs);
  });
}

export async function sambung(provider: EIP1193Provider, j: Jaringan): Promise<{ akun: Address; wallet: WalletClient }> {
  const akunList = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!akunList[0]) throw new Error(kamus().galat.dompetTanpaAlamat);
  const akun = getAddress(akunList[0]);
  const wallet = createWalletClient({ account: akun, chain: chainViem(j), transport: custom(provider) });
  return { akun, wallet };
}

export async function jaringanDompet(provider: EIP1193Provider): Promise<number> {
  return Number(await provider.request({ method: "eth_chainId" }));
}

/** Pindah ke jaringan aplikasi. Kalau dompet belum mengenalnya, tambahkan dulu. */
export async function pindahJaringan(provider: EIP1193Provider, j: Jaringan): Promise<void> {
  const chainId = numberToHex(j.chainId);
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (err) {
    const kode = (err as { code?: number }).code;
    if (kode !== 4902 && kode !== -32603) throw err;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId,
          chainName: j.label,
          nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
          rpcUrls: j.rpcUrls,
          blockExplorerUrls: j.explorer ? [j.explorer] : undefined,
        },
      ],
    });
  }
}

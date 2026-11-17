// Uji Rabby mobile: dompet di jaringan lain otomatis diminta pindah, dan kalau belum kenal jaringannya, ditambahkan
// lewat wallet_addEthereumChain. Data jaringan mainnet yang dikirim harus sesuai dokumentasi resmi QIE: chain 1990,
// RPC hanya rpc1, rpc2, rpc4, rpc5 (rpc3 tidak dipakai), simbol QIE 18 desimal, explorer mainnet.qie.digital.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { EIP1193Provider } from "viem";
import { pindahJaringan } from "../src/chain/wallet.ts";
import { mainnetDari, TESTNET } from "../src/config.ts";

function dompetTiruan(kenal: boolean) {
  const panggilan: { method: string; params?: unknown }[] = [];
  const provider = {
    request: async ({ method, params }: { method: string; params?: unknown }) => {
      panggilan.push({ method, params });
      if (method === "wallet_switchEthereumChain" && !kenal) throw Object.assign(new Error("Unrecognized chain"), { code: 4902 });
      return null;
    },
  } as unknown as EIP1193Provider;
  return { provider, panggilan };
}

test("mainnet: data wallet_addEthereumChain sesuai dokumentasi QIE, tanpa rpc3", async () => {
  const j = mainnetDari({ kocok: "0x5fbdb2315678afecb367f032d93f642f64180aa3", startBlock: 1n });
  const { provider, panggilan } = dompetTiruan(false);
  await pindahJaringan(provider, j);
  assert.deepEqual(panggilan.map((p) => p.method), ["wallet_switchEthereumChain", "wallet_addEthereumChain"]);
  assert.deepEqual(panggilan[1]!.params, [
    {
      chainId: "0x7c6",
      chainName: "QIE Mainnet",
      nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
      rpcUrls: ["https://rpc1mainnet.qie.digital", "https://rpc2mainnet.qie.digital", "https://rpc4mainnet.qie.digital", "https://rpc5mainnet.qie.digital"],
      blockExplorerUrls: ["https://mainnet.qie.digital"],
    },
  ]);
});

test("dompet yang sudah kenal jaringannya hanya diminta pindah, tidak ditambah ulang", async () => {
  const { provider, panggilan } = dompetTiruan(true);
  await pindahJaringan(provider, TESTNET);
  assert.deepEqual(panggilan, [{ method: "wallet_switchEthereumChain", params: [{ chainId: "0x7bf" }] }]);
});

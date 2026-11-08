// Saldo kurang: gabung dan setor berhenti SEBELUM dompet diminta izin, tanda tangan, atau transaksi apa pun.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createWalletClient, erc20Abi, http, type Address } from "viem";
import { ambilTokenUji, buatGrup, gabung, SaldoKurang, setor, type Konteks, type StatusLangkah } from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, buatClient, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import type { Penyimpanan } from "../src/logika/amplop.ts";
import { aturSimbolToken } from "../src/logika/format.ts";
import { PERIOD, REVEAL, startAnvil, type Anvil } from "../../agent/test/helpers/anvil.ts";

const C = 100_000_000n;

class Simpan implements Penyimpanan {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

let anvil: Anvil;
let j: Jaringan;
before(async () => {
  anvil = await startAnvil();
  j = anvilDari({ VITE_KOCOK_ANVIL: anvil.kocok, VITE_TOKEN_ANVIL: anvil.token, VITE_RPC_ANVIL: anvil.url })!;
  aturSimbolToken(j.simbolToken); // sama seperti main.tsx
});
after(() => anvil?.stop());

function ctx(akun: Address, catatan: StatusLangkah[] = []): Konteks {
  const wallet = createWalletClient({ account: akun, chain: chainViem(j), transport: http(anvil.url) });
  // setiap permintaan ke dompet dicatat; saldo kurang berarti tidak boleh ada satu pun
  const awasi = {
    ...wallet,
    signTypedData: async (...a: Parameters<typeof wallet.signTypedData>) => (catatan.push({ langkah: 0, total: 0, judul: "tanda tangan", keadaan: "menunggu-dompet" }), wallet.signTypedData(...a)),
  } as typeof wallet;
  return { pub: buatClient(j), wallet: awasi, akun, j, simpan: new Simpan(), lapor: (s) => catatan.push(s) };
}

const izin = (alamat: Address) =>
  anvil.pub.readContract({ address: anvil.token, abi: erc20Abi, functionName: "allowance", args: [alamat, anvil.kocok] });

test("gabung tanpa saldo cukup: pesan token uji, tanpa izin dan tanpa transaksi", async () => {
  const [pembuat, a] = anvil.accounts as [Address, Address];
  const id = await buatGrup(ctx(pembuat), {
    size: 3, contribution: C, minCollateral: C, period: BigInt(PERIOD), revealWindow: BigInt(REVEAL), feeBps: 100, coverageBps: 10_000,
  });
  const catatan: StatusLangkah[] = [];
  await assert.rejects(gabung(ctx(a, catatan), await bacaGrup(anvil.pub, j, id)), (err: Error) => {
    assert.ok(err instanceof SaldoKurang);
    assert.match(err.message, /^Saldo kurang, ambil token uji dulu\. Butuh 100 MockQUSDC, saldomu 0 MockQUSDC\.$/);
    return true;
  });
  assert.equal(catatan.length, 0, "dompet tidak diminta apa pun");
  assert.equal(await izin(a), 0n);
  assert.equal((await bacaAnggota(anvil.pub, j, id, a)).joined, false);
});

test("setor tanpa saldo cukup: berhenti sebelum tanda tangan amplop", async () => {
  const [pembuat, , b, c, d] = anvil.accounts as [Address, Address, Address, Address, Address];
  const id = await buatGrup(ctx(pembuat), {
    size: 3, contribution: C, minCollateral: C, period: BigInt(PERIOD), revealWindow: BigInt(REVEAL), feeBps: 100, coverageBps: 10_000,
  });
  for (const x of [b, c, d]) {
    await ambilTokenUji(ctx(x), C); // pas untuk jaminan, setelah gabung saldonya 0
    await gabung(ctx(x), await bacaGrup(anvil.pub, j, id));
  }
  const catatan: StatusLangkah[] = [];
  await assert.rejects(setor(ctx(b, catatan), await bacaGrup(anvil.pub, j, id)), SaldoKurang);
  assert.equal(catatan.length, 0, "tidak ada tanda tangan amplop, izin, atau transaksi");
  assert.equal((await bacaAnggota(anvil.pub, j, id, b)).lastPaidRound, 0);
});

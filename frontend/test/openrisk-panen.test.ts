// Risiko terbuka yang diterima Riko (R-FE-3): selama fase setor, batas setor sudah diketahui, jadi situs palsu
// yang meminta tanda tangan "Amplop Kocok" yang sama persis masih bisa mengetahui rahasia amplop korban.
// Tes ini mengunci perilaku itu. Kalau nanti celahnya ditutup, tes ini akan gagal dan perlu diganti.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createWalletClient, http, type Address } from "viem";
import { ambilTokenUji, buatGrup, gabung, setor, type Konteks } from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, buatClient, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import { dataAmplop, hitungKomitmen, rahasiaDariTandaTangan, type Penyimpanan } from "../src/logika/amplop.ts";
import { PERIOD, REVEAL, startAnvil, type Anvil } from "../../agent/test/helpers/anvil.ts";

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
});
after(() => anvil?.stop());

const ctx = (akun: Address): Konteks => ({
  pub: buatClient(j),
  wallet: createWalletClient({ account: akun, chain: chainViem(j), transport: http(anvil.url) }),
  akun,
  j,
  simpan: new Simpan(),
});

test("openRisk: R-FE-3 tanda tangan yang dipanen selama fase setor masih membuka rahasia amplop korban", async () => {
  const [pembuat, a, b, c] = anvil.accounts as [Address, Address, Address, Address];
  for (const x of [a, b, c]) await ambilTokenUji(ctx(x), 10_000_000_000n);
  const id = await buatGrup(ctx(pembuat), {
    size: 3,
    contribution: 100_000_000n,
    minCollateral: 100_000_000n,
    period: BigInt(PERIOD),
    revealWindow: BigInt(REVEAL),
    feeBps: 100,
    coverageBps: 10_000,
  });
  for (const x of [a, b, c]) await gabung(ctx(x), await bacaGrup(anvil.pub, j, id));
  const g = await bacaGrup(anvil.pub, j, id);

  // fase setor: batas setor sudah ada di chain, situs palsu meminta tanda tangan yang sama persis
  const sigDipanen = await ctx(a).wallet.signTypedData({
    account: a,
    ...dataAmplop({ chainId: j.chainId, kocok: j.kocok, grup: id, putaran: g.round, batasSetor: g.contributeDeadline, anggota: a }),
  });
  await setor(ctx(a), g);
  const komit = (await bacaAnggota(anvil.pub, j, id, a)).commitment;
  assert.equal(komit, hitungKomitmen(rahasiaDariTandaTangan(sigDipanen), a, id, g.round), "risiko diterima: rahasia bisa dipanen selama fase setor");
});

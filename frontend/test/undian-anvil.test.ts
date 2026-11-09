// Riwayat undian dari event Drawn di anvil: undian cadangan saat tidak ada yang membuka amplop, lalu undian biasa.
// Rincian pot - upah kocok - uang ditahan = bisa ditarik harus cocok dengan angka di kontrak.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createWalletClient, http, type Address } from "viem";
import { ambilTokenUji, bukaAmplop, buatGrup, gabung, kocok, setor, type Konteks } from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, bacaUndian, buatClient, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import type { Penyimpanan } from "../src/logika/amplop.ts";
import { faseGrup } from "../src/logika/aturan.ts";
import { statusAnggota, undianCadangan } from "../src/logika/tampilan.ts";
import { PERIOD, REVEAL, startAnvil, warp, type Anvil } from "../../agent/test/helpers/anvil.ts";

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
});
after(() => anvil?.stop());

const simpanan = new Map<Address, Simpan>();
function ctx(akun: Address): Konteks {
  if (!simpanan.has(akun)) simpanan.set(akun, new Simpan());
  const wallet = createWalletClient({ account: akun, chain: chainViem(j), transport: http(anvil.url) });
  return { pub: buatClient(j), wallet, akun, j, simpan: simpanan.get(akun)! };
}

test("tidak ada yang membuka amplop: undian cadangan tercatat, rincian uang pemenang cocok dengan kontrak", async () => {
  const [pembuat, a, b, c] = anvil.accounts as [Address, Address, Address, Address];
  const pengocok = anvil.accounts[9]!;
  const anggota = [a, b, c];
  for (const x of anggota) await ambilTokenUji(ctx(x), 1_000n * C);
  const id = await buatGrup(ctx(pembuat), {
    size: 3, contribution: C, minCollateral: C, period: BigInt(PERIOD), revealWindow: BigInt(REVEAL), feeBps: 100, coverageBps: 10_000,
  });
  for (const x of anggota) await gabung(ctx(x), await bacaGrup(anvil.pub, j, id));

  // putaran 1: semua setor, tidak ada yang membuka amplop
  let g = await bacaGrup(anvil.pub, j, id);
  for (const x of anggota) await setor(ctx(x), g);
  await warp(anvil, PERIOD + REVEAL + 2);
  g = await bacaGrup(anvil.pub, j, id);
  const sekarang = (await anvil.pub.getBlock()).timestamp;
  const daftar = await Promise.all(anggota.map((x) => bacaAnggota(anvil.pub, j, id, x)));
  const fase = faseGrup(g, sekarang);
  assert.equal(fase, "siap-dikocok");
  assert.equal(undianCadangan(g, daftar, fase), true);
  assert.deepEqual(daftar.map((m) => statusAnggota(g, m, fase, true).teks), Array(3).fill("Ikut undian cadangan"));

  await kocok(ctx(pengocok), g);
  const simpan = new Simpan();
  const [u1] = await bacaUndian(anvil.pub, j, id, simpan);
  assert.ok(u1);
  assert.equal(u1.putaran, 1);
  assert.equal(u1.cadangan, true, "event Drawn menandai cara cadangan");
  assert.ok(anggota.includes(u1.pemenang));
  assert.equal(u1.bisaDitarik + u1.ditahan + u1.upah, 3n * C, "pot = bisa ditarik + uang ditahan + upah kocok");
  assert.equal(u1.upah, (3n * C) / 100n);
  const m1 = await bacaAnggota(anvil.pub, j, id, u1.pemenang);
  assert.equal(m1.claimable, u1.bisaDitarik);
  assert.equal(m1.withheld, u1.ditahan);
  assert.equal(statusAnggota(await bacaGrup(anvil.pub, j, id), m1, "setor", false).teks, "! Belum setor (giliran putaran 1)");

  // putaran 2: satu calon membuka amplop, jadi undian biasa
  g = await bacaGrup(anvil.pub, j, id);
  for (const x of anggota) await setor(ctx(x), g);
  await warp(anvil, PERIOD + 1);
  g = await bacaGrup(anvil.pub, j, id);
  const pembuka = anggota.find((x) => x !== u1.pemenang)!;
  await bukaAmplop(ctx(pembuka), g);
  await warp(anvil, REVEAL + 1);
  await kocok(ctx(pengocok), g);

  const riwayat = await bacaUndian(anvil.pub, j, id, simpan); // memakai cache, hanya membaca blok baru
  assert.deepEqual(riwayat.map((u) => [u.putaran, u.cadangan]), [[1, true], [2, false]]);
  assert.equal(riwayat[1]!.pemenang, pembuka, "hanya yang membuka amplop yang ikut undian biasa");
  assert.deepEqual(await bacaUndian(anvil.pub, j, id, new Simpan()), riwayat, "tanpa cache hasilnya sama");
});

// Tes bukti review keamanan kedua, khusus perubahan amplop.ts di commit 454aa4b (batasSetor dan bentukBaku).
// Tes yang menulis "seharusnya aman" dan GAGAL berarti celahnya ada.
// R2-1 dikunci sebagai openRisk atas keputusan Riko: tesnya mengunci perilaku yang diterima, dan akan gagal kalau
// celahnya nanti ditutup (misalnya amplop diikat ke hash blok NextRound, opsi setelah hackathon).
// Akun anvil menandatangani lewat RPC, tes tidak memegang private key.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import {
  createWalletClient,
  http,
  parseSignature,
  serializeSignature,
  toHex,
  verifyTypedData,
  type Address,
  type Hex,
} from "viem";
import { kocokAbi } from "../src/abi.ts";
import { setor, type Konteks } from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, buatClient, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import {
  bentukBaku,
  dataAmplop,
  hitungKomitmen,
  rahasiaDariTandaTangan,
  tandaTanganStabil,
  type Penyimpanan,
} from "../src/logika/amplop.ts";
import { contributeAll, createFullGroup, revealAll, send, startAnvil, warp, PERIOD, type Anvil } from "../../agent/test/helpers/anvil.ts";

const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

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

// ------------------------------------------------------------------ R2-1: batasSetor bisa ditebak

test("openRisk: R2-1 tanda tangan amplop putaran 2 masih bisa dipanen sebelum putaran 2 dimulai (batas setor bisa ditebak)", async () => {
  const { id, members } = await createFullGroup(anvil, 3);
  // putaran 1 berjalan normal (rahasia putaran 1 tidak relevan untuk serangan ini)
  await contributeAll(anvil, id, members);
  await warp(anvil, PERIOD + 1);
  await revealAll(anvil, id, 1, members);

  const g1 = await bacaGrup(anvil.pub, j, id);
  const R = g1.revealDeadline; // publik sejak putaran 1 dimulai

  // SEBELUM draw putaran 1: situs palsu meminta setiap calon korban menandatangani 4 tebakan batas setor putaran 2.
  // Di QIE, jarak antarblok 3-5 detik (sampel 60 blok mainnet: 3 atau 4 detik), jadi blok pertama yang boleh draw
  // punya timestamp di R+1 .. R+4. Empat tebakan menutup semua kemungkinan.
  const tebakan = [1n, 2n, 3n, 4n].map((k) => R + k + BigInt(PERIOD));
  const panen = new Map<Address, Hex[]>();
  for (const korban of members) {
    const sigs: Hex[] = [];
    for (const batasSetor of tebakan) {
      sigs.push(
        await ctx(korban).wallet.signTypedData({
          account: korban,
          ...dataAmplop({ chainId: j.chainId, kocok: j.kocok, grup: id, putaran: 2, batasSetor, anggota: korban }),
        }),
      );
    }
    panen.set(korban, sigs);
  }

  // Model blok pertama setelah revealDeadline di QIE (3 detik setelah blok sebelumnya). Pemanggil draw bisa siapa saja:
  // keeper jujur, atau penyerang yang memakai kontrak pembungkus "draw hanya kalau block.timestamp ada di daftar".
  await anvil.pub.request({ method: "evm_setNextBlockTimestamp" as never, params: [Number(R + 3n)] as never });
  await send(anvil, anvil.accounts[9]!, anvil.kocok, kocokAbi, "draw", [id]);

  const g2 = await bacaGrup(anvil.pub, j, id);
  assert.equal(g2.round, 2);
  let bocor = 0;
  for (const korban of members) {
    const m = await bacaAnggota(anvil.pub, j, id, korban);
    if (m.won) continue;
    await setor(ctx(korban), g2); // korban setor normal di aplikasi resmi, tanda tangan baru
    const komit = (await bacaAnggota(anvil.pub, j, id, korban)).commitment;
    const dipanen = panen.get(korban)!.some((s) => hitungKomitmen(rahasiaDariTandaTangan(s), korban, id, 2) === komit);
    if (dipanen) bocor++;
  }
  assert.ok(bocor > 0, "risiko diterima: dengan beberapa tebakan batas setor, situs palsu bisa memanen rahasia putaran berikutnya");
});

// ------------------------------------------------------------------ R2-2: bentuk baku tanda tangan

async function sigContoh(): Promise<{ sig: Hex; data: ReturnType<typeof dataAmplop>; akun: Address }> {
  const akun = anvil.accounts[1]!;
  const data = dataAmplop({ chainId: j.chainId, kocok: j.kocok, grup: 77n, putaran: 1, batasSetor: 1_800_000_000n, anggota: akun });
  const sig = await ctx(akun).wallet.signTypedData({ account: akun, ...data });
  return { sig, data, akun };
}

function varian(sig: Hex) {
  const { r, s, yParity } = parseSignature(sig);
  const y01 = (sig.slice(0, 130) + (yParity === 0 ? "00" : "01")) as Hex;
  const sTinggi = toHex(N - BigInt(s), { size: 32 });
  const tinggi = serializeSignature({ r, s: sTinggi, yParity: yParity === 0 ? 1 : 0 });
  const tinggi01 = (tinggi.slice(0, 130) + (yParity === 0 ? "01" : "00")) as Hex;
  return { y01, tinggi, tinggi01, upper: ("0x" + sig.slice(2).toUpperCase()) as Hex };
}

test("R2-2a: semua bentuk dari tanda tangan yang sama menghasilkan rahasia yang sama, dan bentuk baku tetap sah", async () => {
  const { sig, data, akun } = await sigContoh();
  const baku = bentukBaku(sig);
  assert.equal(BigInt(parseSignature(baku).s) <= N / 2n, true, "s rendah");
  assert.match(baku, /(1b|1c)$/);
  assert.equal(bentukBaku(baku), baku, "idempoten");
  for (const [nama, v] of Object.entries(varian(sig))) {
    assert.equal(bentukBaku(v).toLowerCase(), baku.toLowerCase(), nama);
    assert.equal(rahasiaDariTandaTangan(v), rahasiaDariTandaTangan(sig), nama);
    assert.equal(tandaTanganStabil(sig, v), true, nama);
    assert.equal(await verifyTypedData({ address: akun, ...data, signature: bentukBaku(v) }), true, `${nama} tetap sah`);
  }
});

test("R2-2b: tidak ada tabrakan, tanda tangan dari pesan lain atau bentuk tidak sah tidak menyamai bentuk baku", async () => {
  const { sig } = await sigContoh();
  const baku = bentukBaku(sig);
  const { r, s } = parseSignature(sig);
  // v tidak dikenali: dipakai apa adanya, tidak pernah berakhiran 1b/1c, jadi tidak bisa menyamai bentuk baku
  for (const v of ["02", "1d", "25", "26", "ff"]) {
    const aneh = (sig.slice(0, 130) + v) as Hex;
    assert.equal(bentukBaku(aneh), aneh);
    assert.notEqual(rahasiaDariTandaTangan(aneh), rahasiaDariTandaTangan(sig));
  }
  // r atau s di luar rentang: parseSignature menolak, dipakai apa adanya, tidak melempar galat
  const nol = ("0x" + "00".repeat(32) + s.slice(2) + "1b") as Hex;
  const sN = ("0x" + r.slice(2) + N.toString(16) + "1b") as Hex;
  const sMax = ("0x" + r.slice(2) + "ff".repeat(32) + "1c") as Hex;
  for (const x of [nol, sN, sMax]) {
    assert.doesNotThrow(() => bentukBaku(x));
    assert.equal(bentukBaku(x), x);
    assert.notEqual(bentukBaku(x).toLowerCase(), baku.toLowerCase());
  }
  // panjang lain dibiarkan dan tidak dianggap stabil
  const pendek = sig.slice(0, 130) as Hex;
  assert.equal(bentukBaku(pendek), pendek);
  assert.equal(tandaTanganStabil(pendek, pendek), false);
});

test("R2-2c: batasSetor uint64 menolak nilai di luar rentang, bukan memotongnya diam-diam", async () => {
  const akun = anvil.accounts[1]!;
  const base = { chainId: j.chainId, kocok: j.kocok, grup: 1n, putaran: 1, anggota: akun };
  await assert.rejects(ctx(akun).wallet.signTypedData({ account: akun, ...dataAmplop({ ...base, batasSetor: 2n ** 64n }) }));
});

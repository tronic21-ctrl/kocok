// Siklus penuh lewat aksi.ts (fungsi yang sama dengan yang dipanggil layar), di anvil.
// Akun anvil menandatangani EIP-712, personal_sign, dan transaksi lewat RPC, jadi tes tidak memegang private key.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createWalletClient, erc20Abi, http, keccak256, toHex, verifyMessage, type Address, type Hex, type WalletClient } from "viem";
import { kocokAbi } from "../src/abi.ts";
import {
  ambilTokenUji,
  AmplopTidakCocok,
  bacaPesanTautan,
  bukaAmplop,
  buatGrup,
  DompetTidakStabil,
  gabung,
  GalatAksi,
  keluar,
  kocok,
  kunciRahasia,
  setor,
  tandaTanganTautan,
  tarikHadiah,
  tarikSisa,
  type Konteks,
  type StatusLangkah,
} from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, buatClient, chainViem, pindaiGrupku } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import { hitungKomitmen, statusDompet, type Penyimpanan } from "../src/logika/amplop.ts";
import { wouldBeFined } from "../src/logika/aturan.ts";
import { TERJEMAHAN_GALAT } from "../src/logika/galat.ts";
import { STATUS } from "../src/logika/tipe.ts";
import { PERIOD, REVEAL, startAnvil, warp, type Anvil } from "../../agent/test/helpers/anvil.ts";
import { linkMessage } from "../../agent/src/tautan.ts";

const C = 100_000_000n;
const G = 100_000_000n;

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

function dompet(akun: Address): WalletClient {
  return createWalletClient({ account: akun, chain: chainViem(j), transport: http(anvil.url) });
}

function ctx(akun: Address, simpan: Penyimpanan = new Simpan(), catatan?: StatusLangkah[], wallet?: WalletClient): Konteks {
  return { pub: buatClient(j), wallet: wallet ?? dompet(akun), akun, j, simpan, lapor: (s) => catatan?.push(s) };
}

const saldo = (alamat: Address) =>
  anvil.pub.readContract({ address: anvil.token, abi: erc20Abi, functionName: "balanceOf", args: [alamat] });
const izin = (alamat: Address) =>
  anvil.pub.readContract({ address: anvil.token, abi: erc20Abi, functionName: "allowance", args: [alamat, anvil.kocok] });

async function grupBaru(size: number, pembuat: Address) {
  return buatGrup(ctx(pembuat), {
    size,
    contribution: C,
    minCollateral: G,
    period: BigInt(PERIOD),
    revealWindow: BigInt(REVEAL),
    feeBps: 100,
    coverageBps: 10_000,
  });
}

test("komitmen di frontend sama dengan computeCommitment di kontrak", async () => {
  const rahasia = keccak256(toHex("contoh"));
  const anggota = anvil.accounts[1]!;
  const diKontrak = await anvil.pub.readContract({
    address: anvil.kocok,
    abi: kocokAbi,
    functionName: "computeCommitment",
    args: [rahasia, anggota, 7n, 3],
  });
  assert.equal(hitungKomitmen(rahasia, anggota, 7n, 3), diKontrak);
});

test("siklus penuh: buat, gabung, setor, buka amplop, kocok, tarik hadiah, tarik sisa", async () => {
  const [pembuat, a, b, c] = anvil.accounts as [Address, Address, Address, Address];
  const pengocok = anvil.accounts[9]!;
  const anggota = [a, b, c];
  const simpan = new Map(anggota.map((x) => [x, new Simpan()]));
  const catatan = new Map(anggota.map((x) => [x, [] as StatusLangkah[]]));
  const c_ = (x: Address) => ctx(x, simpan.get(x), catatan.get(x));

  for (const x of anggota) await ambilTokenUji(c_(x), 1_000n * C);
  const id = await grupBaru(3, pembuat);

  for (const x of anggota) {
    await gabung(c_(x), await bacaGrup(anvil.pub, j, id));
    assert.equal(await izin(x), 0n, "approve pas: izin habis terpakai, tidak tersisa");
  }
  assert.deepEqual(
    catatan.get(a)!.filter((s) => s.keadaan === "berhasil").map((s) => `${s.langkah}/${s.total}`),
    ["1/1", "1/2", "2/2"],
    "token uji 1 langkah, gabung 2 langkah (izin pas lalu gabung)",
  );

  const saldoAwal = new Map<Address, bigint>();
  for (const x of anggota) saldoAwal.set(x, await saldo(x));
  const feeAwal = await saldo(pengocok);

  for (let putaran = 1; putaran <= 3; putaran++) {
    let g = await bacaGrup(anvil.pub, j, id);
    assert.equal(g.round, putaran);
    for (const x of anggota) {
      catatan.get(x)!.length = 0;
      await setor(c_(x), g);
      const total = catatan.get(x)![0]!.total;
      if (putaran === 1) assert.equal(total, 4, "setoran pertama: 2 tanda tangan uji, izin, setor");
      assert.equal(await izin(x), 0n);
    }
    assert.equal(statusDompet(simpan.get(a)!, j.chainId, a), "stabil");

    await warp(anvil, PERIOD + 1);
    g = await bacaGrup(anvil.pub, j, id);
    for (const x of anggota) {
      const m = await bacaAnggota(anvil.pub, j, id, x);
      if (!wouldBeFined(m, g.round)) continue;
      if (putaran === 2 && x === anggota.find((y) => y !== a)) {
        // cache dirusak: rahasia dibuat ulang dari tanda tangan, lalu dicocokkan dengan chain
        simpan.get(x)!.setItem(kunciRahasia(c_(x), g), keccak256(toHex("rusak")));
      }
      catatan.get(x)!.length = 0;
      await bukaAmplop(c_(x), g);
      assert.equal((await bacaAnggota(anvil.pub, j, id, x)).revealedRound, g.round);
    }

    await warp(anvil, REVEAL + 1);
    await kocok(ctx(pengocok), g);
    g = await bacaGrup(anvil.pub, j, id);
    for (const x of anggota) {
      const m = await bacaAnggota(anvil.pub, j, id, x);
      if (m.won && m.claimable > 0n && m.debt === 0n && g.status !== STATUS.Completed) await tarikHadiah(c_(x), g);
    }
  }

  const g = await bacaGrup(anvil.pub, j, id);
  assert.equal(g.status, STATUS.Completed);
  for (const x of anggota) await tarikSisa(c_(x), g);
  assert.equal(await saldo(anvil.kocok), 0n, "kontrak kosong");
  assert.equal((await saldo(pengocok)) - feeAwal, 3n * 3n * C / 100n, "pengocok bukan anggota menerima fee 1% x 3 putaran");
  for (const x of anggota) {
    assert.equal((await saldo(x)) + G, saldoAwal.get(x)! + G + G - 3n * C / 100n, "setiap anggota hanya membayar bagian fee");
  }

  const grupku = await pindaiGrupku(anvil.pub, j, a, new Simpan());
  assert.ok(grupku.includes(id), "Grupku menemukan grup dari event Joined");
});

test("dompet yang tanda tangannya berubah: ditolak kecuali diizinkan, dan amplop tidak dibuka tanpa cache", async () => {
  const [pembuat, , , , d, e, f] = anvil.accounts as Address[];
  const id = await grupBaru(3, pembuat!);
  for (const x of [d!, e!, f!]) {
    await ambilTokenUji(ctx(x), 1_000n * C);
    await gabung(ctx(x), await bacaGrup(anvil.pub, j, id));
  }
  const asli = dompet(d!);
  const berubah = { ...asli, signTypedData: async () => toHex(crypto.getRandomValues(new Uint8Array(65))) } as WalletClient;
  const simpanD = new Simpan();
  let g = await bacaGrup(anvil.pub, j, id);

  await assert.rejects(setor(ctx(d!, simpanD, undefined, berubah), g), DompetTidakStabil);
  assert.equal((await bacaAnggota(anvil.pub, j, id, d!)).lastPaidRound, 0, "setor tidak dikirim");
  assert.equal(statusDompet(simpanD, j.chainId, d!), "tidak-stabil");

  await setor(ctx(d!, simpanD, undefined, berubah), g, { izinkanTidakStabil: true });
  for (const x of [e!, f!]) await setor(ctx(x), g);
  await warp(anvil, PERIOD + 1);
  g = await bacaGrup(anvil.pub, j, id);

  const tanpaCache = new Simpan();
  await assert.rejects(bukaAmplop(ctx(d!, tanpaCache, undefined, berubah), g), AmplopTidakCocok);
  assert.equal((await bacaAnggota(anvil.pub, j, id, d!)).revealedRound, 0, "amplop tidak dikirim");

  await bukaAmplop(ctx(d!, simpanD, undefined, berubah), g); // dari HP yang sama: cache cocok
  assert.equal((await bacaAnggota(anvil.pub, j, id, d!)).revealedRound, 1);
});

test("keluar dari grup yang belum penuh mengembalikan jaminan utuh, dan error kontrak diterjemahkan", async () => {
  const [pembuat, , , , , , , h] = anvil.accounts as Address[];
  await ambilTokenUji(ctx(h!), 1_000n * C);
  const id = await grupBaru(5, pembuat!);
  const sebelum = await saldo(h!);
  await gabung(ctx(h!), await bacaGrup(anvil.pub, j, id));
  assert.equal(await saldo(h!), sebelum - G);
  await keluar(ctx(h!), await bacaGrup(anvil.pub, j, id));
  assert.equal(await saldo(h!), sebelum);

  const catatan: StatusLangkah[] = [];
  await assert.rejects(keluar(ctx(h!, new Simpan(), catatan), await bacaGrup(anvil.pub, j, id)), (err: Error) => {
    assert.ok(err instanceof GalatAksi);
    assert.equal(err.message, TERJEMAHAN_GALAT.NotMember);
    return true;
  });
  assert.equal(catatan.at(-1)?.keadaan, "gagal");
});

test("tanda tangan tautan Telegram persis sama dengan pesan yang diperiksa bot", async () => {
  const x = anvil.accounts[2]!;
  const nonce = "0123456789abcdef0123456789abcdef";
  const baku = linkMessage(x, "42", nonce, 2_000_000_000);
  const tempelan = baku.replace(/\n/g, "\r\n  ") + "\n";
  assert.equal(bacaPesanTautan(tempelan)?.teks, baku, "spasi dan baris baru dari Telegram dirapikan");

  const perintah = await tandaTanganTautan(ctx(x), tempelan, 1_900_000_000);
  const sig = perintah.replace("/bukti ", "") as Hex;
  assert.ok(await verifyMessage({ address: x, message: baku, signature: sig }));

  await assert.rejects(tandaTanganTautan(ctx(anvil.accounts[3]!), tempelan, 1_900_000_000), /Alamat di pesan berbeda/);
  await assert.rejects(tandaTanganTautan(ctx(x), tempelan, 2_000_000_001), /kedaluwarsa/);
  await assert.rejects(tandaTanganTautan(ctx(x), "halo", 1), /tidak dikenali/);
});

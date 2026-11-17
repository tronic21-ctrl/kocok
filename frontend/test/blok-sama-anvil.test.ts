// Bug data basi (uji testnet grup 4 putaran 1, Ketua): sesaat sesudah kocok, pemenang membaca peringatan setor versi
// bukan-pemenang ("diambil dari jaminanmu ... masuk antrean ... didenda") sampai halaman dimuat ulang. Penyebabnya:
// getGroup dan getMember dibaca terpisah di blok "latest", jadi putaran sudah terbaca berganti sementara status
// pemenang belum (node RPC tertinggal, atau kocok jatuh di antara dua bacaan).
//
// Tes ini memakai kontrak asli di anvil, lalu meniru node RPC yang tertinggal: setiap getMember tanpa nomor blok
// dijawab dari blok sebelum kocok. Pembacaan lama (terpisah) menghasilkan kalimat salah; bacaKeadaanGrup (satu blok)
// tidak bisa menghasilkannya.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, custom, getAbiItem, http, toFunctionSelector, toHex, type Address, type Hex, type PublicClient } from "viem";
import { kocokAbi } from "../src/abi.ts";
import { ambilTokenUji, bukaAmplop, buatGrup, gabung, kocok, setor, type Konteks } from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, bacaKeadaanGrup, bacaUndian, buatClient, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import type { Penyimpanan } from "../src/logika/amplop.ts";
import { daftarAksi, faseGrup } from "../src/logika/aturan.ts";
import type { Anggota, Grup } from "../src/logika/tipe.ts";
import { PERIOD, REVEAL, startAnvil, warp, type Anvil } from "../../agent/test/helpers/anvil.ts";

const C = 100_000_000n;
/** Potongan kalimat yang hanya benar untuk anggota yang belum dapat giliran. */
const KALIMAT_BUKAN_PEMENANG = /jaminanmu|masuk antrean|didenda/;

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

function ctx(akun: Address): Konteks {
  const wallet = createWalletClient({ account: akun, chain: chainViem(j), transport: http(anvil.url) });
  return { pub: buatClient(j), wallet, akun, j, simpan: new Simpan() };
}

const SELEKTOR_GET_MEMBER = toFunctionSelector(getAbiItem({ abi: kocokAbi, name: "getMember" }));

/** Client yang meniru node RPC tertinggal untuk getMember di blok "latest". Semua eth_call dicatat. */
function clientTertinggal(blokLama: bigint, catatan: { data: Hex; blok: string }[]): PublicClient {
  return createPublicClient({
    chain: chainViem(j),
    transport: custom({
      request: async ({ method, params }: { method: string; params?: unknown }) => {
        let p = params as unknown[] | undefined;
        if (method === "eth_call" && p) {
          const [panggilan, blok] = p as [{ data: Hex }, string | undefined];
          catatan.push({ data: panggilan.data, blok: blok ?? "latest" });
          if ((blok === undefined || blok === "latest") && panggilan.data.startsWith(SELEKTOR_GET_MEMBER)) p = [panggilan, toHex(blokLama)];
        }
        return anvil.pub.request({ method, params: p } as never);
      },
    }),
  }) as PublicClient;
}

const akibatSetor = (g: Grup, m: Anggota, semua: Anggota[], sekarang: bigint) =>
  daftarAksi(g, m, sekarang, true, semua).find((a) => a.jenis === "setor")?.akibat;

test("sesaat sesudah kocok, pemenang tidak pernah membaca peringatan setor versi bukan-pemenang", async () => {
  const [ketua, b, c] = [anvil.accounts[1]!, anvil.accounts[2]!, anvil.accounts[3]!];
  const pengocok = anvil.accounts[9]!;
  const anggota = [ketua, b, c];
  for (const x of anggota) await ambilTokenUji(ctx(x), 1_000n * C);
  const id = await buatGrup(ctx(ketua), {
    size: 3, contribution: C, minCollateral: C, period: BigInt(PERIOD), revealWindow: BigInt(REVEAL), feeBps: 100, coverageBps: 10_000,
  });
  for (const x of anggota) await gabung(ctx(x), await bacaGrup(anvil.pub, j, id));

  // putaran 1: semua setor, hanya Ketua membuka amplop, jadi Ketua satu-satunya calon dan pasti menang
  let g = await bacaGrup(anvil.pub, j, id);
  for (const x of anggota) await setor(ctx(x), g);
  await warp(anvil, PERIOD + 1);
  g = await bacaGrup(anvil.pub, j, id);
  await bukaAmplop(ctx(ketua), g);
  await warp(anvil, REVEAL + 1);
  const blokSebelumKocok = await anvil.pub.getBlockNumber();
  await kocok(ctx(pengocok), g);
  const [u1] = await bacaUndian(anvil.pub, j, id, new Simpan());
  assert.equal(u1?.pemenang, ketua, "Ketua menang putaran 1");
  const sekarang = (await anvil.pub.getBlock()).timestamp;

  // kebenaran: keadaan sesudah kocok, semuanya dari blok terbaru
  const gBenar = await bacaGrup(anvil.pub, j, id);
  const semuaBenar = await Promise.all(anggota.map((x) => bacaAnggota(anvil.pub, j, id, x)));
  assert.equal(gBenar.round, 2);
  assert.equal(faseGrup(gBenar, sekarang), "setor");
  const ketuaBenar = semuaBenar[0]!;
  assert.equal(ketuaBenar.won, true);
  const kalimatBenar = akibatSetor(gBenar, ketuaBenar, semuaBenar, sekarang)!;
  assert.doesNotMatch(kalimatBenar, KALIMAT_BUKAN_PEMENANG);

  // pembacaan lama (grup lalu anggota, masing-masing "latest") lewat node yang tertinggal: kalimat salah muncul.
  // Bagian ini membuktikan tiruan node tertinggal benar-benar mengulang bug uji testnet.
  const lama = clientTertinggal(blokSebelumKocok, []);
  const gLama = await bacaGrup(lama, j, id);
  const semuaLama = await Promise.all(anggota.map((x) => bacaAnggota(lama, j, id, x)));
  assert.equal(gLama.round, 2, "putaran sudah terbaca berganti");
  assert.equal(semuaLama[0]!.won, false, "status pemenang masih terbaca lama");
  assert.match(akibatSetor(gLama, semuaLama[0]!, semuaLama, sekarang)!, KALIMAT_BUKAN_PEMENANG);

  // perbaikan: bacaKeadaanGrup lewat node yang sama. Semua eth_call memakai satu nomor blok, jadi keadaannya selaras.
  const catatan: { data: Hex; blok: string }[] = [];
  const keadaan = await bacaKeadaanGrup(clientTertinggal(blokSebelumKocok, catatan), j, id);
  const blokDipakai = new Set(catatan.map((x) => x.blok));
  assert.equal(blokDipakai.size, 1, `semua bacaan dari satu blok, bukan ${[...blokDipakai].join(", ")}`);
  assert.equal([...blokDipakai][0], toHex(keadaan.blok));
  assert.ok(catatan.some((x) => x.data.startsWith(SELEKTOR_GET_MEMBER)), "getMember ikut dibaca di blok itu");
  const ketuaKini = keadaan.anggota.find((m) => m.address === ketua)!;
  assert.equal(keadaan.grup.round, 2);
  assert.equal(ketuaKini.won, true);
  const kalimatKini = akibatSetor(keadaan.grup, ketuaKini, keadaan.anggota, sekarang)!;
  assert.doesNotMatch(kalimatKini, KALIMAT_BUKAN_PEMENANG);
  assert.equal(kalimatKini, kalimatBenar);
});

test("keadaan dari satu blok: jumlah anggota yang sudah menang sama dengan putaran dikurangi satu", async () => {
  const id = (await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "groupCount" })) as bigint;
  const keadaan = await bacaKeadaanGrup(anvil.pub, j, id);
  const sudahMenang = keadaan.anggota.filter((m) => m.won).length;
  assert.equal(sudahMenang, keadaan.grup.round - 1, "jumlah pemenang selalu cocok dengan putaran di blok yang sama");
});

test("layar grup membaca keadaan lewat bacaKeadaanGrup, bukan bacaGrup dan bacaAnggota terpisah", () => {
  const kode = readFileSync(new URL("../src/ui/data.ts", import.meta.url), "utf8");
  assert.match(kode, /bacaKeadaanGrup\(/);
  assert.doesNotMatch(kode, /\bbacaGrup\(|\bbacaAnggota\(/);
  assert.match(kode, /bacaUndian\(pub, j, id, simpan, blok\)/, "riwayat undian tidak lebih baru dari keadaan grup");
});

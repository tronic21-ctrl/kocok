// Pembacaan chain langsung dari browser lewat viem, dengan fallback rpc1, rpc2, rpc4, rpc5.
// Tidak bergantung pada API indexer (indexer hanya ada di laptop).
import { createPublicClient, defineChain, erc20Abi, fallback, http, type Address, type PublicClient } from "viem";
import { kocokAbi } from "../abi.ts";
import type { Jaringan } from "../config.ts";
import type { Penyimpanan } from "../logika/amplop.ts";
import type { Anggota, Grup, Undian } from "../logika/tipe.ts";
import type { Peristiwa } from "../logika/bukubesar.ts";
import type { Potongan } from "../logika/kalimat.ts";
import type { PeristiwaAmplop } from "../logika/tidakmembuka.ts";

export function chainViem(j: Jaringan) {
  return defineChain({
    id: j.chainId,
    name: j.label,
    nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
    rpcUrls: { default: { http: j.rpcUrls } },
    blockExplorers: j.explorer ? { default: { name: "QIE Explorer", url: j.explorer } } : undefined,
  });
}

export function buatClient(j: Jaringan): PublicClient {
  return createPublicClient({
    chain: chainViem(j),
    transport: fallback(j.rpcUrls.map((url) => http(url, { timeout: 10_000, retryCount: 0 })), { rank: false, retryCount: 1 }),
  }) as PublicClient;
}

/** Waktu blok terbaru. Semua hitung mundur memakai ini, bukan jam HP yang bisa salah. */
export async function waktuBlok(client: PublicClient) {
  const b = await client.getBlock({ blockTag: "latest" });
  return { nomor: b.number, waktu: b.timestamp };
}

export async function bacaBatas(client: PublicClient, j: Jaringan) {
  const base = { address: j.kocok, abi: kocokAbi } as const;
  const [minPeriod, minRevealWindow] = await Promise.all([
    client.readContract({ ...base, functionName: "MIN_PERIOD" }),
    client.readContract({ ...base, functionName: "MIN_REVEAL_WINDOW" }),
  ]);
  return { minPeriod, minRevealWindow };
}

export async function bacaMinCoverage(client: PublicClient, j: Jaringan, size: number): Promise<number> {
  return Number(await client.readContract({ address: j.kocok, abi: kocokAbi, functionName: "minCoverageBps", args: [BigInt(size)] }));
}

export async function jumlahGrup(client: PublicClient, j: Jaringan): Promise<bigint> {
  return client.readContract({ address: j.kocok, abi: kocokAbi, functionName: "groupCount" });
}

const kunciBlokBuat = (j: Jaringan, id: bigint) => `kocok:blokbuat:${j.chainId}:${j.kocok.toLowerCase()}:${id}`;

/** Lama fase setor dan buka tidak ada di getGroup, jadi dibaca dari event GroupCreated lalu disimpan (tidak pernah berubah). */
async function bacaLamaFase(client: PublicClient, j: Jaringan, id: bigint, simpan?: Penyimpanan) {
  const kunci = `kocok:fase:${j.chainId}:${j.kocok.toLowerCase()}:${id}`;
  const tersimpan = simpan?.getItem(kunci);
  if (tersimpan) {
    const [p, r] = tersimpan.split(",");
    return { period: BigInt(p!), revealWindow: BigInt(r!) };
  }
  const terbaru = await client.getBlockNumber();
  for (let awal = j.startBlock; awal <= terbaru; awal += j.logChunk) {
    const akhir = awal + j.logChunk - 1n < terbaru ? awal + j.logChunk - 1n : terbaru;
    const logs = await client.getContractEvents({
      address: j.kocok,
      abi: kocokAbi,
      eventName: "GroupCreated",
      args: { groupId: id },
      fromBlock: awal,
      toBlock: akhir,
    });
    const e = logs[0];
    if (e) {
      const hasil = { period: BigInt(e.args.period!), revealWindow: BigInt(e.args.revealWindow!) };
      simpan?.setItem(kunci, `${hasil.period},${hasil.revealWindow}`);
      simpan?.setItem(kunciBlokBuat(j, id), e.blockNumber.toString()); // titik mulai pemindaian undian
      return hasil;
    }
  }
  return { period: undefined, revealWindow: undefined };
}

/** Keadaan grup. `blok` diisi supaya semua bacaan memakai blok yang sama (lihat bacaKeadaanGrup); tanpa blok, setiap
 *  panggilan membaca blok terbaru di node yang menjawab. */
export async function bacaGrup(client: PublicClient, j: Jaringan, id: bigint, simpan?: Penyimpanan, blok?: bigint): Promise<Grup> {
  const base = { address: j.kocok, abi: kocokAbi, blockNumber: blok } as const;
  const g = await client.readContract({ ...base, functionName: "getGroup", args: [id] });
  // grup yang tidak ada (status None) tidak perlu memindai event dari blok deploy
  const ada = g[5] !== 0;
  const [coverageBps, deferredCount, uncoveredDebt, members, fase] = await Promise.all([
    client.readContract({ ...base, functionName: "getCoverageBps", args: [id] }),
    client.readContract({ ...base, functionName: "getDeferredCount", args: [id] }),
    client.readContract({ ...base, functionName: "getUncoveredDebt", args: [id] }),
    client.readContract({ ...base, functionName: "getMembers", args: [id] }),
    ada ? bacaLamaFase(client, j, id, simpan) : Promise.resolve({ period: undefined, revealWindow: undefined }),
  ]);
  const [creator, size, round, unwonActive, feeBps, status, contribution, minCollateral, cdl, rdl, pot] = g;
  return {
    id,
    creator,
    size,
    round,
    unwonActive,
    feeBps,
    status,
    contribution,
    minCollateral,
    contributeDeadline: cdl,
    revealDeadline: rdl,
    pot,
    coverageBps,
    deferredCount,
    uncoveredDebt,
    members: [...members],
    ...fase,
  };
}

export async function bacaAnggota(client: PublicClient, j: Jaringan, id: bigint, alamat: Address, blok?: bigint): Promise<Anggota> {
  const m = await client.readContract({ address: j.kocok, abi: kocokAbi, functionName: "getMember", args: [id, alamat], blockNumber: blok });
  return { address: alamat, ...m };
}

export interface KeadaanGrup {
  /** Blok tempat grup dan semua anggotanya dibaca. */
  blok: bigint;
  grup: Grup;
  anggota: Anggota[];
}

/** Grup dan semua anggotanya dibaca dari satu blok yang sama. Bacaan "latest" yang terpisah bisa dijawab blok berbeda
 *  (node RPC yang tertinggal, atau kocok terjadi di antara dua bacaan), sehingga putaran sudah baru tapi status
 *  pemenang masih lama. Pemenang lalu membaca peringatan setor versi bukan-pemenang (uji testnet grup 4 putaran 1).
 *  Indexer bot tidak kena karena membaca semua dari blok yang sama. */
export async function bacaKeadaanGrup(client: PublicClient, j: Jaringan, id: bigint, simpan?: Penyimpanan): Promise<KeadaanGrup> {
  const blok = await client.getBlockNumber({ cacheTime: 0 });
  const grup = await bacaGrup(client, j, id, simpan, blok);
  const anggota = grup.status === 0 ? [] : await Promise.all(grup.members.map((a) => bacaAnggota(client, j, id, a, blok)));
  return { blok, grup, anggota };
}

export async function bacaToken(client: PublicClient, j: Jaringan, pemilik: Address) {
  const base = { address: j.token, abi: erc20Abi } as const;
  const [saldo, izin] = await Promise.all([
    client.readContract({ ...base, functionName: "balanceOf", args: [pemilik] }),
    client.readContract({ ...base, functionName: "allowance", args: [pemilik, j.kocok] }),
  ]);
  return { saldo, izin };
}

/** Mencari grup yang pernah diikuti alamat ini dari event Joined (difilter alamat), per potongan blok.
 *  Hasil dan blok terakhir disimpan, jadi pemindaian berikutnya hanya membaca blok baru. */
export async function pindaiGrupku(
  client: PublicClient,
  j: Jaringan,
  alamat: Address,
  simpan: Penyimpanan | undefined,
  progres: (persen: number) => void = () => {},
): Promise<bigint[]> {
  const kunci = `kocok:grupku:${j.chainId}:${j.kocok.toLowerCase()}:${alamat.toLowerCase()}`;
  const lama = simpan?.getItem(kunci);
  const data: { blok: string; ids: string[] } = lama ? JSON.parse(lama) : { blok: (j.startBlock - 1n).toString(), ids: [] };
  const ids = new Set(data.ids);
  const terbaru = await client.getBlockNumber();
  const mulai = BigInt(data.blok) + 1n;
  const total = terbaru >= mulai ? terbaru - mulai + 1n : 0n;
  for (let awal = mulai; awal <= terbaru; awal += j.logChunk) {
    const akhir = awal + j.logChunk - 1n < terbaru ? awal + j.logChunk - 1n : terbaru;
    const logs = await client.getContractEvents({
      address: j.kocok,
      abi: kocokAbi,
      eventName: "Joined",
      args: { member: alamat },
      fromBlock: awal,
      toBlock: akhir,
    });
    for (const l of logs) ids.add(l.args.groupId!.toString());
    simpan?.setItem(kunci, JSON.stringify({ blok: akhir.toString(), ids: [...ids] }));
    if (total > 0n) progres(Number(((akhir - mulai + 1n) * 100n) / total));
  }
  progres(100);
  return [...ids].map(BigInt).sort((a, b) => (a < b ? 1 : -1));
}

/** Riwayat undian grup dari event Drawn (difilter nomor grup), urut putaran. Hasil dan blok terakhir disimpan,
 *  jadi pembacaan berikutnya hanya membaca blok baru. Mulai dari blok pembuatan grup kalau sudah diketahui. */
export async function bacaUndian(client: PublicClient, j: Jaringan, id: bigint, simpan?: Penyimpanan, sampaiBlok?: bigint): Promise<Undian[]> {
  const kunci = `kocok:undian:${j.chainId}:${j.kocok.toLowerCase()}:${id}`;
  type Tersimpan = { blok: string; daftar: { putaran: number; pemenang: Address; bisaDitarik: string; ditahan: string; upah: string; cadangan: boolean }[] };
  let data: Tersimpan | undefined;
  try {
    data = JSON.parse(simpan?.getItem(kunci) ?? "null") as Tersimpan | undefined;
  } catch {
    data = undefined;
  }
  const blokBuat = simpan?.getItem(kunciBlokBuat(j, id));
  const mulai = data ? BigInt(data.blok) + 1n : blokBuat ? BigInt(blokBuat) : j.startBlock;
  const daftar = new Map((data?.daftar ?? []).map((u) => [u.putaran, u]));
  // tanpa cache viem: nomor blok yang tersimpan beberapa detik bisa melewatkan undian yang baru terjadi.
  // sampaiBlok = blok tempat keadaan grup dibaca, supaya riwayat undian tidak lebih baru dari keadaan grup.
  const terbaru = sampaiBlok ?? (await client.getBlockNumber({ cacheTime: 0 }));
  for (let awal = mulai; awal <= terbaru; awal += j.logChunk) {
    const akhir = awal + j.logChunk - 1n < terbaru ? awal + j.logChunk - 1n : terbaru;
    const logs = await client.getContractEvents({
      address: j.kocok,
      abi: kocokAbi,
      eventName: "Drawn",
      args: { groupId: id },
      fromBlock: awal,
      toBlock: akhir,
    });
    for (const l of logs) {
      const a = l.args;
      daftar.set(a.round!, {
        putaran: a.round!,
        pemenang: a.winner!,
        bisaDitarik: a.toClaim!.toString(),
        ditahan: a.withheld!.toString(),
        upah: a.fee!.toString(),
        cadangan: a.fallbackSeed!,
      });
    }
    simpan?.setItem(kunci, JSON.stringify({ blok: akhir.toString(), daftar: [...daftar.values()] }));
  }
  return [...daftar.values()]
    .sort((x, y) => x.putaran - y.putaran)
    .map((u) => ({ ...u, bisaDitarik: BigInt(u.bisaDitarik), ditahan: BigInt(u.ditahan), upah: BigInt(u.upah) }));
}

/** Setoran milik `akun` yang diambil otomatis saat kocok (event DueCovered, difilter grup dan anggota), urut
 *  putaran. Disimpan per akun dan hanya membaca blok baru, sama seperti riwayat undian. */
export async function bacaPotongan(client: PublicClient, j: Jaringan, id: bigint, akun: Address, simpan?: Penyimpanan): Promise<Potongan[]> {
  const kunci = `kocok:potongan:${j.chainId}:${j.kocok.toLowerCase()}:${id}:${akun.toLowerCase()}`;
  type Tersimpan = { blok: string; daftar: { putaran: number; dariDitahan: string; dariJaminan: string }[] };
  let data: Tersimpan | undefined;
  try {
    data = JSON.parse(simpan?.getItem(kunci) ?? "null") as Tersimpan | undefined;
  } catch {
    data = undefined;
  }
  const blokBuat = simpan?.getItem(kunciBlokBuat(j, id));
  const mulai = data ? BigInt(data.blok) + 1n : blokBuat ? BigInt(blokBuat) : j.startBlock;
  const daftar = new Map((data?.daftar ?? []).map((p) => [p.putaran, p]));
  const terbaru = await client.getBlockNumber({ cacheTime: 0 });
  for (let awal = mulai; awal <= terbaru; awal += j.logChunk) {
    const akhir = awal + j.logChunk - 1n < terbaru ? awal + j.logChunk - 1n : terbaru;
    const logs = await client.getContractEvents({
      address: j.kocok,
      abi: kocokAbi,
      eventName: "DueCovered",
      args: { groupId: id, member: akun },
      fromBlock: awal,
      toBlock: akhir,
    });
    for (const l of logs) {
      const a = l.args;
      daftar.set(a.round!, { putaran: a.round!, dariDitahan: a.fromWithheld!.toString(), dariJaminan: a.fromCollateral!.toString() });
    }
    simpan?.setItem(kunci, JSON.stringify({ blok: akhir.toString(), daftar: [...daftar.values()] }));
  }
  return [...daftar.values()]
    .sort((x, y) => x.putaran - y.putaran)
    .map((p) => ({ putaran: p.putaran, dariDitahan: BigInt(p.dariDitahan), dariJaminan: BigInt(p.dariJaminan) }));
}

/** Semua event satu grup, urut seperti terjadi di chain, untuk buku besar pelunasan (D1, D3). Dipakai hanya saat
 *  grup sudah selesai. Mulai dari blok pembuatan grup kalau sudah diketahui. */
export async function bacaPeristiwa(client: PublicClient, j: Jaringan, id: bigint, simpan?: Penyimpanan): Promise<Peristiwa[]> {
  const blokBuat = simpan?.getItem(kunciBlokBuat(j, id));
  const mulai = blokBuat ? BigInt(blokBuat) : j.startBlock;
  const terbaru = await client.getBlockNumber({ cacheTime: 0 });
  const hasil: { blok: bigint; indeks: number; p: Peristiwa }[] = [];
  for (let awal = mulai; awal <= terbaru; awal += j.logChunk) {
    const akhir = awal + j.logChunk - 1n < terbaru ? awal + j.logChunk - 1n : terbaru;
    const logs = await client.getContractEvents({ address: j.kocok, abi: kocokAbi, fromBlock: awal, toBlock: akhir });
    for (const l of logs) {
      const args = (l.args ?? {}) as Record<string, unknown>;
      if (args.groupId !== id) continue;
      hasil.push({ blok: l.blockNumber, indeks: l.logIndex, p: { nama: l.eventName, args } });
    }
  }
  return hasil.sort((a, b) => (a.blok === b.blok ? a.indeks - b.indeks : a.blok < b.blok ? -1 : 1)).map((x) => x.p);
}

/** Event Contributed dan Revealed satu putaran (difilter grup dan putaran), untuk menyebut siapa yang menyerahkan
 *  amplop tapi tidak membukanya (SPEC.md, risiko anggota terakhir). Mulai dari blok pembuatan grup kalau diketahui. */
export async function bacaAmplopPutaran(
  client: PublicClient,
  j: Jaringan,
  id: bigint,
  putaran: number,
  simpan?: Penyimpanan,
): Promise<PeristiwaAmplop[]> {
  const blokBuat = simpan?.getItem(kunciBlokBuat(j, id));
  const mulai = blokBuat ? BigInt(blokBuat) : j.startBlock;
  const terbaru = await client.getBlockNumber({ cacheTime: 0 });
  const hasil: PeristiwaAmplop[] = [];
  for (let awal = mulai; awal <= terbaru; awal += j.logChunk) {
    const akhir = awal + j.logChunk - 1n < terbaru ? awal + j.logChunk - 1n : terbaru;
    for (const eventName of ["Contributed", "Revealed"] as const) {
      const logs = await client.getContractEvents({
        address: j.kocok,
        abi: kocokAbi,
        eventName,
        args: { groupId: id, round: putaran },
        fromBlock: awal,
        toBlock: akhir,
      });
      for (const l of logs) hasil.push({ nama: eventName, args: { round: putaran, member: l.args.member } });
    }
  }
  return hasil;
}

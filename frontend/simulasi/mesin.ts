// Mesin simulasi bersama untuk tabel prediksi uji testnet (docs/prediksi-grup-2.md). Bukan kode aplikasi.
// Memakai fungsi yang sama dengan aplikasi (chain/aksi.ts, statusAnggota, daftarAksi, kalimat) dan bot
// (dueReminders, potonganNotices, memberSummary), jadi teks di tabel persis teks yang akan tampil.
// Akun anvil diambil lewat eth_accounts dan dipakai dalam mode unlocked (helper anvil), tanpa private key.
import { readFileSync, writeFileSync } from "node:fs";
import { createWalletClient, erc20Abi, http, type Address } from "viem";
import { kocokAbi } from "../src/abi.ts";
import { ambilTokenUji, bukaAmplop, buatGrup, gabung, kocok, setor, tarikHadiah, tarikSisa, type Konteks } from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, bacaUndian, buatClient, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import type { Penyimpanan } from "../src/logika/amplop.ts";
import { daftarAksi, faseGrup, langkahSesudahMenang, rincianPengumuman, sudahDitarik, teksBisaDitarik, uangkuBisaDitarik, wouldBeFined } from "../src/logika/aturan.ts";
import { bisaDitarik } from "../src/logika/uang.ts";
import { bukuCocok, kalimatDenda, putarBukuBesar, rincianPenarikan } from "../src/logika/bukubesar.ts";
import { bacaPeristiwa } from "../src/chain/baca.ts";
import type { BukuGrup } from "../../agent/src/pelunasan.ts";
import { angka, aturSimbolToken, aturZonaWaktu, DESIMAL, qusdc, qusdcLengkap } from "../src/logika/format.ts";
import { aturBahasa } from "../src/bahasa/index.ts";
import { kalimatPotongan } from "../src/logika/kalimat.ts";
import { peringatanBelumAdaYangBuka, peringatanBelumSetor, statusDaftarSemua, type PeringatanBelumSetor } from "../src/logika/tampilan.ts";
import type { Anggota, Grup, Undian } from "../src/logika/tipe.ts";
import { aturSimbolToken as aturSimbolAgent } from "../../agent/src/format.ts";
import type { EventRow, GroupRow, MemberRow } from "../../agent/src/indexer/queries.ts";
import { pesanGrup } from "../../agent/src/pengingat/jadwal.ts";
import { memberSummary } from "../../agent/src/ringkasan.ts";
import { PERIOD, REVEAL, startAnvil, warp, type Anvil } from "../../agent/test/helpers/anvil.ts";

/** Panel Uangku seperti tampil di aplikasi: baris rincian, baris jumlah, lalu catatan, dipisah " | ". */
function teksUangku(g: Grup, m: Anggota, rincian?: [string, bigint][], ditarik?: bigint): string {
  const u = uangkuBisaDitarik(g, m, rincian, ditarik);
  return [...(u.rincian ?? []).map(([label, nilai]) => `${label} ${nilai}`), u.jumlah, ...u.catatan].join(" | ");
}

export const C = 100_000_000n; // setoran 100
export const G = 100_000_000n; // jaminan 100, yang paling kecil diizinkan kontrak (minCollateral >= setoran)
export const MODAL = 1_000_000_000n; // 1.000 MockQUSDC, sama dengan tombol Ambil 1.000 MockQUSDC
export const APP = "https://kocokarisan.vercel.app";
export { PERIOD, REVEAL };

export type Nama = "Uji Ketua" | "Uji 2" | "Uji 3";
export const NAMA: Nama[] = ["Uji Ketua", "Uji 2", "Uji 3"];

aturSimbolToken("MockQUSDC");
// jam aplikasi di tabel prediksi dalam WIT (Kei dan Tual), tidak bergantung pada zona mesin
aturZonaWaktu("Asia/Jayapura");
aturSimbolAgent("MockQUSDC");

class Simpan implements Penyimpanan {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

export const md = (baris: string[][]) => {
  const [kepala, ...isi] = baris;
  return [`| ${kepala!.join(" | ")} |`, `|${kepala!.map(() => "---").join("|")}|`, ...isi.map((r) => `| ${r.join(" | ")} |`)].join("\n");
};

function keGroupRow(g: Grup): GroupRow {
  return {
    id: Number(g.id), creator: g.creator, size: g.size, round: g.round, unwonActive: g.unwonActive, feeBps: g.feeBps,
    coverageBps: g.coverageBps, status: g.status, contribution: g.contribution.toString(), minCollateral: g.minCollateral.toString(),
    period: Number(g.period ?? 0), revealWindow: Number(g.revealWindow ?? 0), contributeDeadline: Number(g.contributeDeadline),
    revealDeadline: Number(g.revealDeadline), pot: g.pot.toString(), deferredCount: g.deferredCount,
    uncoveredDebt: g.uncoveredDebt.toString(), updatedBlock: 0,
  };
}

function keMemberRow(g: Grup, m: Anggota, posisi: number): MemberRow {
  return {
    groupId: Number(g.id), address: m.address, position: posisi, won: m.won, expelled: m.expelled, wonRound: m.wonRound,
    lastPaidRound: m.lastPaidRound, commitRound: m.commitRound, revealedRound: m.revealedRound, deferredRound: m.deferredRound,
    missCount: m.missCount, collateral: m.collateral.toString(), withheld: m.withheld.toString(), claimable: m.claimable.toString(),
    debt: m.debt.toString(), credit: m.credit.toString(), updatedBlock: 0,
  };
}

/** Satu kasus simulasi di anvil baru: grup 3 anggota (Uji Ketua membuat), setoran 100, jaminan 100, coverage 100%,
 *  upah kocok 1%. Semua langkah memakai fungsi aplikasi, dan setiap akhir putaran dicatat ke `bagian`. */
export async function bukaKasus(judul: string) {
  const anvil: Anvil = await startAnvil();
  const j: Jaringan = anvilDari({ VITE_KOCOK_ANVIL: anvil.kocok, VITE_TOKEN_ANVIL: anvil.token, VITE_RPC_ANVIL: anvil.url })!;
  const akun: Record<Nama, Address> = { "Uji Ketua": anvil.accounts[1]!, "Uji 2": anvil.accounts[2]!, "Uji 3": anvil.accounts[3]! };
  const keeper = anvil.accounts[9]!;
  const namaDari = (a: Address): Nama | "keeper" => NAMA.find((n) => akun[n].toLowerCase() === a.toLowerCase()) ?? "keeper";
  const simpanan = new Map<Address, Simpan>();
  const ctx = (a: Address): Konteks => {
    if (!simpanan.has(a)) simpanan.set(a, new Simpan());
    const wallet = createWalletClient({ account: a, chain: chainViem(j), transport: http(anvil.url) });
    return { pub: buatClient(j), wallet, akun: a, j, simpan: simpanan.get(a)! };
  };
  const sekarang = async () => (await anvil.pub.getBlock()).timestamp;
  const saldo = (a: Address) => anvil.pub.readContract({ address: anvil.token, abi: erc20Abi, functionName: "balanceOf", args: [a] });

  const bagian: string[] = [`### ${judul}`];
  const terkirim = new Set<string>(); // pengingat Telegram yang sudah "terkirim", seperti tabel reminders_sent
  let telegramPutaran: string[] = [];
  let telegramMentah: { nama: string; teks: string }[] = []; // untuk pemeriksaan angka bisa ditarik
  let peringatanBuka = new Map<Nama, PeringatanBelumSetor>(); // kalimat untuk yang tidak setor, dicatat di awal fase buka
  let peringatanBelumBuka: string[] = []; // ajakan membuka amplop di sepertiga terakhir, kalau belum ada yang membuka
  const ditarikNyata = new Map<Nama, bigint>(); // token yang betul-betul masuk dompet lewat claim dan withdraw
  /** Jumlah "sudah kamu tarik" di teks aplikasi harus sama dengan token yang betul-betul ditarik. */
  const periksaSudahDitarik = (g: Grup, anggota: Anggota[], undian: Undian[], buku: BukuGrup | undefined) =>
    anggota.map((m, i) => {
      const nama = NAMA[i]!;
      const d = sudahDitarik(g, m, undian, buku?.buku) ?? 0n;
      if (d !== (ditarikNyata.get(nama) ?? 0n)) {
        throw new Error(`${bagian[0]}: ${nama} teks sudah ditarik ${d}, token yang ditarik ${ditarikNyata.get(nama) ?? 0n}`);
      }
      return d;
    });

  for (const n of NAMA) await ambilTokenUji(ctx(akun[n]), MODAL);
  const id = await buatGrup(ctx(akun["Uji Ketua"]), {
    size: 3, contribution: C, minCollateral: G, period: BigInt(PERIOD), revealWindow: BigInt(REVEAL), feeBps: 100, coverageBps: 10_000,
  });

  const baca = async () => {
    const g = await bacaGrup(anvil.pub, j, id);
    const anggota = await Promise.all(NAMA.map((n) => bacaAnggota(anvil.pub, j, id, akun[n])));
    return { g, anggota };
  };

  /** Event DueCovered grup ini dalam bentuk baris indexer agent, untuk pemberitahuan potongan. */
  const eventPotongan = async (): Promise<EventRow[]> => {
    const logs = await anvil.pub.getContractEvents({ address: anvil.kocok, abi: kocokAbi, eventName: "DueCovered", args: { groupId: id }, fromBlock: 0n });
    return logs.map((l) => ({
      tx: l.transactionHash, logIndex: l.logIndex, block: Number(l.blockNumber), name: "DueCovered", groupId: Number(id),
      args: { groupId: id.toString(), round: l.args.round!, member: l.args.member!, fromWithheld: l.args.fromWithheld!.toString(), fromCollateral: l.args.fromCollateral!.toString() },
    }));
  };

  /** Event grup ini dalam bentuk baris indexer agent (urutan terbaru dulu, sama dengan listEvents), untuk pesan bot:
   *  potongan (DueCovered) dan hasil kocok "tidak membuka amplop" (Drawn, Contributed, Revealed). */
  const eventBot = async (): Promise<EventRow[]> => {
    const logs = await anvil.pub.getContractEvents({ address: anvil.kocok, abi: kocokAbi, fromBlock: 0n });
    return logs
      .filter((l) => (l.args as { groupId?: bigint }).groupId === id)
      .map((l) => ({
        tx: l.transactionHash, logIndex: l.logIndex, block: Number(l.blockNumber), name: l.eventName, groupId: Number(id),
        args: JSON.parse(JSON.stringify(l.args, (_k, v) => (typeof v === "bigint" ? v.toString() : v))) as Record<string, unknown>,
      }))
      .reverse();
  };

  /** Buku besar dari event chain, hanya saat grup selesai. Simulasi gagal kalau tidak cocok dengan chain atau event. */
  const bukuSekarang = async (): Promise<BukuGrup | undefined> => {
    const { g, anggota } = await baca();
    if (g.status !== 3) return undefined;
    const buku = putarBukuBesar(await bacaPeristiwa(anvil.pub, j, id), g.contribution);
    if (!buku.pelunasan?.cocokEvent) throw new Error(`${bagian[0]}: buku besar tidak cocok dengan event DebtsSettled`);
    if (!bukuCocok(buku, anggota)) throw new Error(`${bagian[0]}: buku besar tidak cocok dengan keadaan anggota on-chain`);
    return { buku, cocok: true, rincian: (a) => rincianPenarikan(buku, a) ?? null };
  };

  const k = {
    anvil, j, akun, keeper, id, bagian, ctx, baca, sekarang, namaDari,

    gabung: async (n: Nama) => gabung(ctx(akun[n]), await bacaGrup(anvil.pub, j, id)),
    setor: async (daftar: Nama[]) => {
      const g = await bacaGrup(anvil.pub, j, id);
      for (const n of daftar) await setor(ctx(akun[n]), g);
    },
    /** Buka amplop untuk yang disebut, hanya kalau memang harus membuka (sama dengan aplikasi). */
    buka: async (daftar: Nama[]) => {
      const g = await bacaGrup(anvil.pub, j, id);
      for (const n of daftar) if (wouldBeFined(await bacaAnggota(anvil.pub, j, id, akun[n]), g.round)) await bukaAmplop(ctx(akun[n]), g);
    },
    keFaseBuka: async () => {
      await warp(anvil, PERIOD + 1);
      await k.rekamTelegram("awal buka amplop");
      // yang tidak setor diberi tahu sebelum kocok; sisanya diperiksa terhadap chain sesudah kocok (catatAkhir)
      const { g, anggota } = await baca();
      const fase = faseGrup(g, await sekarang());
      peringatanBuka = new Map();
      for (const [i, m] of anggota.entries()) {
        const p = peringatanBelumSetor(g, anggota, m.address, fase);
        if (p) peringatanBuka.set(NAMA[i]!, p);
      }
    },
    keFaseKocok: async () => warp(anvil, REVEAL + 1),
    /** Dari awal fase buka ke sepertiga terakhir waktu buka amplop: catat pengingat kedua Telegram dan peringatan
     *  aplikasi "belum ada yang membuka" untuk setiap anggota (temuan 17 uji testnet grup 3). */
    keSepertigaAkhirBuka: async () => {
      await warp(anvil, REVEAL - Math.floor(REVEAL / 3));
      await k.rekamTelegram("sepertiga terakhir buka amplop");
      const { g, anggota } = await baca();
      const t = await sekarang();
      peringatanBelumBuka = anggota.flatMap((m, i) => {
        const p = peringatanBelumAdaYangBuka(g, anggota, faseGrup(g, t), t, m);
        return p ? [`- ${NAMA[i]}: "! ${p}"`] : [];
      });
    },
    kocok: async () => kocok(ctx(keeper), await bacaGrup(anvil.pub, j, id)),
    /** Pemenang menarik hadiahnya di tengah arisan (tombol Tarik hadiah), seperti di uji C1 testnet. */
    tarikHadiah: async (n: Nama) => {
      const sebelum = await saldo(akun[n]);
      await tarikHadiah(ctx(akun[n]), await bacaGrup(anvil.pub, j, id));
      ditarikNyata.set(n, (ditarikNyata.get(n) ?? 0n) + (await saldo(akun[n])) - sebelum);
    },

    /** Teks status di daftar anggota untuk setiap anggota, pada waktu chain sekarang. */
    statusSemua: async () => {
      const { g, anggota } = await baca();
      const t = await sekarang();
      const fase = faseGrup(g, t);
      const status = statusDaftarSemua(g, anggota, fase, t);
      return new Map(anggota.map((_, i) => [NAMA[i]!, status[i]!.teks]));
    },

    /** Pengingat dan pemberitahuan Telegram yang jatuh tempo sekarang dan belum pernah terkirim, dengan urutan kirim
     *  yang sama dengan sendDueReminders (pesanGrup): potongan, ucapan selamat, antre, denda, lalu setor dan buka. */
    rekamTelegram: async (saat: string) => {
      const { g, anggota } = await baca();
      const t = await sekarang();
      const baris = anggota.map((m, i) => keMemberRow(g, m, i));
      const grup = keGroupRow(g);
      const buku = await bukuSekarang();
      const kunciDari = (r: { groupId: number; round: number; address: string; kind: string; slot: number }) =>
        `${r.groupId}:${r.round}:${r.address}:${r.kind}:${r.slot}`;
      for (const r of pesanGrup(grup, baris, await eventBot(), Number(t), APP, buku, undefined, (x) => terkirim.has(kunciDari(x)))) {
        const kunci = kunciDari(r);
        if (terkirim.has(kunci)) continue;
        terkirim.add(kunci);
        for (const x of r.tandaiJuga ?? []) terkirim.add(kunciDari({ ...r, ...x }));
        telegramPutaran.push(`- ${saat}, untuk ${namaDari(r.address as Address)} (${r.kind}): "${r.text.replace(/\n/g, " / ")}"`);
        telegramMentah.push({ nama: namaDari(r.address as Address), teks: r.text });
      }
    },

    /** Simpan keadaan catatan saat snapshot dibuat, supaya bisa dipulihkan bersama chain. */
    simpanCatatan: () => {
      const salinan = { bagian: bagian.length, terkirim: new Set(terkirim), telegram: [...telegramPutaran], mentah: [...telegramMentah] };
      return () => {
        bagian.length = salinan.bagian;
        terkirim.clear();
        for (const x of salinan.terkirim) terkirim.add(x);
        telegramPutaran = [...salinan.telegram];
        telegramMentah = [...salinan.mentah];
      };
    },
    snapshot: async () => (await anvil.pub.request({ method: "evm_snapshot" as never })) as string,
    kembali: async (snap: string) => void (await anvil.pub.request({ method: "evm_revert" as never, params: [snap] as never })),
    lupakanRahasia: () => {
      for (const s of simpanan.values()) s.data.clear();
    },

    /**
     * Pemeriksaan D2: untuk setiap anggota, tarik betul-betul di snapshot anvil (claim atau withdraw sesuai
     * bisaDitarik), ukur token yang masuk, lalu kembalikan. Setiap angka "bisa ditarik" di teks aplikasi dan
     * Telegram harus sama dengan jumlah itu. Kalau ada yang beda, simulasi gagal.
     */
    periksaBisaDitarik: async (teksPerAnggota: Map<Nama, string[]>, teksInggris = new Map<Nama, string[]>()): Promise<{ semua: number; inggris: number }> => {
      const { g, anggota } = await baca();
      let diperiksa = 0;
      let inggris = 0;
      for (const [i, m] of anggota.entries()) {
        const nama = NAMA[i]!;
        const b = bisaDitarik(g.status, m);
        const snap = await k.snapshot();
        const sebelum = await saldo(akun[nama]);
        let masuk = 0n;
        if (b.cara === "tarik-hadiah") await tarikHadiah(ctx(akun[nama]), g);
        else if (b.cara === "tarik-sisa") await tarikSisa(ctx(akun[nama]), g);
        else {
          // tidak ada yang bisa ditarik: claim dan withdraw sama-sama harus gagal
          for (const functionName of ["claim", "withdraw"] as const) {
            const gagal = await anvil.pub
              .simulateContract({ account: akun[nama], address: anvil.kocok, abi: kocokAbi, functionName, args: [id] })
              .then(() => false, () => true);
            if (!gagal) throw new Error(`${k.bagian[0]}: ${nama} ${functionName} berhasil padahal bisaDitarik 0`);
          }
        }
        masuk = (await saldo(akun[nama])) - sebelum;
        await k.kembali(snap);
        if (masuk !== b.jumlah) throw new Error(`${k.bagian[0]}: ${nama} bisaDitarik ${b.jumlah} tapi token masuk ${masuk}`);
        const harus = qusdc(masuk).replace(" MockQUSDC", "");
        for (const teks of teksPerAnggota.get(nama) ?? []) {
          // "Tarik 207 MockQUSDC" = label tombol pendek (Aksi.tombol); "Tarik hadiah" dan "Tarik semua sisa uang" tidak cocok pola itu
          for (const pola of [/Bisa ditarik sekarang:? ([\d.,]+) MockQUSDC/g, /Bisa ditarik: ([\d.,]+) MockQUSDC/g, /Tarik hadiah ([\d.,]+) MockQUSDC/g, /Tarik semua sisa uang ([\d.,]+) MockQUSDC/g, /^Tarik ([\d.,]+) MockQUSDC/g]) {
            for (const cocok of teks.matchAll(pola)) {
              diperiksa++;
              if (cocok[1] !== harus) throw new Error(`${k.bagian[0]}: ${nama} teks menyebut ${cocok[1]}, token masuk ${harus}: "${teks}"`);
            }
          }
        }
        // layar bahasa Inggris: angka format Inggris ("1,015.5"), dicocokkan dengan token yang sama
        const harusEn = angka(masuk, DESIMAL, 2, "en");
        for (const teks of teksInggris.get(nama) ?? []) {
          // "Withdraw 207 MockQUSDC" = label tombol pendek; "Withdraw payout" dan "Withdraw all remaining money" pola sendiri
          for (const pola of [/Available to withdraw now:? ([\d.,]+) MockQUSDC/g, /Withdraw payout ([\d.,]+) MockQUSDC/g, /Withdraw all remaining money ([\d.,]+) MockQUSDC/g, /^Withdraw ([\d.,]+) MockQUSDC/g]) {
            for (const cocok of teks.matchAll(pola)) {
              diperiksa++;
              inggris++;
              if (cocok[1] !== harusEn) throw new Error(`${k.bagian[0]}: ${nama} teks Inggris menyebut ${cocok[1]}, token masuk ${harusEn}: "${teks}"`);
            }
          }
        }
      }
      return { semua: diperiksa, inggris };
    },

    /** Tabel akhir putaran plus teks aplikasi dan Telegram yang muncul sesudah kocok. Mengembalikan pemenangnya. */
    catatAkhir: async (putaran: number, sebelum: Map<Nama, string>): Promise<Nama> => {
      const { g, anggota } = await baca();
      const t = await sekarang();
      const fase = faseGrup(g, t);
      const statusSesudah = statusDaftarSemua(g, anggota, fase, t);
      const semuaUndian = await bacaUndian(anvil.pub, j, id);
      const u = semuaUndian.find((x) => x.putaran === putaran)!;
      const pemenang = namaDari(u.pemenang) as Nama;
      const pot = u.bisaDitarik + u.ditahan + u.upah;
      const baris = [["Anggota", "Jaminan", "Uang ditahan", "Hadiah tercatat", "Bisa ditarik sekarang", "Utang / piutang", "Terlewat", "Antre", "Status sebelum kocok", "Status sesudah kocok", "Tombol utama sesudah kocok"]];
      anggota.forEach((m, i) => {
        const nama = NAMA[i]!;
        const aksi = daftarAksi(g, m, t);
        const utama = aksi.find((a) => a.utama) ?? aksi[0];
        baris.push([
          nama,
          qusdc(m.collateral),
          qusdc(m.withheld),
          qusdc(m.claimable),
          qusdc(bisaDitarik(g.status, m).jumlah),
          m.debt > 0n || m.credit > 0n ? `${qusdc(m.debt)} / ${qusdc(m.credit)}` : "-",
          `${m.missCount} kali`,
          m.deferredRound ? `antre sejak putaran ${m.deferredRound}` : "tidak",
          sebelum.get(nama) ?? "-",
          statusSesudah[i]!.teks,
          utama ? `${utama.label}. _${utama.akibat}_` : "-",
        ]);
      });
      // pemberitahuan potongan di aplikasi (layar grup anggota itu), dari kocok ini
      const potonganApp = (await eventPotongan())
        .filter((e) => Number(e.args.round) === putaran)
        .map((e) => {
          const i = anggota.findIndex((m) => m.address.toLowerCase() === String(e.args.member).toLowerCase());
          const m = anggota[i]!;
          const teks = kalimatPotongan(
            {
              putaran,
              dariDitahan: BigInt(String(e.args.fromWithheld)),
              dariJaminan: BigInt(String(e.args.fromCollateral)),
              menangPutaranIni: m.won && m.wonRound === putaran,
              pernahMenang: m.won && m.wonRound < putaran,
              sudahAntre: m.deferredRound !== 0 && m.deferredRound < putaran,
            },
            g.contribution,
            { jaminan: m.collateral, ditahan: m.withheld },
            qusdc,
          );
          return `- ${NAMA[i]}: "! ${teks.charAt(0).toUpperCase()}${teks.slice(1)}"`;
        });
      const pemenangM = anggota[NAMA.indexOf(pemenang)]!;
      const langkah = langkahSesudahMenang(g, pemenangM);
      // sisa yang disebut kalimat belum setor harus sama dengan chain sesudah kocok (uang ditahan pemenang bertambah
      // dari hadiahnya sendiri, jadi untuk pemenang hanya jaminan yang dibandingkan)
      for (const [nama, p] of peringatanBuka) {
        const m = anggota[NAMA.indexOf(nama)]!;
        const ditahanCocok = nama === pemenang || m.withheld === p.sisa.ditahan;
        if (m.collateral !== p.sisa.jaminan || !ditahanCocok) {
          throw new Error(`${bagian[0]}: ${nama} kalimat belum setor menyebut sisa ${p.sisa.jaminan}/${p.sisa.ditahan}, chain ${m.collateral}/${m.withheld}: "${p.teks}"`);
        }
      }
      const belumSetorApp = [...peringatanBuka].map(([nama, p]) => `- ${nama}: "! ${p.teks}"`);
      peringatanBuka = new Map();
      const belumBukaApp = peringatanBelumBuka;
      peringatanBelumBuka = [];
      await k.rekamTelegram("sesudah kocok");
      const buku = await bukuSekarang();
      const rincian = (a: Address) => buku?.rincian(a) ?? undefined;
      const ditarik = periksaSudahDitarik(g, anggota, semuaUndian, buku);
      // semua teks yang menyebut angka bisa ditarik, per anggota: tombol, Uangku, pengumuman, /status, Telegram
      const teksPerAnggota = new Map<Nama, string[]>(
        anggota.map((m, i) => [
          NAMA[i]!,
          [
            ...daftarAksi(g, m, t).flatMap((a) => [a.label, ...(a.tombol ? [a.tombol] : [])]),
            teksBisaDitarik(g, m, rincian(m.address), ditarik[i]),
            teksUangku(g, m, rincian(m.address), ditarik[i]),
            ...(NAMA[i] === pemenang ? [rincianPengumuman(u, g, m, rincian(m.address), ditarik[i]).bisaDitarikSekarang ?? ""] : []),
            memberSummary(keGroupRow(g), keMemberRow(g, m, i), buku?.rincian(m.address)),
            ...telegramMentah.filter((x) => x.nama === NAMA[i]).map((x) => x.teks),
          ],
        ]),
      );
      // teks layar yang sama dalam bahasa Inggris (bot Telegram dan /status tetap Indonesia, jadi tidak ikut)
      const teksInggris = new Map<Nama, string[]>();
      aturBahasa("en");
      try {
        anggota.forEach((m, i) =>
          teksInggris.set(NAMA[i]!, [
            ...daftarAksi(g, m, t).flatMap((a) => [a.label, ...(a.tombol ? [a.tombol] : [])]),
            teksBisaDitarik(g, m, rincian(m.address), ditarik[i]),
            teksUangku(g, m, rincian(m.address), ditarik[i]),
            ...(NAMA[i] === pemenang ? [rincianPengumuman(u, g, m, rincian(m.address), ditarik[i]).bisaDitarikSekarang ?? ""] : []),
          ]),
        );
      } finally {
        aturBahasa("id");
      }
      const diperiksa = await k.periksaBisaDitarik(teksPerAnggota, teksInggris);
      bagian.push(
        `#### Akhir putaran ${putaran}`,
        `Pemenang: **${pemenang}**${u.cadangan ? " (undian cara cadangan)" : ""}. Uang terkumpul ${qusdcLengkap(pot)} - upah kocok ${qusdcLengkap(u.upah)} - uang ditahan ${qusdcLengkap(u.ditahan)} = hadiah putaran ini ${qusdcLengkap(u.bisaDitarik)}.`,
        `Pengumuman di aplikasi: untuk ${pemenang} "Selamat, kamu dapat giliran putaran ${putaran}!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), ${g.status === 3 ? " (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku)" : `, lalu "${rincianPengumuman(u, g, pemenangM, rincian(pemenangM.address), ditarik[NAMA.indexOf(pemenang)]).bisaDitarikSekarang}"`}${langkah ? `, lalu "${langkah}"` : ""}. Untuk anggota lain judul "Pemenang putaran ${putaran}" dengan "${pemenang}" di baris bawahnya.`,
        md(baris),
        `Panel Uangku di aplikasi:\n\n${anggota
          .map((m, i) => {
            const denda = buku ? kalimatDenda(buku.buku, m.address, g.contribution, qusdc, (a) => namaDari(a as Address)) : undefined;
            return `- ${NAMA[i]}: "${teksUangku(g, m, rincian(m.address), ditarik[i])}"${denda ? ` lalu "${denda}"` : ""}`;
          })
          .join("\n")}`,
        `Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):\n\n${belumSetorApp.length ? belumSetorApp.join("\n") : "- tidak ada"}`,
        ...(belumBukaApp.length
          ? [`Peringatan di aplikasi di sepertiga terakhir waktu buka amplop (belum ada yang membuka):\n\n${belumBukaApp.join("\n")}`]
          : []),
        `Pemberitahuan potongan di aplikasi (paling atas layar grup):\n\n${potonganApp.length ? potonganApp.join("\n") : "- tidak ada"}`,
        `Pesan Telegram selama putaran ${putaran} sampai sesudah kocok:\n\n${telegramPutaran.length ? telegramPutaran.join("\n") : "- tidak ada"}`,
        `Pemeriksaan bisa ditarik: ${diperiksa.semua} angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk ${diperiksa.inggris} angka di layar aplikasi bahasa Inggris.`,
        `/status sesudah kocok:\n\n${anggota
          .map((m, i) => `- ${NAMA[i]}: ${memberSummary(keGroupRow(g), keMemberRow(g, m, i), buku?.rincian(m.address)).split("\n").slice(1).map((x) => x.replace(/^- /, "")).join("; ")}`)
          .join("\n")}`,
      );
      telegramPutaran = [];
      telegramMentah = [];
      return pemenang;
    },

    /** Pelunasan saat grup selesai (event DebtsSettled): utang terkumpul, tidak tertutup, denda antrean. */
    catatPelunasan: async () => {
      const [e] = await anvil.pub.getContractEvents({ address: anvil.kocok, abi: kocokAbi, eventName: "DebtsSettled", args: { groupId: id }, fromBlock: 0n });
      if (!e) return;
      bagian.push(
        `Pelunasan saat arisan selesai: utang terkumpul ${qusdc(e.args.paid!)}, utang tidak tertutup ${qusdc(e.args.uncovered!)}, denda antrean ${qusdc(e.args.fines!)}.`,
      );
    },

    /** Jumlah di tombol Tarik semua sisa uang untuk setiap anggota, sebelum menarik. */
    tarikAkhir: async () => {
      const { anggota } = await baca();
      return anggota.map((m) => qusdc(m.collateral + m.withheld + m.claimable));
    },

    /** Semua menarik sisa uang, lalu tabel saldo akhir. Gagal kalau saldo kontrak tidak 0. */
    tarikSemuaDanCatatSaldo: async () => {
      const g = await bacaGrup(anvil.pub, j, id);
      for (const n of NAMA) {
        const m = await bacaAnggota(anvil.pub, j, id, akun[n]);
        const sebelum = await saldo(akun[n]);
        if (m.collateral + m.withheld + m.claimable > 0n) await tarikSisa(ctx(akun[n]), g);
        ditarikNyata.set(n, (ditarikNyata.get(n) ?? 0n) + (await saldo(akun[n])) - sebelum);
      }
      // sesudah semua menarik: Uangku menyebut berapa yang sudah ditarik, dicocokkan dengan token yang masuk
      const sesudah = await baca();
      const bukuAkhir = await bukuSekarang();
      const ditarik = periksaSudahDitarik(sesudah.g, sesudah.anggota, await bacaUndian(anvil.pub, j, id), bukuAkhir);
      // jumlah "sudah kamu tarik" di Uangku, di kedua bahasa, sama dengan token yang betul-betul ditarik
      sesudah.anggota.forEach((m, i) => {
        const d = ditarikNyata.get(NAMA[i]!) ?? 0n;
        if (d === 0n) return;
        const teksId = teksUangku(sesudah.g, m, bukuAkhir?.rincian(m.address) ?? undefined, ditarik[i]);
        aturBahasa("en");
        let en: string;
        try {
          en = teksUangku(sesudah.g, m, bukuAkhir?.rincian(m.address) ?? undefined, ditarik[i]);
        } finally {
          aturBahasa("id");
        }
        if (!teksId.includes(`${qusdc(d)} sudah kamu tarik.`)) throw new Error(`${bagian[0]}: ${NAMA[i]} Uangku tidak menyebut ${qusdc(d)} sudah ditarik: "${teksId}"`);
        if (!en.includes(`You have withdrawn ${angka(d, DESIMAL, 2, "en")} MockQUSDC.`)) throw new Error(`${bagian[0]}: ${NAMA[i]} Uangku Inggris tidak menyebut ${d}: "${en}"`);
      });
      bagian.push(
        `Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):\n\n${sesudah.anggota
          .map((m, i) => `- ${NAMA[i]}: "${teksUangku(sesudah.g, m, bukuAkhir?.rincian(m.address) ?? undefined, ditarik[i])}"`)
          .join("\n")}`,
      );
      const akhir = [["Wallet", "Saldo awal", "Saldo akhir", "Selisih"]];
      for (const n of NAMA) {
        const s = await saldo(akun[n]);
        akhir.push([n, qusdc(MODAL), qusdc(s), qusdc(s - MODAL)]);
      }
      const sk = await saldo(keeper);
      akhir.push(["keeper", qusdc(0n), qusdc(sk), qusdc(sk)]);
      const sKontrak = await saldo(anvil.kocok);
      akhir.push(["kontrak Kocok", "-", qusdc(sKontrak), "-"]);
      if (sKontrak !== 0n) throw new Error(`saldo kontrak tidak 0: ${sKontrak}`);
      bagian.push("#### Saldo akhir setelah semua menarik", md(akhir));
    },

    tutup: () => anvil.stop(),
  };
  return k;
}

export type Kasus = Awaited<ReturnType<typeof bukaKasus>>;

/** Menulis isi di antara dua penanda di docs/prediksi-grup-2.md. Bagian lain file tidak disentuh. */
export function tulisBagian(nama: string, isi: string): void {
  const file = new URL("../../docs/prediksi-grup-2.md", import.meta.url);
  const mulai = `<!-- MULAI ${nama}: dibuat oleh frontend/simulasi, jangan diubah manual -->`;
  const akhir = `<!-- AKHIR ${nama} -->`;
  const dok = readFileSync(file, "utf8");
  const a = dok.indexOf(mulai);
  const b = dok.indexOf(akhir);
  if (a < 0 || b < a) throw new Error(`penanda ${nama} tidak ditemukan di docs/prediksi-grup-2.md`);
  writeFileSync(file, `${dok.slice(0, a + mulai.length)}\n\n${isi}\n\n${dok.slice(b)}`);
  console.error(`Ditulis: ${nama} di ${file.pathname}`);
}

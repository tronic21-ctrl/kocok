// Simulasi uji grup 2 di anvil, untuk tabel prediksi docs/prediksi-grup-2.md. Bukan kode aplikasi.
// Memakai fungsi yang sama dengan aplikasi (chain/aksi.ts, statusAnggota, daftarAksi) dan bot (dueReminders,
// memberSummary), jadi teks di tabel persis teks yang akan tampil.
//
// Cara pakai (dari root repo):
//   source scripts/dev-env.sh && cd frontend && node simulasi/grup-2.ts
//
// Pemenang ditentukan rahasia amplop, dan rahasia bergantung pada batas setor. Untuk mendapat setiap kemungkinan
// pemenang, skrip menggeser waktu beberapa detik lalu kembali ke snapshot anvil sampai pemenangnya sesuai.
// Akun anvil dipakai dalam mode unlocked, tanpa private key.
import { readFileSync, writeFileSync } from "node:fs";
import { createWalletClient, erc20Abi, http, type Address } from "viem";
import { ambilTokenUji, bukaAmplop, buatGrup, gabung, kocok, setor, tarikSisa, type Konteks } from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, bacaUndian, buatClient, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import type { Penyimpanan } from "../src/logika/amplop.ts";
import { daftarAksi, faseGrup } from "../src/logika/aturan.ts";
import { aturSimbolToken, qusdc, qusdcLengkap } from "../src/logika/format.ts";
import { statusAnggota, undianCadangan } from "../src/logika/tampilan.ts";
import type { Anggota, Grup } from "../src/logika/tipe.ts";
import { aturSimbolToken as aturSimbolAgent } from "../../agent/src/format.ts";
import type { GroupRow, MemberRow } from "../../agent/src/indexer/queries.ts";
import { dueReminders } from "../../agent/src/pengingat/jadwal.ts";
import { memberSummary } from "../../agent/src/ringkasan.ts";
import { PERIOD, REVEAL, startAnvil, warp, type Anvil } from "../../agent/test/helpers/anvil.ts";

const C = 100_000_000n; // setoran 100
const G = 100_000_000n; // jaminan 100
const MODAL = 1_000_000_000n; // 1.000 MockQUSDC (6 desimal), sama dengan tombol Ambil 1.000 MockQUSDC
const APP = "https://kocokarisan.vercel.app";
const KELUARAN = new URL("../../docs/prediksi-grup-2.md", import.meta.url);

type Nama = "Uji Ketua" | "Uji 2" | "Uji 3";
const NAMA: Nama[] = ["Uji Ketua", "Uji 2", "Uji 3"];

interface Kasus {
  kode: string;
  judul: string;
  pemenang1: Nama;
  /** Siapa yang tidak setor di putaran 2. */
  bolos: (pemenang1: Nama) => Nama;
  /** Pemenang putaran 2 yang dipaksa (hanya cabang B, karena di cabang A hanya ada satu calon). */
  pemenang2?: Nama;
}

const lain = (a: Nama, b: Nama): Nama => NAMA.find((n) => n !== a && n !== b)!;

const KASUS: Kasus[] = [];
for (const p1 of ["Uji 2", "Uji 3"] as Nama[]) {
  KASUS.push({ kode: `A1-${p1}`, judul: `Cabang A, yang tidak setor Uji Ketua. Pemenang putaran 1: ${p1}`, pemenang1: p1, bolos: () => "Uji Ketua" });
  KASUS.push({
    kode: `A2-${p1}`,
    judul: `Cabang A, yang tidak setor ${lain(p1, "Uji Ketua")} (belum menang). Pemenang putaran 1: ${p1}`,
    pemenang1: p1,
    bolos: (w) => lain(w, "Uji Ketua"),
  });
  for (const p2 of ["Uji Ketua", lain(p1, "Uji Ketua")] as Nama[]) {
    KASUS.push({
      kode: `B-${p1}-${p2}`,
      judul: `Cabang B, yang tidak setor ${p1} (pemenang putaran 1). Pemenang putaran 1: ${p1}, putaran 2: ${p2}`,
      pemenang1: p1,
      bolos: (w) => w,
      pemenang2: p2,
    });
  }
}

class Simpan implements Penyimpanan {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

// ------------------------------------------------------------------ bantuan

const md = (baris: string[][]) => {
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

// ------------------------------------------------------------------ satu kasus

async function jalankanKasus(k: Kasus): Promise<{ teks: string; ringkas: string[] }> {
  const anvil: Anvil = await startAnvil();
  try {
    const j: Jaringan = anvilDari({ VITE_KOCOK_ANVIL: anvil.kocok, VITE_TOKEN_ANVIL: anvil.token, VITE_RPC_ANVIL: anvil.url })!;
    const akun: Record<Nama, Address> = { "Uji Ketua": anvil.accounts[1]!, "Uji 2": anvil.accounts[2]!, "Uji 3": anvil.accounts[3]! };
    const keeper = anvil.accounts[9]!;
    const namaDari = (a: Address) => NAMA.find((n) => akun[n].toLowerCase() === a.toLowerCase()) ?? "keeper";
    const simpanan = new Map<Address, Simpan>();
    const ctx = (a: Address): Konteks => {
      if (!simpanan.has(a)) simpanan.set(a, new Simpan());
      const wallet = createWalletClient({ account: a, chain: chainViem(j), transport: http(anvil.url) });
      return { pub: buatClient(j), wallet, akun: a, j, simpan: simpanan.get(a)! };
    };
    const snapshot = async () => (await anvil.pub.request({ method: "evm_snapshot" as never })) as string;
    const kembali = async (id: string) => void (await anvil.pub.request({ method: "evm_revert" as never, params: [id] as never }));
    const sekarang = async () => (await anvil.pub.getBlock()).timestamp;
    const saldo = (a: Address) => anvil.pub.readContract({ address: anvil.token, abi: erc20Abi, functionName: "balanceOf", args: [a] });

    const bagian: string[] = [`### ${k.judul}`];
    const pemenangPutaran: Nama[] = [];
    const terkirim = new Set<string>(); // pengingat Telegram yang sudah "terkirim", seperti tabel reminders_sent
    let telegramPutaran: string[] = []; // pesan Telegram selama putaran berjalan, dicetak di tabel akhir putaran
    /** Simpan keadaan catatan saat snapshot dibuat, supaya bisa dipulihkan bersama chain. */
    const simpanCatatan = () => {
      const salinan = { bagian: bagian.length, terkirim: new Set(terkirim), telegram: [...telegramPutaran] };
      return () => {
        bagian.length = salinan.bagian;
        terkirim.clear();
        for (const x of salinan.terkirim) terkirim.add(x);
        telegramPutaran = [...salinan.telegram];
      };
    };

    for (const n of NAMA) await ambilTokenUji(ctx(akun[n]), MODAL);
    const id = await buatGrup(ctx(akun["Uji Ketua"]), {
      size: 3, contribution: C, minCollateral: G, period: BigInt(PERIOD), revealWindow: BigInt(REVEAL), feeBps: 100, coverageBps: 10_000,
    });
    await gabung(ctx(akun["Uji Ketua"]), await bacaGrup(anvil.pub, j, id));
    await gabung(ctx(akun["Uji 2"]), await bacaGrup(anvil.pub, j, id));

    const baca = async () => {
      const g = await bacaGrup(anvil.pub, j, id);
      const anggota = await Promise.all(NAMA.map((n) => bacaAnggota(anvil.pub, j, id, akun[n])));
      return { g, anggota };
    };

    /** Teks status di daftar anggota untuk setiap anggota, pada waktu chain sekarang. */
    const statusSemua = async () => {
      const { g, anggota } = await baca();
      const t = await sekarang();
      const fase = faseGrup(g, t);
      const cadangan = undianCadangan(g, anggota, fase);
      return new Map(anggota.map((m, i) => [NAMA[i]!, statusAnggota(g, m, fase, cadangan).teks]));
    };

    /** Pengingat Telegram yang jatuh tempo sekarang (slot berapa pun) dan belum pernah terkirim. */
    const rekamTelegram = async (saat: string) => {
      const { g, anggota } = await baca();
      const t = await sekarang();
      for (const r of dueReminders(keGroupRow(g), anggota.map((m, i) => keMemberRow(g, m, i)), Number(t), APP)) {
        const kunci = `${r.round}:${r.address}:${r.kind}:${r.slot}`;
        if (terkirim.has(kunci)) continue;
        terkirim.add(kunci);
        telegramPutaran.push(`- ${saat}, untuk ${namaDari(r.address as Address)} (${r.kind}): "${r.text.replace(/\n/g, " / ")}"`);
      }
    };

    /** Tabel akhir putaran plus teks aplikasi dan Telegram yang muncul sesudah kocok. */
    const catatAkhir = async (putaran: number, sebelum: Map<Nama, string>) => {
      const { g, anggota } = await baca();
      const t = await sekarang();
      const fase = faseGrup(g, t);
      const cadangan = undianCadangan(g, anggota, fase);
      const undian = await bacaUndian(anvil.pub, j, id);
      const u = undian.find((x) => x.putaran === putaran)!;
      const pemenang = namaDari(u.pemenang);
      const baris = [["Anggota", "Jaminan", "Uang ditahan", "Bisa ditarik", "Utang / piutang", "Antre", "Status sebelum kocok", "Status sesudah kocok", "Tombol utama sesudah kocok"]];
      anggota.forEach((m, i) => {
        const nama = NAMA[i]!;
        const aksi = daftarAksi(g, m, t);
        const utama = aksi.find((a) => a.utama) ?? aksi[0];
        baris.push([
          nama,
          qusdc(m.collateral),
          qusdc(m.withheld),
          qusdc(m.claimable),
          m.debt > 0n || m.credit > 0n ? `${qusdc(m.debt)} / ${qusdc(m.credit)}` : "-",
          m.deferredRound ? `antre sejak putaran ${m.deferredRound}` : "tidak",
          sebelum.get(nama) ?? "-",
          statusAnggota(g, m, fase, cadangan).teks,
          utama ? `${utama.label}. _${utama.akibat}_` : "-",
        ]);
      });
      const pot = u.bisaDitarik + u.ditahan + u.upah;
      await rekamTelegram("sesudah kocok");
      bagian.push(
        `#### Akhir putaran ${putaran}`,
        `Pemenang: **${pemenang}**${u.cadangan ? " (undian cara cadangan)" : ""}. Pot ${qusdcLengkap(pot)} - upah kocok ${qusdcLengkap(u.upah)} - uang ditahan ${qusdcLengkap(u.ditahan)} = bisa ditarik ${qusdcLengkap(u.bisaDitarik)}.`,
        `Pengumuman di aplikasi: untuk ${pemenang} "Selamat, kamu dapat giliran putaran ${putaran}!" dengan rincian di atas, untuk anggota lain "Pemenang putaran ${putaran}: ${pemenang}".`,
        md(baris),
        `Pesan Telegram selama putaran ${putaran} sampai sesudah kocok:\n\n${telegramPutaran.length ? telegramPutaran.join("\n") : "- tidak ada"}`,
        `/status sesudah kocok:\n\n${anggota
          .map((m, i) => `- ${NAMA[i]}: ${memberSummary(keGroupRow(g), keMemberRow(g, m, i)).split("\n").slice(1).map((x) => x.replace(/^- /, "")).join("; ")}`)
          .join("\n")}`,
      );
      telegramPutaran = [];
      return pemenang as Nama; // pemenang selalu anggota, bukan keeper
    };

    // putaran 1: pemenang dipaksa lewat geseran waktu sebelum anggota ketiga gabung (mengubah batas setor)
    let mulaiR1 = await snapshot();
    const pulihkanR1 = simpanCatatan();
    for (let geser = 0; ; geser++) {
      if (geser > 40) throw new Error(`pemenang putaran 1 ${k.pemenang1} tidak tercapai`);
      await warp(anvil, 1 + geser);
      await gabung(ctx(akun["Uji 3"]), await bacaGrup(anvil.pub, j, id));
      let g = (await baca()).g;
      await rekamTelegram("awal setor");
      for (const n of NAMA) await setor(ctx(akun[n]), g);
      await warp(anvil, PERIOD + 1);
      await rekamTelegram("awal buka amplop");
      g = (await baca()).g;
      for (const n of ["Uji 2", "Uji 3"] as Nama[]) await bukaAmplop(ctx(akun[n]), g); // Uji Ketua sengaja tidak membuka
      await warp(anvil, REVEAL + 1);
      const sebelum = await statusSemua();
      // putaran 2 cabang B: pemenang dipaksa lewat geseran waktu kocok putaran 1 (mengubah batas setor putaran 2)
      let mulaiR2 = await snapshot();
      const pulihkanR2 = simpanCatatan();
      let berhasil = false;
      for (let geser2 = 0; geser2 <= (k.pemenang2 ? 40 : 0); geser2++) {
        await warp(anvil, geser2);
        await kocok(ctx(keeper), (await baca()).g);
        const p1 = await catatAkhir(1, sebelum);
        if (p1 !== k.pemenang1) break; // salah pemenang putaran 1: ulang dari awal dengan geseran lain
        const p2 = await putaran2(p1);
        if (!k.pemenang2 || p2 === k.pemenang2) {
          berhasil = true;
          break;
        }
        await kembali(mulaiR2);
        mulaiR2 = await snapshot(); // revert menghapus snapshot, jadi buat lagi
        pulihkanR2();
      }
      if (berhasil) break;
      await kembali(mulaiR1);
      mulaiR1 = await snapshot();
      pulihkanR1();
      for (const s of simpanan.values()) s.data.clear();
    }

    async function putaran2(p1: Nama): Promise<Nama> {
      const bolos = k.bolos(p1);
      let g = (await baca()).g;
      for (const n of NAMA) if (n !== bolos) await setor(ctx(akun[n]), g);
      await warp(anvil, PERIOD + 1);
      await rekamTelegram("awal buka amplop");
      g = (await baca()).g;
      for (const n of NAMA) {
        const m = await bacaAnggota(anvil.pub, j, id, akun[n]);
        if (!m.won && n !== bolos) await bukaAmplop(ctx(akun[n]), g);
      }
      await warp(anvil, REVEAL + 1);
      const sebelum = await statusSemua();
      await kocok(ctx(keeper), (await baca()).g);
      return catatAkhir(2, sebelum);
    }

    // putaran 3: semua yang tersisa setor dan membuka amplop
    let g = (await baca()).g;
    for (const n of NAMA) await setor(ctx(akun[n]), g);
    await warp(anvil, PERIOD + 1);
    await rekamTelegram("awal buka amplop");
    g = (await baca()).g;
    for (const n of NAMA) {
      const m = await bacaAnggota(anvil.pub, j, id, akun[n]);
      if (!m.won) await bukaAmplop(ctx(akun[n]), g);
    }
    await warp(anvil, REVEAL + 1);
    const sebelum3 = await statusSemua();
    await kocok(ctx(keeper), (await baca()).g);
    await catatAkhir(3, sebelum3);
    for (const r of [1, 2, 3]) pemenangPutaran.push(namaDari((await bacaUndian(anvil.pub, j, id)).find((u) => u.putaran === r)!.pemenang) as Nama);

    // semua menarik sisa uang
    g = (await baca()).g;
    const tarik = await Promise.all(
      NAMA.map(async (n) => {
        const m = await bacaAnggota(anvil.pub, j, id, akun[n]);
        return qusdc(m.collateral + m.withheld + m.claimable);
      }),
    );
    for (const n of NAMA) {
      const m = await bacaAnggota(anvil.pub, j, id, akun[n]);
      if (m.collateral + m.withheld + m.claimable > 0n) await tarikSisa(ctx(akun[n]), g);
    }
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
    const ringkas = [k.kode, ...pemenangPutaran.slice(0, 1), k.bolos(pemenangPutaran[0]!), ...pemenangPutaran.slice(1), ...tarik];
    return { teks: bagian.join("\n\n"), ringkas };
  } finally {
    anvil.stop();
  }
}

// ------------------------------------------------------------------ utama

aturSimbolToken("MockQUSDC");
aturSimbolAgent("MockQUSDC");
const hasil: string[] = [];
const ringkasan = [["Kasus", "Pemenang P1", "Tidak setor P2", "Pemenang P2", "Pemenang P3", "Tarik akhir Uji Ketua", "Tarik akhir Uji 2", "Tarik akhir Uji 3"]];
for (const k of KASUS) {
  const mulai = Date.now();
  const h = await jalankanKasus(k);
  hasil.push(h.teks);
  ringkasan.push(h.ringkas);
  console.error(`${k.kode} selesai dalam ${Math.round((Date.now() - mulai) / 1000)} detik`);
}

const MULAI = "<!-- MULAI TABEL: dibuat oleh frontend/simulasi/grup-2.ts, jangan diubah manual -->";
const AKHIR = "<!-- AKHIR TABEL -->";
let dok: string;
try {
  dok = readFileSync(KELUARAN, "utf8");
} catch {
  dok = `${MULAI}\n${AKHIR}\n`;
}
const a = dok.indexOf(MULAI);
const b = dok.indexOf(AKHIR);
if (a < 0 || b < a) throw new Error("penanda tabel tidak ditemukan di docs/prediksi-grup-2.md");
const isi = [
  "## Ringkasan semua kasus",
  "Tarik akhir = jumlah di tombol Tarik semua sisa uang (jaminan + uang ditahan + hadiah) saat arisan selesai.",
  md(ringkasan),
  "## Rincian per kasus",
  ...hasil,
].join("\n\n");
writeFileSync(KELUARAN, `${dok.slice(0, a + MULAI.length)}\n\n${isi}\n\n${dok.slice(b)}`);
console.error(`Ditulis: ${KELUARAN.pathname}`);

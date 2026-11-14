// Semua aksi yang mengubah chain. Layar dan tes memanggil fungsi yang sama.
// Setiap aksi melaporkan "Langkah x dari y" dan keadaan transaksi lewat ctx.lapor.
// Setiap transaksi disimulasikan dulu, jadi kesalahan kontrak tertangkap sebelum dompet diminta menyetujui.
import { erc20Abi, parseEventLogs, zeroHash, type Abi, type Address, type Hex, type PublicClient, type WalletClient } from "viem";
import { kocokAbi } from "../abi.ts";
import type { Jaringan } from "../config.ts";
import {
  bacaCache,
  cocokkan,
  dataAmplop,
  hitungKomitmen,
  kunciCache,
  kunciDompet,
  rahasiaDariTandaTangan,
  statusDompet,
  tandaTanganStabil,
  type IdAmplop,
  type Penyimpanan,
} from "../logika/amplop.ts";
import { jumlahApprove, langkahSetor, pesanSaldoKurang, wouldBeFined, type InputGrup } from "../logika/aturan.ts";
import { qusdc } from "../logika/format.ts";
import { terjemahkanGalat, TERJEMAHAN_GALAT } from "../logika/galat.ts";
import type { Grup } from "../logika/tipe.ts";
import { bacaAnggota, bacaToken } from "./baca.ts";

export type Keadaan = "menunggu-dompet" | "terkirim" | "berhasil" | "dibatalkan" | "gagal";

export interface StatusLangkah {
  langkah: number;
  total: number;
  judul: string;
  keadaan: Keadaan;
  hash?: Hex;
  tautan?: string;
  pesan?: string;
}

export interface Konteks {
  pub: PublicClient;
  wallet: WalletClient;
  akun: Address;
  j: Jaringan;
  simpan: Penyimpanan;
  lapor?: (s: StatusLangkah) => void;
}

/** Kesalahan yang pesannya sudah dalam bahasa sehari-hari dan siap ditampilkan. */
export class GalatAksi extends Error {}
export class DompetTidakStabil extends GalatAksi {}
export class AmplopTidakCocok extends GalatAksi {}
/** Saldo token kurang. Dilempar SEBELUM meminta izin, tanda tangan, atau transaksi apa pun. */
export class SaldoKurang extends GalatAksi {}

export const PESAN_UJI_DOMPET =
  "Kami meminta tanda tangan dua kali untuk memastikan dompetmu selalu membuat amplop yang sama, supaya amplop bisa dibuka lagi dari HP lain.";
export const PESAN_TIDAK_STABIL = "Dompet ini membuat tanda tangan yang berubah-ubah. Amplopmu hanya bisa dibuka dari HP ini.";
export const PESAN_TIDAK_COCOK =
  "Amplop tidak bisa dibuka dari perangkat ini. Buka dari HP atau aplikasi dompet yang dipakai saat setor. Tidak ada yang dikirim.";

const mintAbi = [
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
] as const;

function tautanTx(j: Jaringan, hash: Hex): string | undefined {
  return j.explorer ? `${j.explorer}/tx/${hash}` : undefined;
}

interface Panggilan {
  address: Address;
  abi: Abi;
  functionName: string;
  args: readonly unknown[];
}

async function kirim(ctx: Konteks, langkah: number, total: number, judul: string, p: Panggilan) {
  const lapor = (s: Omit<StatusLangkah, "langkah" | "total" | "judul">) => ctx.lapor?.({ langkah, total, judul, ...s });
  lapor({ keadaan: "menunggu-dompet" });
  let hash: Hex;
  try {
    const { request } = await ctx.pub.simulateContract({ account: ctx.akun, ...p } as never);
    hash = await ctx.wallet.writeContract(request as never);
  } catch (err) {
    const pesan = terjemahkanGalat(err);
    lapor({ keadaan: "gagal", pesan });
    throw new GalatAksi(pesan, { cause: err }); // galat asli ikut, supaya penyebabnya terlihat di log dan keluaran tes
  }
  lapor({ keadaan: "terkirim", hash, tautan: tautanTx(ctx.j, hash) });
  // Kalau transaksi dibatalkan atau diganti di dompet, viem mengembalikan receipt transaksi penggantinya.
  // Itu tidak boleh dilaporkan berhasil (review R-FE-2). Percepatan (harga dinaikkan, isi sama) tetap sah.
  let diganti: "cancelled" | "replaced" | undefined;
  let receipt;
  try {
    receipt = await ctx.pub.waitForTransactionReceipt({
      hash,
      onReplaced: (r) => {
        if (r.reason !== "repriced") diganti = r.reason;
      },
    });
  } catch (err) {
    const pesan = "Belum ada kepastian dari jaringan. Lihat transaksinya di explorer sebelum mencoba lagi.";
    lapor({ keadaan: "gagal", hash, tautan: tautanTx(ctx.j, hash), pesan });
    throw new GalatAksi(pesan, { cause: err });
  }
  const bukanTujuan = receipt.to?.toLowerCase() !== p.address.toLowerCase();
  if (diganti === "cancelled" || (bukanTujuan && diganti !== "replaced")) {
    const pesan = "Transaksi dibatalkan di dompet. Tidak ada uang yang berpindah lewat Kocok.";
    lapor({ keadaan: "dibatalkan", hash: receipt.transactionHash, tautan: tautanTx(ctx.j, receipt.transactionHash), pesan });
    throw new GalatAksi(pesan);
  }
  if (diganti === "replaced" || bukanTujuan) {
    const pesan = "Transaksi diganti dengan transaksi lain di dompet. Langkah ini belum terjadi.";
    lapor({ keadaan: "gagal", hash: receipt.transactionHash, tautan: tautanTx(ctx.j, receipt.transactionHash), pesan });
    throw new GalatAksi(pesan);
  }
  if (receipt.status !== "success") {
    const pesan = "Transaksi gagal di jaringan. Uangmu tidak berpindah.";
    lapor({ keadaan: "gagal", hash, tautan: tautanTx(ctx.j, hash), pesan });
    throw new GalatAksi(pesan);
  }
  lapor({ keadaan: "berhasil", hash, tautan: tautanTx(ctx.j, hash) });
  return receipt;
}

async function tandaTangan(ctx: Konteks, langkah: number, total: number, judul: string, fn: () => Promise<Hex>): Promise<Hex> {
  ctx.lapor?.({ langkah, total, judul, keadaan: "menunggu-dompet" });
  try {
    const sig = await fn();
    ctx.lapor?.({ langkah, total, judul, keadaan: "berhasil" });
    return sig;
  } catch (err) {
    const pesan = terjemahkanGalat(err);
    ctx.lapor?.({ langkah, total, judul, keadaan: "gagal", pesan });
    throw new GalatAksi(pesan, { cause: err });
  }
}

function idAmplop(ctx: Konteks, g: Grup): IdAmplop {
  if (g.contributeDeadline === 0n) throw new GalatAksi("Grup belum mulai, jadi belum ada amplop untuk putaran ini.");
  return { chainId: ctx.j.chainId, kocok: ctx.j.kocok, grup: g.id, putaran: g.round, batasSetor: g.contributeDeadline, anggota: ctx.akun };
}

function tandaTanganAmplop(ctx: Konteks, id: IdAmplop): Promise<Hex> {
  return ctx.wallet.signTypedData({ account: ctx.akun, ...dataAmplop(id) });
}

/** Memeriksa saldo dulu, baru menghitung izin yang perlu. Kalau saldo kurang, berhenti sebelum dompet diminta apa pun. */
async function periksaSaldoDanIzin(ctx: Konteks, butuh: bigint): Promise<bigint> {
  const { saldo, izin } = await bacaToken(ctx.pub, ctx.j, ctx.akun);
  if (saldo < butuh) throw new SaldoKurang(pesanSaldoKurang(ctx.j.tokenUji, butuh, saldo));
  return jumlahApprove(izin, butuh);
}

function approve(ctx: Konteks, jumlah: bigint, langkah: number, total: number) {
  return kirim(ctx, langkah, total, `Izinkan Kocok mengambil ${qusdc(jumlah)} (pas, tidak lebih)`, {
    address: ctx.j.token,
    abi: erc20Abi,
    functionName: "approve",
    args: [ctx.j.kocok, jumlah],
  });
}

// ------------------------------------------------------------------ aksi

export async function buatGrup(ctx: Konteks, i: InputGrup): Promise<bigint> {
  const receipt = await kirim(ctx, 1, 1, "Buat grup baru", {
    address: ctx.j.kocok,
    abi: kocokAbi,
    functionName: "createGroup",
    args: [i.size, i.contribution, i.minCollateral, Number(i.period), Number(i.revealWindow), i.feeBps, i.coverageBps],
  });
  const [ev] = parseEventLogs({ abi: kocokAbi, eventName: "GroupCreated", logs: receipt.logs });
  if (!ev) throw new GalatAksi("Grup dibuat, tapi nomornya tidak terbaca. Lihat di explorer.");
  return ev.args.groupId;
}

export async function gabung(ctx: Konteks, g: Grup, jaminan: bigint = g.minCollateral) {
  const izin = await periksaSaldoDanIzin(ctx, jaminan);
  const total = izin > 0n ? 2 : 1;
  if (izin > 0n) await approve(ctx, izin, 1, total);
  return kirim(ctx, total, total, `Gabung dan titipkan jaminan ${qusdc(jaminan)}`, {
    address: ctx.j.kocok,
    abi: kocokAbi,
    functionName: "join",
    args: [g.id, jaminan],
  });
}

export function keluar(ctx: Konteks, g: Grup) {
  return kirim(ctx, 1, 1, "Keluar dan ambil jaminan", { address: ctx.j.kocok, abi: kocokAbi, functionName: "leave", args: [g.id] });
}

/** Setor untuk putaran berjalan. Untuk anggota yang ikut undian, rahasia SELALU dibuat dari tanda tangan baru
 *  (cache tidak dipakai saat setor, review R-FE-1), lalu disimpan di perangkat SEBELUM transaksi setor dikirim.
 *  Cache hanya dipakai saat membuka amplop, dan selalu dicocokkan dulu dengan komitmen di chain. */
export async function setor(ctx: Konteks, g: Grup, opsi: { izinkanTidakStabil?: boolean } = {}) {
  const m = await bacaAnggota(ctx.pub, ctx.j, g.id, ctx.akun);
  if (m.lastPaidRound === g.round) throw new GalatAksi(TERJEMAHAN_GALAT.AlreadyPaid!);
  const ikutUndian = !m.won && m.deferredRound === 0;
  const status = statusDompet(ctx.simpan, ctx.j.chainId, ctx.akun);
  const izin = await periksaSaldoDanIzin(ctx, g.contribution); // sebelum tanda tangan amplop
  const rencana = langkahSetor({ dompetSudahDiuji: status !== "belum-diuji", adaCache: !ikutUndian, perluApprove: izin > 0n });
  let n = 0;

  let komitmen: Hex = zeroHash;
  if (ikutUndian) {
    const id = idAmplop(ctx, g);
    const sig = await tandaTangan(ctx, ++n, rencana.total, "Tanda tangani amplop rahasiamu", () => tandaTanganAmplop(ctx, id));
    if (status === "belum-diuji") {
      const sig2 = await tandaTangan(ctx, ++n, rencana.total, `Tanda tangan uji. ${PESAN_UJI_DOMPET}`, () => tandaTanganAmplop(ctx, id));
      const stabil = tandaTanganStabil(sig, sig2);
      ctx.simpan.setItem(kunciDompet(ctx.j.chainId, ctx.akun), stabil ? "stabil" : "tidak-stabil");
      if (!stabil && !opsi.izinkanTidakStabil) throw new DompetTidakStabil(PESAN_TIDAK_STABIL);
    } else if (status === "tidak-stabil" && !opsi.izinkanTidakStabil) {
      throw new DompetTidakStabil(PESAN_TIDAK_STABIL);
    }
    const rahasia = rahasiaDariTandaTangan(sig);
    ctx.simpan.setItem(kunciCache(id), rahasia); // selalu ditulis ulang dengan rahasia dari tanda tangan baru
    komitmen = hitungKomitmen(rahasia, ctx.akun, g.id, g.round);
  }

  if (izin > 0n) await approve(ctx, izin, ++n, rencana.total);
  return kirim(ctx, ++n, rencana.total, `Setor ${qusdc(g.contribution)} untuk putaran ${g.round}`, {
    address: ctx.j.kocok,
    abi: kocokAbi,
    functionName: "contribute",
    args: [g.id, komitmen],
  });
}

/** Buka amplop. Rahasia dari cache kalau cocok; kalau tidak, dibuat ulang dari tanda tangan. Sebelum dikirim,
 *  komitmen hasil hitungan dicocokkan dengan yang ada di chain. Kalau tidak cocok, tidak ada yang dikirim. */
export async function bukaAmplop(ctx: Konteks, g: Grup) {
  const m = await bacaAnggota(ctx.pub, ctx.j, g.id, ctx.akun);
  if (!wouldBeFined(m, g.round)) {
    throw new GalatAksi(m.revealedRound === g.round ? TERJEMAHAN_GALAT.AlreadyRevealed! : TERJEMAHAN_GALAT.NotCandidate!);
  }
  const id = idAmplop(ctx, g);
  let rahasia = bacaCache(ctx.simpan, id);
  if (rahasia && !cocokkan(rahasia, id, m.commitment)) rahasia = undefined; // cache rusak atau dari dompet lain
  const total = rahasia ? 1 : 2;
  if (!rahasia) {
    const sig = await tandaTangan(ctx, 1, total, "Tanda tangani amplop untuk membukanya", () => tandaTanganAmplop(ctx, id));
    const calon = rahasiaDariTandaTangan(sig);
    if (!cocokkan(calon, id, m.commitment)) {
      ctx.lapor?.({ langkah: 1, total, judul: "Mencocokkan amplop", keadaan: "gagal", pesan: PESAN_TIDAK_COCOK });
      throw new AmplopTidakCocok(PESAN_TIDAK_COCOK);
    }
    rahasia = calon;
    ctx.simpan.setItem(kunciCache(id), rahasia);
  }
  return kirim(ctx, total, total, "Buka amplop", { address: ctx.j.kocok, abi: kocokAbi, functionName: "reveal", args: [g.id, rahasia] });
}

export function kocok(ctx: Konteks, g: Grup) {
  return kirim(ctx, 1, 1, "Kocok sekarang", { address: ctx.j.kocok, abi: kocokAbi, functionName: "draw", args: [g.id] });
}

export function tarikHadiah(ctx: Konteks, g: Grup) {
  return kirim(ctx, 1, 1, "Tarik hadiah", { address: ctx.j.kocok, abi: kocokAbi, functionName: "claim", args: [g.id] });
}

export function tarikSisa(ctx: Konteks, g: Grup) {
  return kirim(ctx, 1, 1, "Tarik semua sisa uang", { address: ctx.j.kocok, abi: kocokAbi, functionName: "withdraw", args: [g.id] });
}

export function ambilTokenUji(ctx: Konteks, jumlah: bigint) {
  if (!ctx.j.tokenUji) throw new GalatAksi("Token uji hanya ada di testnet.");
  return kirim(ctx, 1, 1, `Ambil ${qusdc(jumlah)} token uji`, { address: ctx.j.token, abi: mintAbi, functionName: "mint", args: [ctx.akun, jumlah] });
}

// ------------------------------------------------------------------ tautan Telegram

export interface PesanTautan {
  alamat: Address;
  chat: string;
  nonce: string;
  berlakuSampai: number;
  teks: string; // bentuk baku, sama persis dengan yang diperiksa bot (agent/src/tautan.ts linkMessage)
}

/** Membaca pesan tempelan dari bot dan menyusunnya ulang ke bentuk baku (spasi atau baris baru dari Telegram dirapikan). */
export function bacaPesanTautan(tempelan: string): PesanTautan | undefined {
  const ambil = (label: string) => new RegExp(`^\\s*${label}:\\s*(\\S+)\\s*$`, "mi").exec(tempelan)?.[1];
  if (!/Kocok: tautkan alamat ke chat Telegram/.test(tempelan)) return undefined;
  const alamat = ambil("alamat");
  const chat = ambil("chat");
  const nonce = ambil("nonce");
  const sampai = ambil("berlaku sampai");
  if (!alamat || !/^0x[0-9a-fA-F]{40}$/.test(alamat) || !chat || !nonce || !/^[0-9a-f]{32}$/.test(nonce) || !sampai || !/^\d+$/.test(sampai)) {
    return undefined;
  }
  const teks = [
    "Kocok: tautkan alamat ke chat Telegram",
    `alamat: ${alamat}`,
    `chat: ${chat}`,
    `nonce: ${nonce}`,
    `berlaku sampai: ${sampai}`,
  ].join("\n");
  return { alamat: alamat as Address, chat, nonce, berlakuSampai: Number(sampai), teks };
}

/** Menandatangani pesan tautan dengan personal_sign. Hasilnya teks perintah untuk dikirim ke bot. */
export async function tandaTanganTautan(ctx: Konteks, tempelan: string, sekarang: number): Promise<string> {
  const p = bacaPesanTautan(tempelan);
  if (!p) throw new GalatAksi("Pesan tidak dikenali. Salin seluruh pesan dari @kocok_arisan_bot, termasuk baris pertamanya.");
  if (p.alamat.toLowerCase() !== ctx.akun.toLowerCase()) {
    throw new GalatAksi("Alamat di pesan berbeda dengan dompet yang tersambung. Sambungkan dompet yang alamatnya sama.");
  }
  if (sekarang > p.berlakuSampai) throw new GalatAksi("Pesan sudah kedaluwarsa. Kirim /tautkan lagi ke bot.");
  const sig = await tandaTangan(ctx, 1, 1, "Tanda tangani pesan tautan Telegram", () =>
    ctx.wallet.signMessage({ account: ctx.akun, message: p.teks }),
  );
  return `/bukti ${sig}`;
}

/** Untuk tes: rahasia yang tersimpan, supaya tes bisa merusaknya dengan sengaja. */
export function kunciRahasia(ctx: Konteks, g: Grup): string {
  return kunciCache(idAmplop(ctx, g));
}


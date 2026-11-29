// Isi landing: teks dan angka bukti. Disimpan terpisah dari komponen supaya bisa dites tanpa browser
// (test/landing-isi.test.ts): tidak ada istilah lama untuk uang terkumpul, tidak ada em dash, dan angka bukti hanya
// dari BUKTI_UJI. Teksnya dari kamus landing (src/bahasa/landing-id.ts dan landing-en.ts); isiLanding(bahasa)
// menyusun isi per bahasa, dan ekspor bernama di bawah (HERO, BUKTI, ...) adalah versi bahasa Indonesia.
import type { Bahasa } from "../bahasa/aktif.ts";
import { en as kamusAplikasiEn } from "../bahasa/en.ts";
import { landingEn } from "../bahasa/landing-en.ts";
import { landingId, type KamusLanding } from "../bahasa/landing-id.ts";
import { ATURAN_DENDA_ANTREAN } from "../logika/bukubesar.ts";
import { RUTE_APLIKASI } from "../rute.ts";

export { RUTE_APLIKASI };

/**
 * Hasil uji grup 3 di QIE testnet, 11-12 November 2026, memakai token uji MockQUSDC (bukan uang sungguhan).
 *
 * Sumber: saldo MockQUSDC setiap dompet di QIE testnet sebelum dan sesudah uji, dicek Riko dengan cast balanceOf pada
 * 12 November 2026: Uji Ketua 1.015 ke 1.043 (C), Uji 2 974 ke 942 (A, tidak pernah setor), Uji 3 997 ke 994 (B), dan
 * keeper 14 ke 21. Kontrak Kocok tersisa 0 sesudah semua menarik.
 * Simulasi anvil kasus C2 di docs/prediksi-grup-2.md (bagian "Saldo akhir setelah semua menarik") memberi selisih yang
 * sama (-32, -3, +28, keeper +7), dengan Uji 3 sebagai anggota yang tidak pernah setor.
 * Warna: A rugi karena utang dan denda, B netral karena selisihnya hanya upah kocok, C untung karena menerima piutang
 * dan denda.
 */
const DATA_UJI = {
  jumlahAnggota: 3,
  setoran: 100,
  anggota: [
    { huruf: "A", dompet: "Uji 2", saldoAwal: 974, saldoAkhir: 942, selisih: -32, warna: "rugi" },
    { huruf: "B", dompet: "Uji 3", saldoAwal: 997, saldoAkhir: 994, selisih: -3, warna: "netral" },
    { huruf: "C", dompet: "Uji Ketua", saldoAwal: 1_015, saldoAkhir: 1_043, selisih: 28, warna: "untung" },
  ],
  keeper: { saldoAwal: 14, saldoAkhir: 21, selisih: 7 },
  sisaKontrak: 0,
} as const;

/** Angka uji yang sama, dengan label dan cerita setiap anggota dalam satu bahasa. */
function buktiUji(k: KamusLanding) {
  return {
    ...DATA_UJI,
    label: k.bukti.labelUji,
    anggota: DATA_UJI.anggota.map((a) => ({ ...a, ...k.bukti.anggota[a.huruf] })),
  };
}

export const BUKTI_UJI = buktiUji(landingId);

/** Jumlah selisih semua dompet yang terlibat (anggota dan keeper). 0 berarti tidak ada uang yang hilang atau muncul. */
export function jumlahSelisih(): number {
  return BUKTI_UJI.anggota.reduce((s, a) => s + a.selisih, 0) + BUKTI_UJI.keeper.selisih;
}

/** 3000 -> "3.000", -32 -> "-32", 28 -> "+28" (bertanda). Tanda minus memakai tanda hubung biasa. Namanya dari masa
 *  satu bahasa: dengan `bahasa` "en" pemisah ribuannya koma (3000 -> "3,000"). */
export function angkaIndonesia(n: number, bertanda = false, bahasa: Bahasa = "id"): string {
  const mutlak = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, bahasa === "en" ? "," : ".");
  if (n < 0) return `-${mutlak}`;
  return bertanda && n > 0 ? `+${mutlak}` : mutlak;
}

const KAMUS_LANDING: Record<Bahasa, KamusLanding> = { id: landingId, en: landingEn };

export type JaringanLanding = "testnet" | "mainnet";

/** Versi teks jaringan dari VITE_JARINGAN saat build. Anvil memakai teks testnet karena sama-sama memakai token uji.
 *  Sengaja tidak mengimpor src/config.ts, supaya landing tidak ikut memuat viem. */
export function jaringanLanding(env: Record<string, string | undefined>): JaringanLanding {
  return env.VITE_JARINGAN === "mainnet" ? "mainnet" : "testnet";
}

/** Kode sumber yang ditautkan di footer. */
export const TAUTAN_KODE = "https://github.com/tronic21-ctrl/kocok";

/** Situs mainnet, ditautkan di catatan kaki landing testnet. */
export const SITUS_MAINNET = "kocokarisan-mainnet.vercel.app";

const JARINGAN_BUILD = jaringanLanding((import.meta as { env?: Record<string, string | undefined> }).env ?? {});

/** Seluruh isi landing dalam satu bahasa. Bentuknya sama dengan ekspor bernama di bawah. */
export function isiLanding(bahasa: Bahasa, jaringan: JaringanLanding = JARINGAN_BUILD) {
  const k = KAMUS_LANDING[bahasa];
  const n = k.jaringan[jaringan];
  const uji = buktiUji(k);
  const angka = (n: number, bertanda = false) => angkaIndonesia(n, bertanda, bahasa);
  return {
    teks: k,
    BUKTI_UJI: uji,
    NAVIGASI: (["cara", "bukti", "risiko", "tanya"] as const).map((id) => ({ id, teks: k.navigasi[id] })),
    HERO: k.hero,
    MASALAH: k.masalah,
    CARA: k.cara,
    MOMEN: k.momen,
    BUKTI: {
      label: k.bukti.label,
      judul: k.bukti.judul,
      /** Judul per kalimat: setiap kalimat tampil di baris baru. */
      judulKalimat: k.bukti.judul.split(/(?<=[.!?])\s+/),
      lead: k.bukti.lead(uji.jumlahAnggota, angka(uji.setoran)),
      kolom: k.bukti.kolom,
      ringkas: [
        { angka: angka(jumlahSelisih(), true), teks: k.bukti.jumlahSelisih(uji.anggota.map((a) => angka(a.selisih, true)), angka(uji.keeper.selisih, true)) },
        { angka: angka(uji.sisaKontrak), teks: k.bukti.sisaKontrak },
        { angka: angka(uji.keeper.selisih, true), teks: k.bukti.upahKeeper },
      ],
      catatan: k.bukti.catatan,
      saldo: (awal: number, akhir: number) => k.bukti.saldo(angka(awal), angka(akhir)),
    },
    RISIKO: k.risiko,
    TANYA: {
      label: k.tanya.label,
      judul: k.tanya.judul,
      daftar: [
        {
          tanya: k.tanya.tidakSetor,
          // kalimat aturan denda sama persis dengan halaman buat grup di aplikasi (satu sumber: ATURAN_DENDA_ANTREAN,
          // versi Inggrisnya dari kamus aplikasi)
          jawab: bahasa === "id" ? `${k.tanya.tidakSetorAwal} ${ATURAN_DENDA_ANTREAN}` : `${k.tanya.tidakSetorAwal} ${kamusAplikasiEn.buku.aturanDenda}`,
        },
        ...k.tanya.lain,
        { tanya: n.tanyaKripto, jawab: n.jawabKripto },
      ],
    },
    AJAKAN: k.ajakan,
    KAKI: { teks: k.kaki.teks, catatan: n.kakiCatatan, situsMainnet: jaringan === "testnet" ? SITUS_MAINNET : undefined, tautanKode: TAUTAN_KODE },
    TOMBOL_APLIKASI: k.tombolAplikasi,
  };
}

const ID = isiLanding("id");

export const NAVIGASI = ID.NAVIGASI;
export const HERO = ID.HERO;
export const MASALAH = ID.MASALAH;
export const CARA = ID.CARA;
export const MOMEN = ID.MOMEN;
export const BUKTI = ID.BUKTI;
export const RISIKO = ID.RISIKO;
export const TANYA = ID.TANYA;
export const AJAKAN = ID.AJAKAN;

export const KAKI = ID.KAKI;

export const TOMBOL_APLIKASI = ID.TOMBOL_APLIKASI;

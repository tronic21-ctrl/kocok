// Keadaan penjalan aksi (status transaksi, galat, sibuk) sebagai reducer murni, supaya bisa dites tanpa browser.
import type { StatusLangkah } from "../chain/aksi.ts";

/** Milik siapa dan di grup mana status ini. */
export interface Lingkup {
  akun: string | undefined;
  grup: string | undefined;
}

export interface KeadaanPenjalan {
  /** Naik setiap kali status direset karena lingkup berubah. Laporan dari generasi lama diabaikan. */
  generasi: number;
  lingkup: Lingkup;
  status: StatusLangkah | undefined;
  galat: string | undefined;
  sibuk: boolean;
  tidakStabil: boolean;
  kunci: string | undefined;
}

export type AksiPenjalan =
  | { jenis: "mulai"; generasi: number; kunci: string | undefined }
  | { jenis: "lapor"; generasi: number; status: StatusLangkah }
  | { jenis: "gagal"; generasi: number; galat: string; tidakStabil: boolean }
  | { jenis: "selesai"; generasi: number }
  | { jenis: "reset" }
  | { jenis: "lingkup"; lingkup: Lingkup };

export function awalPenjalan(lingkup: Lingkup): KeadaanPenjalan {
  return { generasi: 0, lingkup, status: undefined, galat: undefined, sibuk: false, tidakStabil: false, kunci: undefined };
}

/** Status direset kalau akun berganti (termasuk diputus) atau grup berganti. Dari belum ada akun ke ada akun
 *  TIDAK mereset, karena itu terjadi saat dompet disambung di tengah aksi pertama. Ganti jaringan juga tidak,
 *  karena aksi sendiri bisa memindahkan jaringan dompet di tengah jalan. */
export function perluReset(lama: Lingkup, baru: Lingkup): boolean {
  if (lama.grup !== baru.grup) return true;
  if (lama.akun === undefined) return false;
  return lama.akun.toLowerCase() !== baru.akun?.toLowerCase();
}

export function kurangiPenjalan(k: KeadaanPenjalan, a: AksiPenjalan): KeadaanPenjalan {
  // laporan dari aksi yang dimulai sebelum reset (misalnya milik akun lama) diabaikan
  if ("generasi" in a && a.generasi !== k.generasi) return k;
  switch (a.jenis) {
    case "mulai":
      return { ...k, status: undefined, galat: undefined, tidakStabil: false, sibuk: true, kunci: a.kunci };
    case "lapor":
      return { ...k, status: a.status };
    case "gagal":
      return { ...k, galat: a.galat, tidakStabil: a.tidakStabil };
    case "selesai":
      return { ...k, sibuk: false };
    case "reset":
      return { ...k, status: undefined, galat: undefined, tidakStabil: false };
    case "lingkup":
      return perluReset(k.lingkup, a.lingkup)
        ? { ...awalPenjalan(a.lingkup), generasi: k.generasi + 1 }
        : { ...k, lingkup: a.lingkup };
  }
}

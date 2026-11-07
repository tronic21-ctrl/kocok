// Rahasia amplop dari tanda tangan dompet (EIP-712), tanpa disimpan di server mana pun.
//
// rahasia  = keccak256(tanda tangan EIP-712 atas Amplop{tujuan, grup, putaran, anggota})
// komitmen = keccak256(abi.encodePacked(rahasia, anggota, grup, putaran)), sama dengan Kocok.computeCommitment
//
// Domain memuat chain ID dan alamat Kocok resmi, jadi rahasia untuk jaringan atau kontrak lain selalu berbeda.
// Rahasia boleh disimpan di perangkat sebagai cache, tapi selalu bisa dibuat ulang dengan tanda tangan yang sama.
import { encodePacked, keccak256, size, type Address, type Hex } from "viem";

export const TUJUAN_AMPLOP = "Membuat rahasia amplop Kocok. Tidak memindahkan uang.";

export const TIPE_AMPLOP = {
  Amplop: [
    { name: "tujuan", type: "string" },
    { name: "grup", type: "uint256" },
    { name: "putaran", type: "uint8" },
    { name: "anggota", type: "address" },
  ],
} as const;

export interface IdAmplop {
  chainId: number;
  kocok: Address;
  grup: bigint;
  putaran: number;
  anggota: Address;
}

/** Data EIP-712 yang ditandatangani dompet. `tujuan` bisa diganti hanya untuk tes. */
export function dataAmplop(id: IdAmplop, tujuan: string = TUJUAN_AMPLOP) {
  return {
    domain: { name: "Kocok", version: "1", chainId: id.chainId, verifyingContract: id.kocok },
    types: TIPE_AMPLOP,
    primaryType: "Amplop" as const,
    message: { tujuan, grup: id.grup, putaran: id.putaran, anggota: id.anggota },
  };
}

export function rahasiaDariTandaTangan(tandaTangan: Hex): Hex {
  return keccak256(tandaTangan);
}

export function hitungKomitmen(rahasia: Hex, anggota: Address, grup: bigint, putaran: number): Hex {
  return keccak256(encodePacked(["bytes32", "address", "uint256", "uint8"], [rahasia, anggota, grup, putaran]));
}

/** Dompet dianggap stabil kalau dua tanda tangan atas data yang sama persis sama, dan panjangnya 65 byte
 *  (tanda tangan ECDSA biasa). Tanda tangan dompet kontrak pintar panjangnya berbeda dan bisa berubah. */
export function tandaTanganStabil(pertama: Hex, kedua: Hex): boolean {
  return pertama.toLowerCase() === kedua.toLowerCase() && size(pertama) === 65;
}

/** Penyimpanan sederhana (localStorage di browser, Map di tes). */
export interface Penyimpanan {
  getItem(kunci: string): string | null;
  setItem(kunci: string, nilai: string): void;
}

export function kunciCache(id: IdAmplop): string {
  return `kocok:amplop:${id.chainId}:${id.kocok.toLowerCase()}:${id.grup}:${id.putaran}:${id.anggota.toLowerCase()}`;
}

export function kunciDompet(chainId: number, anggota: Address): string {
  return `kocok:dompet:${chainId}:${anggota.toLowerCase()}`;
}

export type StatusDompet = "stabil" | "tidak-stabil" | "belum-diuji";

export function statusDompet(simpan: Penyimpanan, chainId: number, anggota: Address): StatusDompet {
  const v = simpan.getItem(kunciDompet(chainId, anggota));
  return v === "stabil" || v === "tidak-stabil" ? v : "belum-diuji";
}

export function bacaCache(simpan: Penyimpanan, id: IdAmplop): Hex | undefined {
  const v = simpan.getItem(kunciCache(id));
  return v && /^0x[0-9a-fA-F]{64}$/.test(v) ? (v as Hex) : undefined;
}

/** Hasil pencocokan sebelum membuka amplop. Kalau tidak cocok, aplikasi tidak boleh mengirim transaksi. */
export function cocokkan(rahasia: Hex, id: IdAmplop, komitmenDiChain: Hex): boolean {
  return hitungKomitmen(rahasia, id.anggota, id.grup, id.putaran).toLowerCase() === komitmenDiChain.toLowerCase();
}

// Rahasia amplop dari tanda tangan dompet (EIP-712), tanpa disimpan di server mana pun.
//
// rahasia  = keccak256(bentuk baku tanda tangan EIP-712 atas Amplop{tujuan, grup, putaran, batasSetor, anggota})
// komitmen = keccak256(abi.encodePacked(rahasia, anggota, grup, putaran)), sama dengan Kocok.computeCommitment
//
// Domain memuat chain ID dan alamat Kocok resmi, jadi rahasia untuk jaringan atau kontrak lain selalu berbeda.
// batasSetor (contributeDeadline putaran itu) ikut ditandatangani, jadi tanda tangan untuk putaran lain atau untuk
// grup yang belum mulai tidak berguna (review R-FE-3). Batasnya (review R2-1): batasSetor = waktu blok saat draw
// ditambah period, dan draw biasanya terjadi tepat setelah revealDeadline, jadi nilainya bisa ditebak dalam
// beberapa detik. Situs palsu yang meminta beberapa tanda tangan tebakan masih bisa memanen rahasia putaran
// berikutnya, juga selama fase setor. Itu harga dari rahasia yang bisa dibuat ulang dari dompet.
// Rahasia boleh disimpan di perangkat sebagai cache, tapi selalu bisa dibuat ulang dengan tanda tangan yang sama.
import { encodePacked, keccak256, parseSignature, serializeSignature, size, toHex, type Address, type Hex } from "viem";

/** Teks peringatan yang ikut ditandatangani. Isinya tetap: kalau berubah, rahasia lama tidak bisa dibuat ulang. */
export const TUJUAN_AMPLOP = "Siapa pun yang memegang tanda tangan ini tahu isi amplopmu. Tanda tangani hanya di aplikasi Kocok resmi.";

export const TIPE_AMPLOP = {
  Amplop: [
    { name: "tujuan", type: "string" },
    { name: "grup", type: "uint256" },
    { name: "putaran", type: "uint8" },
    { name: "batasSetor", type: "uint64" },
    { name: "anggota", type: "address" },
  ],
} as const;

export interface IdAmplop {
  chainId: number;
  kocok: Address;
  grup: bigint;
  putaran: number;
  /** contributeDeadline putaran ini. Wajib: tanpa nilai ini rahasia bisa dipanen sebelum putaran dimulai. */
  batasSetor: bigint;
  anggota: Address;
}

/** Data EIP-712 yang ditandatangani dompet. `tujuan` bisa diganti hanya untuk tes. */
export function dataAmplop(id: IdAmplop, tujuan: string = TUJUAN_AMPLOP) {
  return {
    domain: { name: "Kocok", version: "1", chainId: id.chainId, verifyingContract: id.kocok },
    types: TIPE_AMPLOP,
    primaryType: "Amplop" as const,
    message: { tujuan, grup: id.grup, putaran: id.putaran, batasSetor: id.batasSetor, anggota: id.anggota },
  };
}

const N_SECP256K1 = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

/** Bentuk baku tanda tangan 65 byte: v = 27/28 dan s rendah. Dompet yang menulis v = 0/1 atau s tinggi untuk
 *  tanda tangan yang sama menghasilkan rahasia yang sama (review R-FE-4). Tanda tangan dompet kontrak dibiarkan. */
export function bentukBaku(tandaTangan: Hex): Hex {
  if (size(tandaTangan) !== 65) return tandaTangan;
  let bagian: ReturnType<typeof parseSignature>;
  try {
    bagian = parseSignature(tandaTangan);
  } catch {
    return tandaTangan; // byte v tidak dikenali: dipakai apa adanya
  }
  const { r, s, yParity } = bagian;
  let sAngka = BigInt(s);
  let y = yParity;
  if (sAngka > N_SECP256K1 / 2n) {
    sAngka = N_SECP256K1 - sAngka;
    y = y === 0 ? 1 : 0;
  }
  return serializeSignature({ r, s: toHex(sAngka, { size: 32 }), yParity: y });
}

export function rahasiaDariTandaTangan(tandaTangan: Hex): Hex {
  return keccak256(bentukBaku(tandaTangan));
}

export function hitungKomitmen(rahasia: Hex, anggota: Address, grup: bigint, putaran: number): Hex {
  return keccak256(encodePacked(["bytes32", "address", "uint256", "uint8"], [rahasia, anggota, grup, putaran]));
}

/** Dompet dianggap stabil kalau dua tanda tangan atas data yang sama persis sama, dan panjangnya 65 byte
 *  (tanda tangan ECDSA biasa). Tanda tangan dompet kontrak pintar panjangnya berbeda dan bisa berubah. */
export function tandaTanganStabil(pertama: Hex, kedua: Hex): boolean {
  return size(pertama) === 65 && size(kedua) === 65 && bentukBaku(pertama).toLowerCase() === bentukBaku(kedua).toLowerCase();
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

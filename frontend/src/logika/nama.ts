// Nama panggilan untuk alamat anggota. HANYA disimpan di perangkat ini: tidak pernah dikirim ke chain,
// bot Telegram, atau penjelas AI. Alamat singkat selalu ditampilkan di bawah nama.
import type { Address } from "viem";
import type { Penyimpanan } from "./amplop.ts";

const BATAS_PANJANG = 30;

function kunci(chainId: number): string {
  return `kocok:nama:${chainId}`;
}

function bacaSemua(simpan: Penyimpanan, chainId: number): Record<string, string> {
  try {
    const isi = JSON.parse(simpan.getItem(kunci(chainId)) ?? "{}") as unknown;
    return isi && typeof isi === "object" ? (isi as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function namaPanggilan(simpan: Penyimpanan, chainId: number, alamat: Address): string | undefined {
  return bacaSemua(simpan, chainId)[alamat.toLowerCase()];
}

/** Alamat lain yang sudah memakai nama yang sama (huruf besar kecil tidak dibedakan). */
export function namaKembar(simpan: Penyimpanan, chainId: number, alamat: Address, nama: string): Address[] {
  const target = nama.trim().toLowerCase();
  return Object.entries(bacaSemua(simpan, chainId))
    .filter(([a, n]) => a !== alamat.toLowerCase() && n.trim().toLowerCase() === target)
    .map(([a]) => a as Address);
}

/** Simpan nama (kosong = hapus). Mengembalikan alamat lain yang memakai nama yang sama, untuk peringatan. */
export function simpanNama(simpan: Penyimpanan, chainId: number, alamat: Address, nama: string): Address[] {
  const semua = bacaSemua(simpan, chainId);
  const bersih = nama.replace(/\s+/g, " ").trim().slice(0, BATAS_PANJANG);
  if (bersih) semua[alamat.toLowerCase()] = bersih;
  else delete semua[alamat.toLowerCase()];
  simpan.setItem(kunci(chainId), JSON.stringify(semua));
  return bersih ? namaKembar(simpan, chainId, alamat, bersih) : [];
}

// Nama grup, juga HANYA di perangkat ini, supaya judul layar tidak sekadar "Arisan grup 1".
function kunciGrup(chainId: number): string {
  return `kocok:namagrup:${chainId}`;
}

function bacaSemuaGrup(simpan: Penyimpanan, chainId: number): Record<string, string> {
  try {
    const isi = JSON.parse(simpan.getItem(kunciGrup(chainId)) ?? "{}") as unknown;
    return isi && typeof isi === "object" ? (isi as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function namaGrup(simpan: Penyimpanan, chainId: number, id: bigint): string | undefined {
  const nama = bacaSemuaGrup(simpan, chainId)[id.toString()];
  return typeof nama === "string" && nama ? nama : undefined;
}

/** Simpan nama grup (kosong = hapus). Spasi dirapikan dan panjangnya dibatasi seperti nama panggilan. */
export function simpanNamaGrup(simpan: Penyimpanan, chainId: number, id: bigint, nama: string): string | undefined {
  const semua = bacaSemuaGrup(simpan, chainId);
  const bersih = nama.replace(/\s+/g, " ").trim().slice(0, BATAS_PANJANG);
  if (bersih) semua[id.toString()] = bersih;
  else delete semua[id.toString()];
  simpan.setItem(kunciGrup(chainId), JSON.stringify(semua));
  return bersih || undefined;
}

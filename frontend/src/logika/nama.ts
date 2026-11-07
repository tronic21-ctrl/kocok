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

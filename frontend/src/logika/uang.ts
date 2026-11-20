// Satu-satunya sumber angka "bisa ditarik" di aplikasi dan Telegram (D2). Sama persis dengan perilaku kontrak:
// - grup selesai: withdraw mengirim jaminan + uang ditahan + hadiah;
// - grup berjalan: claim mengirim hadiah saja, dan gagal kalau anggota sedang antre atau masih berutang.
// Dipakai frontend dan agent (agent meng-import file ini langsung), jadi tanpa import paket apa pun. Kalimatnya dari
// kamus bahasa aktif; agent tidak pernah mengganti bahasa, jadi bot tetap berbahasa Indonesia.
import { kamus } from "../bahasa/index.ts";

export interface KeadaanUang {
  collateral: bigint;
  withheld: bigint;
  claimable: bigint;
  debt: bigint;
  deferredRound: number;
}

export type AlasanTertunda = "utang" | "antre";

export interface BisaDitarik {
  /** Jumlah token yang masuk ke dompet kalau ditarik sekarang. */
  jumlah: bigint;
  /** Fungsi kontrak yang dipakai: withdraw (tarik-sisa) atau claim (tarik-hadiah). */
  cara: "tarik-sisa" | "tarik-hadiah" | "tidak-ada";
  /** Hadiah yang sudah tercatat tapi baru bisa ditarik saat arisan selesai. */
  tertunda?: { jumlah: bigint; alasan: AlasanTertunda };
}

const AKTIF = 2;
const SELESAI = 3;

export function bisaDitarik(status: number, m: KeadaanUang): BisaDitarik {
  if (status === SELESAI) {
    const jumlah = m.collateral + m.withheld + m.claimable;
    return jumlah > 0n ? { jumlah, cara: "tarik-sisa" } : { jumlah: 0n, cara: "tidak-ada" };
  }
  if (status !== AKTIF || m.claimable === 0n) return { jumlah: 0n, cara: "tidak-ada" };
  // sama dengan claim: hadiah anggota yang antre atau berutang menunggu pelunasan saat arisan selesai
  if (m.deferredRound !== 0 || m.debt > 0n) {
    return { jumlah: 0n, cara: "tidak-ada", tertunda: { jumlah: m.claimable, alasan: m.deferredRound !== 0 ? "antre" : "utang" } };
  }
  return { jumlah: m.claimable, cara: "tarik-hadiah" };
}

/** Kalimat alasan hadiah tertunda, misalnya "hadiah 197 QUSDC menunggu sampai arisan selesai karena kamu masih berutang". */
export function kalimatTertunda(t: NonNullable<BisaDitarik["tertunda"]>, fmt: (jumlah: bigint) => string): string {
  return kamus().uang.tertunda(fmt(t.jumlah), t.alasan);
}

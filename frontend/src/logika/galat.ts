// Terjemahan error kontrak dan dompet ke kalimat sehari-hari, dalam bahasa aktif (src/bahasa/).
// Setiap custom error di ABI Kocok wajib punya terjemahan (dijaga test/logika.test.ts).
import { kamus } from "../bahasa/index.ts";
import { simbolToken } from "./format.ts";

/** Terjemahan galat kontrak dalam bahasa Indonesia (dipakai tes untuk memastikan setiap galat di ABI punya
 *  terjemahan). Layar memakai kamus bahasa aktif lewat terjemahkanGalat. */
export const TERJEMAHAN_GALAT: Record<string, string> = {
  ...kamus("id").galat.kontrak,
  get SafeERC20FailedOperation() {
    return kamus("id").galat.pindahGagal(simbolToken());
  },
};

/** Terjemahan satu galat kontrak dalam bahasa aktif. */
function galatKontrak(nama: string): string | undefined {
  const g = kamus().galat;
  if (nama === "SafeERC20FailedOperation") return g.pindahGagal(simbolToken());
  return (g.kontrak as Record<string, string>)[nama];
}

interface ErrorBertingkat {
  name?: string;
  code?: number;
  shortMessage?: string;
  message?: string;
  data?: { errorName?: string };
  cause?: unknown;
}

function cariDiRantai(err: unknown, cocok: (e: ErrorBertingkat) => string | undefined): string | undefined {
  let e = err as ErrorBertingkat | undefined;
  for (let i = 0; e && i < 10; i++) {
    const hasil = cocok(e);
    if (hasil) return hasil;
    e = e.cause as ErrorBertingkat | undefined;
  }
  return undefined;
}

export function terjemahkanGalat(err: unknown): string {
  const k = kamus().galat;
  const nama = cariDiRantai(err, (e) => e.data?.errorName);
  const kontrak = nama ? galatKontrak(nama) : undefined;
  if (kontrak) return kontrak;

  const bagian: string[] = [];
  cariDiRantai(err, (e) => {
    bagian.push([e.name, e.shortMessage, e.message].filter(Boolean).join(" "));
    return undefined;
  });
  const semua = bagian.join(" | ") || String(err);
  const teks = cariDiRantai(err, (e) => e.shortMessage ?? e.message) ?? String(err);

  if (cariDiRantai(err, (e) => (e.code === 4001 || e.name === "UserRejectedRequestError" ? "ya" : undefined)) || /user rejected|user denied|rejected the request/i.test(semua)) {
    return k.dibatalkan;
  }
  if (/ERC20InsufficientBalance/.test(semua)) return k.saldoKurang(simbolToken());
  if (/ERC20InsufficientAllowance/.test(semua)) return k.izinKurang(simbolToken());
  if (/insufficient funds/i.test(semua)) return k.biayaKurang;
  if (/chain mismatch|does not match the target chain|wrong network/i.test(semua)) return k.jaringanLain;
  if (/fetch failed|network|timeout|timed out|HttpRequestError/i.test(semua)) return k.jaringanBermasalah;
  return k.gagal(teks.split("\n")[0]!.slice(0, 160));
}

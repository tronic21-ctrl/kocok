// Terjemahan error kontrak dan dompet ke kalimat sehari-hari.
// Setiap custom error di ABI Kocok wajib punya terjemahan (dijaga test/logika.test.ts).
import { simbolToken } from "./format.ts";

export const TERJEMAHAN_GALAT: Record<string, string> = {
  AlreadyJoined: "Kamu sudah bergabung di grup ini.",
  AlreadyPaid: "Kamu sudah setor untuk putaran ini.",
  AlreadyRevealed: "Amplopmu untuk putaran ini sudah dibuka.",
  BadReveal: "Amplop tidak cocok dengan yang kamu serahkan saat setor. Tidak ada yang dikirim.",
  CollateralTooLow: "Jaminan kurang dari batas grup.",
  GroupFull: "Grup sudah penuh.",
  InvalidParams: "Pengaturan grup tidak sesuai aturan kontrak. Periksa lagi isian di atas.",
  MemberExpelled: "Kamu sudah dikeluarkan dari grup ini karena antrean penuh.",
  MissingCommitment: "Amplop belum disiapkan. Ulangi setor dari aplikasi.",
  NotCandidate: "Kamu tidak sedang ikut undian putaran ini, jadi tidak ada amplop yang perlu dibuka.",
  NotMember: "Kamu bukan anggota grup ini.",
  NothingToWithdraw: "Tidak ada uang yang bisa ditarik.",
  ReentrancyGuardReentrantCall: "Transaksi ditolak kontrak demi keamanan. Coba lagi.",
  get SafeERC20FailedOperation() {
    return `Pemindahan ${simbolToken()} gagal. Periksa saldo dan izin ${simbolToken()}-mu.`;
  },
  TooEarly: "Belum waktunya. Tunggu sampai fase berikutnya dimulai.",
  TooLate: "Waktunya sudah lewat untuk langkah ini.",
  TransferShortfall: "Token yang masuk ke kontrak kurang dari yang seharusnya. Token ini tidak bisa dipakai.",
  WrongStatus: "Langkah ini tidak bisa dilakukan pada keadaan grup sekarang.",
};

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
  const nama = cariDiRantai(err, (e) => e.data?.errorName);
  if (nama && TERJEMAHAN_GALAT[nama]) return TERJEMAHAN_GALAT[nama]!;

  const bagian: string[] = [];
  cariDiRantai(err, (e) => {
    bagian.push([e.name, e.shortMessage, e.message].filter(Boolean).join(" "));
    return undefined;
  });
  const semua = bagian.join(" | ") || String(err);
  const teks = cariDiRantai(err, (e) => e.shortMessage ?? e.message) ?? String(err);

  if (cariDiRantai(err, (e) => (e.code === 4001 || e.name === "UserRejectedRequestError" ? "ya" : undefined)) || /user rejected|user denied|rejected the request/i.test(semua)) {
    return "Kamu membatalkan di dompet. Tidak ada yang dikirim.";
  }
  if (/ERC20InsufficientBalance/.test(semua)) return `Saldo ${simbolToken()} kurang.`;
  if (/ERC20InsufficientAllowance/.test(semua)) return `Izin ${simbolToken()} untuk Kocok kurang. Ulangi langkah izin.`;
  if (/insufficient funds/i.test(semua)) return "Saldo QIE untuk biaya transaksi kurang.";
  if (/chain mismatch|does not match the target chain|wrong network/i.test(semua)) return "Dompet berada di jaringan lain. Pindah ke jaringan QIE dulu.";
  if (/fetch failed|network|timeout|timed out|HttpRequestError/i.test(semua)) return "Jaringan sedang bermasalah. Coba lagi sebentar lagi.";
  return `Transaksi gagal: ${teks.split("\n")[0]!.slice(0, 160)}`;
}

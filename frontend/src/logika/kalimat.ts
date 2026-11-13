// Kalimat tentang uang yang harus mengikuti angka sebenarnya. Dipakai frontend dan bot Telegram (agent meng-import
// file ini langsung), jadi tanpa import paket apa pun (hanya file logika lain yang juga tanpa import paket).
import { dendaAntrean, kalimatPutaranDicatat } from "./bukubesar.ts";

export interface UangAnggota {
  won: boolean;
  withheld: bigint;
  collateral: bigint;
}

/**
 * Dari mana setoran yang terlewat diambil, dengan urutan yang sama seperti _settleDues di kontrak:
 * uang yang ditahan dulu, lalu jaminan. Kalau masih kurang, pemenang mendapat utang, sedangkan anggota yang
 * belum menang pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh).
 * Hasilnya tanpa huruf besar di depan dan tanpa titik, supaya bisa disambung ke kalimat lain.
 */
/** Keadaan grup untuk akibat antrean yang pasti (D6). Tanpa konteks, kalimatnya umum. */
export interface KonteksAntrean {
  ukuranGrup: number;
  belumMenang: number; // unwonActive
  antre: number; // deferredCount
  fmt: (jumlah: bigint) => string;
}

export function sumberSetoranTerlewat(m: UangAnggota, setoran: bigint, konteks?: KonteksAntrean): string {
  /** Akibat untuk anggota yang belum menang dan dananya tidak cukup, sama dengan _settleDues lalu _pickWinner.
   *  `awal` kosong kalau jaminan sudah habis: itu keadaan sekarang, disebut di depan oleh kalimatTidakSetor. */
  const antre = (awal?: string): string => {
    const di = (teks: string) => (awal ? `${awal}, ${teks}` : teks);
    const jadi = (teks: string) => (awal ? `${awal}, jadi ${teks}` : teks);
    if (!konteks) return jadi("kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)");
    const denda = konteks.fmt(dendaAntrean(1, setoran));
    if (konteks.antre >= Math.floor(konteks.ukuranGrup / 2)) {
      return awal
        ? di("dan antrean sudah penuh, jadi kamu dikeluarkan dari grup dan sisa jaminanmu masuk ke uang terkumpul putaran ini")
        : "kamu dikeluarkan dari grup karena antrean sudah penuh";
    }
    if (konteks.belumMenang === 1 && konteks.antre === 0) {
      return jadi(
        "kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum " +
          `dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean ${denda} untuk ` +
          "setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan",
      );
    }
    return jadi(
      "kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran " +
        `menjadi utang dan ada denda antrean ${denda} untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan`,
    );
  };
  if (m.withheld >= setoran) return "setoran diambil dari uangmu yang ditahan";

  const kurang = setoran - m.withheld;
  if (m.withheld === 0n && m.collateral === 0n) {
    return m.won ? "seluruh setoran jadi utangmu, dipotong dari hadiahmu" : antre();
  }
  const dari =
    m.withheld > 0n
      ? m.collateral > 0n
        ? "setoran diambil dari uangmu yang ditahan, kurangnya dari jaminanmu"
        : "setoran diambil dari uangmu yang ditahan"
      : "setoran diambil dari jaminanmu";
  if (m.collateral >= kurang) return dari;
  return m.won
    ? `${dari}, dan kekurangannya jadi utangmu`
    : antre(`${dari}, tapi tidak cukup`);
}

/**
 * Kalimat lengkap akibat tidak setor, dengan syarat di depan ("Kalau tidak menyetor", "Kalau belum setor sampai ...").
 * Dipakai tombol setor di aplikasi dan pengingat Telegram. Jaminan yang sudah habis adalah keadaan sekarang, bukan
 * akibat tidak setor, jadi disebut lebih dulu (temuan 3 uji C1): "Jaminanmu sudah habis. Kalau tidak menyetor, kamu
 * pindah ke antrean terakhir...".
 */
export function kalimatTidakSetor(m: UangAnggota, setoran: bigint, syarat: string, konteks?: KonteksAntrean): string {
  const habis = !m.won && m.withheld === 0n && m.collateral === 0n;
  return `${habis ? "Jaminanmu sudah habis. " : ""}${syarat}, ${sumberSetoranTerlewat(m, setoran, konteks)}.`;
}

/** Kalimat setelah menarik hadiah. Bagian yang ditahan hanya disebut kalau memang ada. */
export function akibatTarikHadiah(withheld: bigint): string {
  return withheld > 0n
    ? "Uang giliranmu pindah ke dompetmu. Bagian yang ditahan tetap menjamin setoranmu berikutnya."
    : "Uang giliranmu pindah ke dompetmu.";
}

/** Kalimat tombol Tarik semua sisa uang: hanya komponen yang tidak 0, misalnya "Hadiah yang belum ditarik pindah
 *  ke dompetmu." kalau jaminan dan uang ditahan sudah 0. */
export function akibatTarikSisa(m: { collateral: bigint; withheld: bigint; claimable: bigint }): string {
  const ada = [
    m.collateral > 0n ? "jaminan" : undefined,
    m.withheld > 0n ? "uang yang ditahan" : undefined,
    m.claimable > 0n ? "hadiah yang belum ditarik" : undefined,
  ].filter((x) => x !== undefined);
  const daftar = ada.length <= 2 ? ada.join(" dan ") : `${ada.slice(0, -1).join(", ")}, dan ${ada.at(-1)}`;
  return `${daftar.charAt(0).toUpperCase()}${daftar.slice(1)} pindah ke dompetmu.`;
}

/** Siapa yang ikut cara cadangan, sama dengan Kocok._collectCandidates(onlyRevealed = false). */
export const PESERTA_CADANGAN =
  "Yang ikut: semua yang belum dapat giliran dan tidak antre, termasuk yang tidak setor tapi setorannya tertutup jaminan.";

/** Benar di jaringan mana pun: di QIE testnet blockhash bernilai 0 sehingga hasilnya bisa dihitung sejak awal
 *  (docs/bukti-blockhash.md); di jaringan lain pemanggil kocok bisa memilih blok. */
export const CADANGAN_LEMAH = "Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok.";

export const TEKS_UNDIAN_CADANGAN = `Tidak ada yang membuka amplop. Undian memakai cara cadangan. ${PESERTA_CADANGAN} ${CADANGAN_LEMAH}`;

/**
 * Sepertiga terakhir waktu buka amplop, belum ada satu calon pun yang membuka, dan calonnya dua atau lebih (temuan 17):
 * ajakan membuka dengan alasan singkat. `bisaBuka` = yang membaca menyerahkan amplop dan belum membukanya.
 * Dipakai aplikasi dan pengingat Telegram.
 */
export function kalimatBelumAdaYangBuka(batas: string, bisaBuka: boolean): string {
  const cadangan = `Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. ${CADANGAN_LEMAH}`;
  return bisaBuka
    ? `Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum ${batas} supaya undian benar-benar acak. ${cadangan}`
    : `Belum ada satu pun yang membuka amplop. ${cadangan} Cukup satu orang membuka amplop supaya undian benar-benar acak.`;
}

/** Fase buka, belum ada yang membuka amplop: kalimat cara cadangan dan ajakan membuka. */
export const TEKS_CADANGAN_BELUM_BUKA =
  `Kalau sampai batas tidak ada yang membuka amplop, undian memakai cara cadangan. ${PESERTA_CADANGAN} ${CADANGAN_LEMAH} ` +
  "Cukup satu orang membuka amplop supaya undian benar-benar acak.";

/** Setoran yang diambil otomatis saat kocok (event DueCovered). */
export interface Potongan {
  putaran: number;
  dariDitahan: bigint;
  dariJaminan: bigint;
  /** Anggota ini menang di putaran yang sama (lewat antrean): kekurangannya tidak menjadi utang, kontrak
   *  hanya membuat pot putaran itu lebih kecil (_recordShortfalls melewati pemenang). */
  menangPutaranIni?: boolean;
  /** Anggota ini sudah menang di putaran sebelumnya, jadi punya uang ditahan. Yang belum pernah menang hanya punya
   *  jaminan, jadi uang ditahan tidak disebut (temuan 9 uji testnet grup 3). */
  pernahMenang?: boolean;
  /** Anggota ini sudah antre sebelum putaran itu. */
  sudahAntre?: boolean;
}

/** Versi pendek untuk banner paling atas layar grup; rinciannya di bagian "Setoran yang diambil otomatis"
 *  (temuan 2 uji testnet grup 3: kalimat lengkap tidak perlu tampil dua kali). */
export function kalimatPotonganPendek(p: Potongan): string {
  const awal =
    p.dariDitahan + p.dariJaminan > 0n
      ? `Kamu belum setor di putaran ${p.putaran}, jadi setoranmu diambil otomatis saat kocok.`
      : `Kamu belum setor di putaran ${p.putaran}, dan tidak ada ${p.pernahMenang ? "uang ditahan atau jaminan" : "jaminan"} yang bisa diambil saat kocok.`;
  return `${awal} Rinciannya di bagian "Setoran yang diambil otomatis".`;
}

/**
 * Pemberitahuan untuk anggota yang setorannya diambil saat kocok karena belum setor: berapa, dari mana, kekurangan
 * yang menjadi utang, dan sisa jaminannya. Diawali huruf kecil supaya bisa disambung ("Kocok grup #1: ...").
 * `fmt` memformat jumlah token (frontend dan agent punya format sendiri, file ini tanpa import).
 */
export function kalimatPotongan(
  p: Potongan,
  setoran: bigint,
  sisa: { jaminan: bigint; ditahan: bigint } | undefined,
  fmt: (jumlah: bigint) => string,
): string {
  const diambil = p.dariDitahan + p.dariJaminan;
  const kurang = setoran > diambil ? setoran - diambil : 0n;
  const sumber = [
    p.dariDitahan > 0n ? { jumlah: p.dariDitahan, dari: "dari uangmu yang ditahan" } : undefined,
    p.dariJaminan > 0n ? { jumlah: p.dariJaminan, dari: "dari jaminanmu" } : undefined,
  ].filter((x) => x !== undefined);

  const akibatKurang = (apa: string) =>
    p.menangPutaranIni
      ? `Karena kamu pemenang putaran ini, ${apa} tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu.`
      : `${apa.charAt(0).toUpperCase()}${apa.slice(1)} menjadi utangmu, dipotong dari hadiahmu.`;
  let teks: string;
  if (sumber.length === 0) {
    teks =
      `kamu belum setor di putaran ${p.putaran}, dan ${p.pernahMenang ? "jaminan serta uang ditahanmu" : "jaminanmu"} sudah habis. ` +
      akibatKurang(`setoran ${fmt(setoran)}`);
  } else if (kurang === 0n && sumber.length === 1) {
    teks = `kamu belum setor di putaran ${p.putaran}, jadi setoran ${fmt(setoran)} diambil ${sumber[0]!.dari}.`;
  } else {
    const rincian = sumber.map((s) => `${fmt(s.jumlah)} ${s.dari}`).join(" dan ");
    teks =
      kurang === 0n
        ? `kamu belum setor di putaran ${p.putaran}, jadi setoran ${fmt(setoran)} diambil ${rincian}.`
        : `kamu belum setor di putaran ${p.putaran}, jadi dari setoran ${fmt(setoran)} diambil ${rincian}. ` +
          akibatKurang(`kurangnya ${fmt(kurang)}`);
  }
  // belum antre dan setorannya ditutup jaminan: putaran ini ikut dihitung kalau nanti masuk antrean (temuan 12)
  // uang ditahan hanya dimiliki pemenang lama, jadi potongan dari uang ditahan juga berarti bukan calon antrean
  const dicatat = kurang === 0n && p.dariJaminan > 0n && p.dariDitahan === 0n && !p.pernahMenang && !p.menangPutaranIni && !p.sudahAntre;
  const sebutDitahan = !!sisa && (p.dariDitahan > 0n || sisa.ditahan > 0n);
  if (dicatat && sisa?.jaminan === 0n && !sebutDitahan) {
    // jaminan tepat habis (misalnya Uji 2 grup 3 putaran 1): kalimat jaminan habis menggantikan "Sisa jaminanmu 0"
    return `${teks} ${kalimatPutaranDicatat(setoran, fmt, 0n)}`;
  }
  if (sisa) teks += ` Sisa jaminanmu sekarang ${fmt(sisa.jaminan)}${sebutDitahan ? `, uang ditahan ${fmt(sisa.ditahan)}` : ""}.`;
  if (dicatat) teks += ` ${kalimatPutaranDicatat(setoran, fmt)}`;
  return teks;
}

// Kalimat tentang uang yang harus mengikuti angka sebenarnya. Dipakai frontend dan bot Telegram (agent meng-import
// file ini langsung), jadi tanpa import paket apa pun (hanya file logika lain dan kamus, yang juga tanpa import
// paket). Teksnya dari kamus bahasa aktif (src/bahasa/); bot tidak pernah mengganti bahasa, jadi tetap Indonesia.
import { kamus } from "../bahasa/index.ts";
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
  const k = kamus().kalimat;
  const antre = (awal?: string): string => {
    const di = (teks: string) => (awal ? k.sambung(awal, teks) : teks);
    const jadi = (teks: string) => (awal ? k.sambungJadi(awal, teks) : teks);
    if (!konteks) return jadi(k.antreUmum);
    const denda = konteks.fmt(dendaAntrean(1, setoran));
    if (konteks.antre >= Math.floor(konteks.ukuranGrup / 2)) {
      return awal ? di(k.antrePenuhSisa) : k.antrePenuh;
    }
    if (konteks.belumMenang === 1 && konteks.antre === 0) return jadi(k.antreSatu(denda));
    return jadi(k.antreBiasa(denda));
  };
  if (m.withheld >= setoran) return k.dariDitahan;

  const kurang = setoran - m.withheld;
  if (m.withheld === 0n && m.collateral === 0n) {
    return m.won ? k.utangSemua : antre();
  }
  const dari = m.withheld > 0n ? (m.collateral > 0n ? k.dariDitahanJaminan : k.dariDitahan) : k.dariJaminan;
  if (m.collateral >= kurang) return dari;
  return m.won ? k.kurangJadiUtang(dari) : antre(k.tidakCukup(dari));
}

/**
 * Kalimat lengkap akibat tidak setor, dengan syarat di depan ("Kalau tidak menyetor", "Kalau belum setor sampai ...").
 * Dipakai tombol setor di aplikasi dan pengingat Telegram. Jaminan yang sudah habis adalah keadaan sekarang, bukan
 * akibat tidak setor, jadi disebut lebih dulu (temuan 3 uji C1): "Jaminanmu sudah habis. Kalau tidak menyetor, kamu
 * pindah ke antrean terakhir...".
 */
export function kalimatTidakSetor(m: UangAnggota, setoran: bigint, syarat: string, konteks?: KonteksAntrean): string {
  const habis = !m.won && m.withheld === 0n && m.collateral === 0n;
  const k = kamus().kalimat;
  return k.tidakSetor(habis ? k.jaminanHabis : "", syarat, sumberSetoranTerlewat(m, setoran, konteks));
}

/** Kalimat setelah menarik hadiah. Bagian yang ditahan hanya disebut kalau memang ada. */
export function akibatTarikHadiah(withheld: bigint): string {
  const k = kamus().kalimat;
  return withheld > 0n ? k.tarikHadiahDitahan : k.tarikHadiah;
}

/** Kalimat tombol Tarik semua sisa uang: hanya komponen yang tidak 0, misalnya "Hadiah yang belum ditarik pindah
 *  ke dompetmu." kalau jaminan dan uang ditahan sudah 0. */
export function akibatTarikSisa(m: { collateral: bigint; withheld: bigint; claimable: bigint }): string {
  const k = kamus();
  const ada = [
    m.collateral > 0n ? k.kalimat.sisaJaminan : undefined,
    m.withheld > 0n ? k.kalimat.sisaDitahan : undefined,
    m.claimable > 0n ? k.kalimat.sisaHadiah : undefined,
  ].filter((x) => x !== undefined);
  return k.kalimat.pindahKeDompet(k.daftar(ada));
}

// Konstanta di bawah adalah versi bahasa Indonesia (dipakai tes dan bot). Layar memakai fungsi teks...() yang
// mengikuti bahasa aktif.

/** Siapa yang ikut cara cadangan, sama dengan Kocok._collectCandidates(onlyRevealed = false). */
export const PESERTA_CADANGAN = kamus("id").kalimat.pesertaCadangan;

/** Benar di jaringan mana pun: di QIE testnet blockhash bernilai 0 sehingga hasilnya bisa dihitung sejak awal
 *  (docs/bukti-blockhash.md); di jaringan lain pemanggil kocok bisa memilih blok. */
export const CADANGAN_LEMAH = kamus("id").kalimat.cadanganLemah;

export const TEKS_UNDIAN_CADANGAN = kamus("id").kalimat.undianCadangan(PESERTA_CADANGAN, CADANGAN_LEMAH);

/** CADANGAN_LEMAH dalam bahasa aktif. */
export function teksCadanganLemah(): string {
  return kamus().kalimat.cadanganLemah;
}

/** TEKS_UNDIAN_CADANGAN dalam bahasa aktif. */
export function teksUndianCadangan(): string {
  const k = kamus().kalimat;
  return k.undianCadangan(k.pesertaCadangan, k.cadanganLemah);
}

/** TEKS_CADANGAN_BELUM_BUKA dalam bahasa aktif. */
export function teksCadanganBelumBuka(): string {
  const k = kamus().kalimat;
  return k.cadanganBelumBuka(k.pesertaCadangan, k.cadanganLemah);
}

/**
 * Sepertiga terakhir waktu buka amplop, belum ada satu calon pun yang membuka, dan calonnya dua atau lebih (temuan 17):
 * ajakan membuka dengan alasan singkat. `bisaBuka` = yang membaca menyerahkan amplop dan belum membukanya.
 * Dipakai aplikasi dan pengingat Telegram.
 */
export function kalimatBelumAdaYangBuka(batas: string, bisaBuka: boolean): string {
  const k = kamus().kalimat;
  return k.belumAdaYangBuka(batas, bisaBuka, k.cadanganLemah);
}

/** Fase buka, belum ada yang membuka amplop: kalimat cara cadangan dan ajakan membuka. */
export const TEKS_CADANGAN_BELUM_BUKA = kamus("id").kalimat.cadanganBelumBuka(PESERTA_CADANGAN, CADANGAN_LEMAH);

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
  return kamus().kalimat.potonganPendek(p.putaran, p.dariDitahan + p.dariJaminan > 0n, !!p.pernahMenang);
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
  const k = kamus().kalimat;
  const diambil = p.dariDitahan + p.dariJaminan;
  const kurang = setoran > diambil ? setoran - diambil : 0n;
  const sumber = [
    p.dariDitahan > 0n ? { jumlah: p.dariDitahan, dari: k.potonganDariDitahan } : undefined,
    p.dariJaminan > 0n ? { jumlah: p.dariJaminan, dari: k.potonganDariJaminan } : undefined,
  ].filter((x) => x !== undefined);

  const akibatKurang = (apa: string) => (p.menangPutaranIni ? k.potonganMenang(apa) : k.potonganUtang(apa));
  let teks: string;
  if (sumber.length === 0) {
    teks = k.potonganHabis(p.putaran, !!p.pernahMenang, akibatKurang(k.potonganSetoran(fmt(setoran))));
  } else if (kurang === 0n && sumber.length === 1) {
    teks = k.potonganSatu(p.putaran, fmt(setoran), sumber[0]!.dari);
  } else {
    const rincian = k.potonganGabung(sumber.map((s) => k.potonganBagian(fmt(s.jumlah), s.dari)));
    teks =
      kurang === 0n
        ? k.potonganLunas(p.putaran, fmt(setoran), rincian)
        : k.potonganKurang(p.putaran, fmt(setoran), rincian, akibatKurang(k.potonganKurangnya(fmt(kurang))));
  }
  // belum antre dan setorannya ditutup jaminan: putaran ini ikut dihitung kalau nanti masuk antrean (temuan 12)
  // uang ditahan hanya dimiliki pemenang lama, jadi potongan dari uang ditahan juga berarti bukan calon antrean
  const dicatat = kurang === 0n && p.dariJaminan > 0n && p.dariDitahan === 0n && !p.pernahMenang && !p.menangPutaranIni && !p.sudahAntre;
  const sebutDitahan = !!sisa && (p.dariDitahan > 0n || sisa.ditahan > 0n);
  if (dicatat && sisa?.jaminan === 0n && !sebutDitahan) {
    // jaminan tepat habis (misalnya Uji 2 grup 3 putaran 1): kalimat jaminan habis menggantikan "Sisa jaminanmu 0"
    return `${teks} ${kalimatPutaranDicatat(setoran, fmt, 0n)}`;
  }
  if (sisa) teks += k.potonganSisa(fmt(sisa.jaminan), sebutDitahan ? fmt(sisa.ditahan) : undefined);
  if (dicatat) teks += ` ${kalimatPutaranDicatat(setoran, fmt)}`;
  return teks;
}

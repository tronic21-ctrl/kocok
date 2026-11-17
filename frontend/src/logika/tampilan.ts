// Status setiap anggota untuk daftar. Status tidak pernah dibedakan lewat warna saja:
// yang perlu perhatian selalu diawali "!", dan semua status punya teks.
import { faseGrup, jumlahCalon, wouldBeFined, type Fase } from "./aturan.ts";
import { calonSaatKocok, ramalanKocok, type Ramalan } from "./ramalan.ts";
import { akibatTidakSetorAntre, dendaAntrean, kalimatPutaranDicatat } from "./bukubesar.ts";
import { qusdc, witPendek } from "./format.ts";
import { kalimatBelumAdaYangBuka } from "./kalimat.ts";
import type { Anggota, Grup, Undian } from "./tipe.ts";

export type JenisStatus = "baik" | "perhatian" | "biasa";

export interface StatusAnggota {
  teks: string;
  jenis: JenisStatus;
}

const perhatian = (teks: string): StatusAnggota => ({ teks: `! ${teks}`, jenis: "perhatian" });
const baik = (teks: string): StatusAnggota => ({ teks, jenis: "baik" });
const biasa = (teks: string): StatusAnggota => ({ teks, jenis: "biasa" });

/** Awal sepertiga terakhir fase setor, saat pengingat kedua Telegram dikirim. */
function mulaiSepertigaAkhir(g: Grup): bigint {
  const period = g.period ?? 0n;
  return g.contributeDeadline - period + (period * 2n) / 3n;
}

/** Calon undian biasa: belum menang, tidak dikeluarkan, tidak antre. Sama dengan _collectCandidates di kontrak. */
function calon(m: Anggota): boolean {
  return !m.won && !m.expelled && m.deferredRound === 0;
}

export { ramalanKocok, type Ramalan } from "./ramalan.ts";

/** true kalau undian putaran ini akan memakai cara cadangan (blockhash): waktu buka sudah habis, masih ada calon
 *  sesudah kocok menutup setoran (D5), dan tidak ada calon yang membuka amplop. Kalau tidak ada calon tersisa,
 *  pemenangnya dari antrean, bukan undian cadangan. */
export function undianCadangan(g: Grup, anggota: Anggota[], fase: Fase): boolean {
  if (fase !== "siap-dikocok") return false;
  const ramalan = ramalanKocok(g, anggota);
  const tersisa = anggota.filter((m, i) => calon(m) && ramalan[i] === "aman");
  return tersisa.length > 0 && !tersisa.some((m) => m.revealedRound === g.round);
}

/** Ramalan kocok untuk setiap anggota (urutan kontrak) di fase buka dan siap-dikocok, termasuk siapa yang menang
 *  lewat antrean kalau tidak ada calon tersisa. Di fase lain semuanya "aman". */
export function ramalanLengkap(g: Grup, anggota: Anggota[], fase: Fase): Ramalan[] {
  const ramalan = fase === "buka" || fase === "siap-dikocok" ? ramalanKocok(g, anggota) : anggota.map((): Ramalan => "aman");
  // _nextInQueue: kalau tidak ada calon tersisa, yang paling dulu antre menang; kalau sama, urutan bergabung (urutan
  // g.members). Yang baru masuk antrean di kocok ini (ramalan "antre") dihitung antre sejak putaran ini, jadi baru
  // menang kalau tidak ada yang sudah antre lebih dulu. Labelnya beda: ia masuk antrean dulu, baru dapat giliran (D5).
  if ((fase === "buka" || fase === "siap-dikocok") && !anggota.some((m, i) => calon(m) && ramalan[i] === "aman")) {
    let terpilih = -1;
    let paling = Infinity;
    anggota.forEach((m, i) => {
      if (m.won || m.expelled) return;
      const sejak = m.deferredRound || (ramalan[i] === "antre" ? g.round : 0);
      if (sejak && sejak < paling) {
        paling = sejak;
        terpilih = i;
      }
    });
    if (terpilih >= 0) ramalan[terpilih] = ramalan[terpilih] === "antre" ? "antre-lalu-menang" : "menang-antrean";
  }
  return ramalan;
}

/** Undian putaran ini sebelum kocok: undian biasa, satu calon tersisa (pasti miliknya), atau tanpa undian karena
 *  tidak ada calon tersisa sesudah kocok menutup setoran (pemenang dari antrean). Hanya fase buka dan siap-dikocok. */
export type JenisUndian = { jenis: "undian" } | { jenis: "tunggal"; calon: number } | { jenis: "antrean"; pemenang: number };

export function jenisUndian(g: Grup, anggota: Anggota[], fase: Fase): JenisUndian | undefined {
  if (fase !== "buka" && fase !== "siap-dikocok") return undefined;
  const ramalan = ramalanLengkap(g, anggota, fase);
  const tersisa = anggota.map((m, i) => (calon(m) && ramalan[i] === "aman" ? i : -1)).filter((i) => i >= 0);
  if (tersisa.length === 1) return { jenis: "tunggal", calon: tersisa[0]! };
  if (tersisa.length > 0) return { jenis: "undian" };
  return { jenis: "antrean", pemenang: ramalan.findIndex((r) => r === "menang-antrean" || r === "antre-lalu-menang") };
}

/** Satu calon: tidak ada yang diacak, jadi giliran itu pasti miliknya (temuan 5 uji C1). `nama` undefined = kamu. */
export function kalimatCalonTunggal(nama: string | undefined, putaran?: number): string {
  const giliran = putaran ? `giliran putaran ${putaran}` : "giliran ini";
  return nama ? `${nama} satu-satunya calon, jadi ${giliran} pasti miliknya.` : `Kamu satu-satunya calon, jadi ${giliran} pasti milikmu.`;
}

/** Tidak ada calon tersisa sesudah kocok menutup setoran: tidak ada undian, giliran milik yang paling dulu antre
 *  (temuan 6 uji C1). `nama` undefined = kamu, null = tidak ada pemenang dari antrean. */
export function kalimatTanpaUndian(putaran: number, nama: string | undefined | null): string {
  const awal = "Tidak ada undian di putaran ini.";
  if (nama === null) return awal;
  return `${awal} Giliran putaran ${putaran} ${nama === undefined ? "milikmu" : `milik ${nama}`} lewat antrean.`;
}

/**
 * true kalau undian terakhir memakai cara cadangan dengan satu calon saja. Calon saat itu dihitung dari keadaan
 * sesudah kocok: belum menang sebelum putaran itu, tidak dikeluarkan, dan tidak antre sampai putaran itu (yang masuk
 * antrean di kocok itu sudah bukan calon). Hanya untuk undian terbaru, supaya keadaan sesudahnya tidak ikut terhitung.
 */
export function satuCalonDiUndian(u: Undian, g: Grup, anggota: Anggota[]): boolean {
  const terbaru = g.status === 3 ? g.round === u.putaran : g.round === u.putaran + 1;
  if (!u.cadangan || !terbaru) return false;
  const calonSaatItu = anggota.filter(
    (m) => !m.expelled && (!m.won || m.wonRound >= u.putaran) && (m.deferredRound === 0 || m.deferredRound > u.putaran),
  );
  return calonSaatItu.length === 1;
}

/** Status semua anggota untuk daftar di layar grup, dengan ramalan kocok dan undian cadangan (D5). */
export function statusDaftarSemua(g: Grup, anggota: Anggota[], fase: Fase, sekarang?: bigint): StatusAnggota[] {
  const ramalan = ramalanLengkap(g, anggota, fase);
  const cadangan = undianCadangan(g, anggota, fase);
  const calonKocok = calonSaatKocok(g, anggota);
  return anggota.map((m, i) => statusAnggota(g, m, fase, cadangan, sekarang, ramalan[i], calonKocok));
}

export interface PeringatanBelumSetor {
  teks: string;
  /** Jaminan dan uang ditahan sesudah kocok menurut _settleDues, untuk diperiksa simulasi. */
  sisa: { jaminan: bigint; ditahan: bigint };
}

/**
 * Untuk anggota yang tidak setor, SEBELUM kocok (fase buka dan siap-dikocok): berapa setoran yang akan diambil, dari
 * mana, sisanya, dan akibatnya pada undian, sama dengan _settleDues lalu _pickWinner di kontrak (temuan 1 uji C1).
 * Undian cadangan memakai semua calon, termasuk yang tidak setor, jadi "tidak ikut undian" hanya pasti kalau sudah
 * ada calon yang membuka amplop.
 */
export function peringatanBelumSetor(g: Grup, anggota: Anggota[], alamat: string, fase: Fase): PeringatanBelumSetor | undefined {
  if (fase !== "buka" && fase !== "siap-dikocok") return undefined;
  const i = anggota.findIndex((x) => x.address.toLowerCase() === alamat.toLowerCase());
  const m = anggota[i];
  if (!m || m.expelled || m.lastPaidRound === g.round) return undefined;
  const ramalan = ramalanLengkap(g, anggota, fase)[i]!;
  const c = g.contribution;
  const n = g.round;
  // _settleDues: uang ditahan dulu, lalu jaminan
  const dariDitahan = m.withheld < c ? m.withheld : c;
  const due = c - dariDitahan;
  const dariJaminan = m.collateral < due ? m.collateral : due;
  const kurang = due - dariJaminan;
  const sisa = { jaminan: m.collateral - dariJaminan, ditahan: m.withheld - dariDitahan };
  const denda = qusdc(dendaAntrean(1, c));

  const sumber = [
    dariDitahan > 0n ? { jumlah: dariDitahan, dari: "uang ditahanmu", sisa: sisa.ditahan, nama: "uang ditahan" } : undefined,
    dariJaminan > 0n ? { jumlah: dariJaminan, dari: "jaminanmu", sisa: sisa.jaminan, nama: "jaminan" } : undefined,
  ].filter((x) => x !== undefined);
  const sisaTeks =
    sumber.length === 1 ? `(sisa ${qusdc(sumber[0]!.sisa)})` : `(sisa ${sumber.map((s) => `${s.nama} ${qusdc(s.sisa)}`).join(", ")})`;
  /** "setoran 100 akan diambil dari jaminanmu (sisa 0)", atau "dari setoran 100 akan diambil 40 dari jaminanmu (sisa 0)". */
  const ambil = (): string => {
    const rincian = sumber.map((s) => `${qusdc(s.jumlah)} dari ${s.dari}`).join(" dan ");
    if (kurang > 0n) return `dari setoran ${qusdc(c)} akan diambil ${rincian} ${sisaTeks}`;
    return sumber.length === 1
      ? `setoran ${qusdc(c)} akan diambil dari ${sumber[0]!.dari} ${sisaTeks}`
      : `setoran ${qusdc(c)} akan diambil ${rincian} ${sisaTeks}`;
  };
  const teks = (t: string): PeringatanBelumSetor => ({ teks: t, sisa });

  // pemenang lama: tidak ikut undian lagi, kekurangannya menjadi utang
  if (m.won) {
    if (sumber.length === 0) return teks(`Kamu tidak setor di putaran ${n}. Saat kocok, setoran ${qusdc(c)} menjadi utangmu, karena uang ditahan dan jaminanmu sudah habis.`);
    return teks(`Kamu tidak setor di putaran ${n}. Saat kocok, ${ambil()}${kurang > 0n ? `, dan kurangnya ${qusdc(kurang)} menjadi utangmu.` : "."}`);
  }

  // sudah antre: tidak ikut undian, kekurangannya menjadi utang dan denda antrean bertambah satu putaran
  if (m.deferredRound !== 0) {
    const dendaNaik = due > 0n ? ` dan denda antrean bertambah ${denda}` : "";
    if (ramalan === "menang-antrean") {
      return teks(
        `Kamu sedang antre dan tidak setor di putaran ${n}. Saat kocok, kamu tetap dapat giliran putaran ini lewat antrean` +
          (sumber.length ? `, ${ambil()}` : "") +
          (kurang > 0n ? `, tetapi kurangnya setoran ${qusdc(kurang)} membuat uang yang kamu terima lebih kecil` : "") +
          `${dendaNaik ? `,${dendaNaik}` : ""}.`,
      );
    }
    if (sumber.length === 0) return teks(`Kamu sedang antre dan tidak setor di putaran ${n}. Saat kocok, ${akibatTidakSetorAntre(c, qusdc)}.`);
    return teks(
      `Kamu sedang antre dan tidak setor di putaran ${n}. Saat kocok, ${ambil()}` +
        (kurang > 0n ? `, kurangnya ${qusdc(kurang)} menjadi utangmu,` : ",") +
        `${dendaNaik || " tanpa tambahan utang"}.`,
    );
  }

  // calon yang dananya tidak cukup: masuk antrean, atau dikeluarkan kalau antrean penuh
  if (ramalan === "keluar") {
    const hangus = dariDitahan + dariJaminan;
    return teks(
      `Kamu tidak setor di putaran ${n} dan jaminanmu tidak cukup, sementara antrean sudah penuh. Saat kocok, kamu dikeluarkan dari grup` +
        (hangus > 0n ? ` dan sisa jaminanmu ${qusdc(hangus)} masuk ke uang terkumpul putaran ini.` : "."),
    );
  }
  if (ramalan === "antre" || ramalan === "antre-lalu-menang") {
    const awal = `Kamu tidak setor di putaran ${n} dan jaminanmu ${sumber.length === 0 ? "sudah habis" : "tidak cukup"}. Saat kocok, `;
    if (ramalan === "antre-lalu-menang") {
      return teks(
        awal +
          (sumber.length ? `${ambil()}, ` : "") +
          `kamu masuk antrean, lalu tetap dapat giliran putaran ini karena tidak ada calon lain. Kurangnya setoran ${qusdc(kurang)} ` +
          `membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean ${denda} untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.`,
      );
    }
    return teks(
      awal +
        (sumber.length ? `${ambil()}, kurangnya ${qusdc(kurang)} menjadi utangmu` : `setoran ${qusdc(c)} menjadi utangmu`) +
        `, dan kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean ${denda} untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.`,
    );
  }

  // calon yang setorannya tertutup jaminan: tidak ikut undian biasa, tetapi tetap ikut undian cadangan
  const calonLain = anggota.filter((x, j) => j !== i && calon(x) && ramalanKocok(g, anggota)[j] === "aman");
  // putaran yang ditutup jaminan ikut dihitung kalau nanti masuk antrean (temuan 12 uji testnet grup 3)
  const akhir = ` Saat kocok, ${ambil()}. ${kalimatPutaranDicatat(c, qusdc, sisa.jaminan, "sebelum-kocok")}`;
  // calon tunggal menang putaran ini, jadi tidak akan masuk antrean: tanpa kalimat denda antrean
  if (calonLain.length === 0) return teks(`Kamu tidak setor di putaran ${n}. Saat kocok, ${ambil()}. Kamu tetap dapat giliran putaran ini karena kamu satu-satunya calon.`);
  if (calonLain.some((x) => x.revealedRound === g.round)) return teks(`Kamu tidak setor di putaran ${n}, jadi tidak ikut undian.${akhir}`);
  if (fase === "buka") return teks(`Kamu tidak setor di putaran ${n}, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop.${akhir}`);
  return teks(`Kamu tidak setor di putaran ${n}, tetapi tidak ada yang membuka amplop, jadi kamu tetap ikut undian cadangan.${akhir}`);
}

/** Status satu anggota untuk daftar di layar grup, termasuk nomor putaran giliran dan undian cadangan
 *  (kalau tidak ada yang membuka amplop, semua calon ikut, jadi tidak ada yang ditandai "Tidak ikut undian"). */
export function statusAnggota(
  g: Grup,
  m: Anggota,
  fase: Fase,
  cadangan = false,
  sekarang?: bigint,
  ramalan: Ramalan = "aman",
  calonKocok = jumlahCalon(g), // calonSaatKocok kalau daftar anggota lengkap tersedia
): StatusAnggota {
  if (m.expelled) return perhatian("Dikeluarkan");
  if (fase === "menunggu-anggota") return biasa("Sudah gabung");
  if (fase === "setor") {
    // pemenang lama tetap wajib setor, jadi status setornya harus terlihat, ditambah putaran gilirannya
    const giliran = m.won ? ` (giliran putaran ${m.wonRound})` : "";
    if (m.lastPaidRound === g.round) return baik(`Sudah setor${giliran}`);
    if (m.deferredRound !== 0) return perhatian("Antre, belum setor");
    // tanpa "!" sampai sepertiga terakhir fase setor (saat pengingat kedua Telegram dikirim), untuk semua anggota yang
    // belum setor, termasuk pemenang (temuan 9 uji C1, keputusan Riko). Yang antre sudah bertanda "!" di atas.
    const tenang = sekarang !== undefined && !!g.period && sekarang < mulaiSepertigaAkhir(g);
    if (tenang) return biasa(`Belum setor${giliran}`);
    return perhatian(`Belum setor${giliran}`);
  }
  if (m.won) return biasa(`Sudah dapat giliran (putaran ${m.wonRound})`);
  if (fase === "selesai") return biasa("Selesai");
  if (ramalan === "menang-antrean") {
    return biasa("Dapat giliran putaran ini lewat antrean");
  }
  if (ramalan === "antre-lalu-menang") return biasa("Masuk antrean saat kocok, lalu dapat giliran putaran ini");
  // kocok lebih dulu menutup setoran yang terlewat: yang jaminannya tidak cukup masuk antrean atau dikeluarkan (D5)
  if (ramalan === "antre") return perhatian("Masuk antrean saat kocok (jaminan tidak cukup)");
  if (ramalan === "keluar") return perhatian("Dikeluarkan saat kocok (antrean penuh)");
  if (cadangan && calon(m)) return biasa("Ikut undian cadangan");
  if (fase === "buka") {
    if (m.deferredRound !== 0) return perhatian("Antre");
    if (m.revealedRound === g.round) return baik("Sudah buka");
    if (wouldBeFined(m, g.round)) return calonKocok <= 1 ? biasa("Belum buka (tidak wajib)") : perhatian("Belum buka");
    // calon yang tidak setor dan setorannya tertutup jaminan (ramalan "aman"; calon belum pernah menang, jadi uang
    // ditahannya 0). Tidak disebut "tidak ikut undian": kalau tidak ada yang membuka, ia ikut undian cadangan.
    return perhatian("Tidak setor, setoran diambil dari jaminan saat kocok");
  }
  // siap-dikocok, undian biasa
  if (m.deferredRound !== 0) return perhatian("Antre, belum dapat giliran putaran ini");
  if (m.revealedRound === g.round) return baik("Ikut undian");
  return perhatian("Tidak ikut undian");
}

/**
 * Peringatan di aplikasi saat sepertiga terakhir waktu buka amplop, belum ada satu calon pun yang membuka, dan calonnya
 * dua atau lebih sesudah kocok menutup setoran (temuan 17 uji testnet grup 3). Awal sepertiga terakhir sama dengan
 * pengingat kedua Telegram (slotFor di agent). undefined = tidak perlu peringatan.
 */
export function peringatanBelumAdaYangBuka(g: Grup, anggota: Anggota[], fase: Fase, sekarang: bigint, saya?: Anggota): string | undefined {
  if (fase !== "buka") return undefined;
  if (sekarang < g.revealDeadline - (g.revealDeadline - g.contributeDeadline) / 3n) return undefined;
  if (jenisUndian(g, anggota, fase)?.jenis !== "undian") return undefined;
  if (anggota.some((m) => calon(m) && m.revealedRound === g.round)) return undefined;
  return kalimatBelumAdaYangBuka(witPendek(g.revealDeadline), !!saya && wouldBeFined(saya, g.round));
}

/** Status sepanjang ini (karakter, termasuk "! ") masih muat di kanan baris anggota pada layar 360 px bersama nama
 *  dan alamat pendek. Yang lebih panjang turun ke baris kedua di bawah nama (temuan 1 uji testnet grup 3). */
export const STATUS_PENDEK_MAKS = 14;

export function statusDiBawah(teks: string): boolean {
  return teks.length > STATUS_PENDEK_MAKS;
}

/** true kalau pemenang undian ini dapat giliran lewat antrean. Anggota yang antre tidak ikut undian biasa maupun
 *  cara cadangan, jadi ia hanya bisa menang lewat antrean (Kocok._nextInQueue), dan kontrak tidak pernah menghapus
 *  deferredRound. */
export function menangLewatAntrean(u: Undian, anggota: Anggota[]): boolean {
  const m = anggota.find((x) => x.address.toLowerCase() === u.pemenang.toLowerCase());
  return !!m && m.won && m.wonRound === u.putaran && m.deferredRound !== 0;
}

/** Judul daftar saat fase buka: "3 dari 4 sudah buka". Penyebutnya hanya yang ikut undian putaran ini,
 *  jadi anggota yang sudah dapat giliran atau antre tidak ditunggu. */
export function ringkasanBuka(g: Grup, anggota: Anggota[]) {
  const ikut = anggota.filter((m) => !m.won && !m.expelled && m.deferredRound === 0 && m.commitRound === g.round);
  const sudah = ikut.filter((m) => m.revealedRound === g.round).length;
  return { sudah, total: ikut.length, judul: `${sudah} dari ${ikut.length} sudah buka` };
}

/** Urutan daftar: "Kamu" selalu paling atas, sisanya mengikuti urutan bergabung. */
export function urutkanAnggota<T extends { address: string }>(daftar: T[], akun: string | undefined): T[] {
  if (!akun) return daftar;
  const a = akun.toLowerCase();
  return [...daftar.filter((m) => m.address.toLowerCase() === a), ...daftar.filter((m) => m.address.toLowerCase() !== a)];
}

export { faseGrup };

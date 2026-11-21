// Aturan tampilan: fase grup, tombol mana yang muncul, dan pemeriksaan form buat grup.
// Semuanya fungsi murni supaya bisa dites tanpa browser dan tanpa chain. Teksnya dari kamus bahasa aktif.
import { kamus } from "../bahasa/index.ts";
import { durasi, persen, qusdc, qusdcLengkap, simbolToken, witPendek } from "./format.ts";
import { akibatTarikHadiah, akibatTarikSisa, kalimatTidakSetor, type Potongan } from "./kalimat.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "./tipe.ts";
import { akibatTidakSetorAntre, kalimatPutaranDicatat, kalimatRincian, type BukuBesar } from "./bukubesar.ts";
import { bisaDitarik, kalimatTertunda } from "./uang.ts";
import { calonSaatKocok } from "./ramalan.ts";

export const BPS = 10_000;
export const MAX_FEE_BPS = 200;
export const MAX_PHASE = 90n * 86_400n;
export const SEHARI = 86_400n;

export type Fase = "menunggu-anggota" | "setor" | "buka" | "siap-dikocok" | "selesai";

export function faseGrup(g: Grup, sekarang: bigint): Fase {
  if (g.status === STATUS.Open) return "menunggu-anggota";
  if (g.status === STATUS.Completed) return "selesai";
  if (sekarang <= g.contributeDeadline) return "setor";
  if (sekarang <= g.revealDeadline) return "buka";
  return "siap-dikocok";
}

/** Sama persis dengan _findNonRevealers di kontrak: anggota yang menyerahkan amplop putaran ini tapi belum membukanya. */
export function wouldBeFined(m: Anggota, round: number): boolean {
  return !m.won && !m.expelled && m.deferredRound === 0 && m.commitRound === round && m.revealedRound !== round;
}

export type JenisAksi = "gabung" | "keluar" | "setor" | "buka" | "kocok" | "tarik-hadiah" | "tarik-sisa";

export interface Aksi {
  jenis: JenisAksi;
  /** Nama lengkap aksi, juga dipakai sebagai label tombol kalau `tombol` kosong. */
  label: string;
  /** Label tombol yang lebih pendek supaya muat satu baris di layar 360 px. Jumlah uangnya sama dengan `label`. */
  tombol?: string;
  penjelasan: string;
  /** Satu kalimat singkat di atas tombol: apa yang harus dilakukan. */
  petunjuk: string;
  /** Satu kalimat tegas tepat di bawah tombol: apa akibatnya, dengan batas waktu kalau ada. */
  akibat: string;
  utama: boolean;
}

/** Keadaan grup untuk akibat antrean yang pasti (D6): penuh, satu-satunya yang belum menang, atau antre biasa. */
function konteksAntrean(g: Grup) {
  return { ukuranGrup: g.size, belumMenang: g.unwonActive, antre: g.deferredCount, fmt: qusdc };
}

/** Jumlah calon undian biasa: belum menang, tidak dikeluarkan, tidak antre. Kalau hanya satu, ia tetap menang
 *  walau tidak membuka amplop (kontrak memakai undian cadangan dengan dia sebagai satu-satunya calon, tanpa denda). */
export function jumlahCalon(g: Pick<Grup, "unwonActive" | "deferredCount">): number {
  return g.unwonActive - g.deferredCount;
}

/** Aksi yang tersedia untuk orang ini (anggota atau bukan), urut dari yang paling penting. `semua` = daftar anggota
 *  lengkap grup, supaya calon tunggal dikenali juga saat anggota lain baru masuk antrean saat kocok. */
export function daftarAksi(g: Grup, m: Anggota | undefined, sekarang: bigint, bisaGabung = true, semua?: Anggota[]): Aksi[] {
  const fase = faseGrup(g, sekarang);
  const anggota = m?.joined ? m : undefined;
  const aksi: Aksi[] = [];

  const t = kamus().aksi;
  if (fase === "buka" && anggota && wouldBeFined(anggota, g.round) && calonSaatKocok(g, semua) <= 1) {
    aksi.push({ jenis: "buka", ...t.bukaTidakWajib, utama: false });
  } else if (fase === "buka" && anggota && wouldBeFined(anggota, g.round)) {
    // "sementara anggota lain membuka": kalau tidak ada yang membuka, semua ikut undian cadangan tanpa denda
    const denda = g.coverageBps < BPS ? qusdc(g.contribution) : undefined;
    aksi.push({
      jenis: "buka",
      label: t.buka.label,
      petunjuk: t.buka.petunjuk,
      akibat: t.buka.akibat(witPendek(g.revealDeadline), denda),
      penjelasan: t.buka.penjelasan(denda),
      utama: true,
    });
  }
  if (fase === "setor" && anggota && !anggota.expelled && anggota.lastPaidRound !== g.round) {
    const batas = witPendek(g.contributeDeadline);
    aksi.push({
      jenis: "setor",
      label: t.setor.label(qusdc(g.contribution)),
      tombol: t.setor.tombol(qusdc(g.contribution)),
      petunjuk: t.setor.petunjuk,
      // sumber potongan mengikuti angka sebenarnya: uang ditahan 0 berarti diambil dari jaminan
      akibat:
        anggota.deferredRound !== 0 && !anggota.won
          ? t.setor.akibatAntre(batas, akibatTidakSetorAntre(g.contribution, qusdc))
          : kalimatTidakSetor(anggota, g.contribution, t.setor.sampai(batas), konteksAntrean(g)) +
            // belum antre dan akan ditutup jaminan: putaran ini ikut dihitung kalau nanti masuk antrean (temuan 12)
            (!anggota.won && anggota.deferredRound === 0 && anggota.collateral >= g.contribution
              ? ` ${kalimatPutaranDicatat(g.contribution, qusdc, anggota.collateral - g.contribution, "sebelum-kocok")}`
              : ""),
      penjelasan: anggota.won
        ? t.setor.penjelasanMenang(kalimatTidakSetor(anggota, g.contribution, t.setor.kalauTidak, konteksAntrean(g)))
        : anggota.deferredRound !== 0
          ? t.setor.penjelasanAntre
          : t.setor.penjelasan,
      utama: true,
    });
  }
  if (fase === "siap-dikocok") {
    aksi.push({ jenis: "kocok", ...t.kocok, utama: aksi.length === 0 });
  }
  if (fase === "menunggu-anggota" && !anggota && bisaGabung && g.members.length < g.size) {
    aksi.push({
      jenis: "gabung",
      label: t.gabung.label(qusdc(g.minCollateral)),
      tombol: t.gabung.tombol(qusdc(g.minCollateral)),
      petunjuk: t.gabung.petunjuk(simbolToken()),
      akibat: t.gabung.akibat,
      penjelasan: t.gabung.penjelasan,
      utama: true,
    });
  }
  if (fase === "menunggu-anggota" && anggota) {
    aksi.push({ jenis: "keluar", ...t.keluar, utama: false });
  }
  // angka di tombol tarik berasal dari bisaDitarik, sumber yang sama dengan semua angka "bisa ditarik" lain
  const tarik = anggota ? bisaDitarik(g.status, anggota) : undefined;
  if (anggota && tarik?.cara === "tarik-hadiah") {
    aksi.push({
      jenis: "tarik-hadiah",
      label: t.tarikHadiah.label(qusdc(tarik.jumlah)),
      tombol: t.tarikHadiah.tombol(qusdc(tarik.jumlah)),
      petunjuk: t.tarikHadiah.petunjuk,
      akibat: akibatTarikHadiah(anggota.withheld),
      penjelasan: akibatTarikHadiah(anggota.withheld),
      utama: aksi.length === 0,
    });
  }
  if (anggota && tarik?.cara === "tarik-sisa") {
    aksi.push({
      jenis: "tarik-sisa",
      label: t.tarikSisa.label(qusdc(tarik.jumlah)),
      tombol: t.tarikSisa.tombol(qusdc(tarik.jumlah)),
      // "Arisan selesai" sudah jadi judul layar, jadi tidak diulang di atas tombol
      petunjuk: t.tarikSisa.petunjuk,
      // hanya komponen yang tidak 0 yang disebut
      akibat: akibatTarikSisa(anggota),
      penjelasan: t.tarikSisa.penjelasan(akibatTarikSisa(anggota)),
      utama: true,
    });
  }
  // tombol tanpa label pendek di bahasa ini: tanpa kunci tombol, sama seperti sebelumnya
  for (const a of aksi) if (a.tombol === undefined) delete a.tombol;
  return aksi;
}

/** Approve hanya sebesar yang dibutuhkan, tidak pernah tak terbatas. 0 = tidak perlu approve. */
export function jumlahApprove(allowance: bigint, butuh: bigint): bigint {
  return allowance >= butuh ? 0n : butuh;
}

export interface InputGrup {
  size: number;
  contribution: bigint;
  minCollateral: bigint;
  period: bigint;
  revealWindow: bigint;
  feeBps: number;
  coverageBps: number;
}

export interface BatasKontrak {
  minPeriod: bigint;
  minRevealWindow: bigint;
  minCoverageBps: number; // untuk ukuran grup yang dipilih
}

/** Pemeriksaan sama dengan createGroup di kontrak, ditambah peringatan untuk manusia. */
export function periksaGrup(i: InputGrup, b: BatasKontrak) {
  const t = kamus().periksa;
  const galat: string[] = [];
  const peringatan: string[] = [];
  if (!Number.isInteger(i.size) || i.size < 3 || i.size > 20) galat.push(t.ukuran);
  if (i.contribution <= 0n) galat.push(t.setoran);
  if (i.minCollateral < i.contribution) galat.push(t.jaminan);
  if (i.period < b.minPeriod) galat.push(t.waktuSetor(durasi(b.minPeriod)));
  if (i.revealWindow < b.minRevealWindow) galat.push(t.waktuBuka(durasi(b.minRevealWindow)));
  if (i.period > MAX_PHASE || i.revealWindow > MAX_PHASE) galat.push(t.fasePanjang);
  if (i.feeBps < 0 || i.feeBps > MAX_FEE_BPS) galat.push(t.fee);
  if (i.coverageBps > BPS || i.coverageBps < b.minCoverageBps) galat.push(t.coverage(i.size, persen(b.minCoverageBps)));

  if (i.period < SEHARI) peringatan.push(t.setorPendek);
  if (i.revealWindow < SEHARI) peringatan.push(t.bukaPendek);
  if (i.coverageBps < BPS) peringatan.push(t.coverageRendah(persen(i.coverageBps)));
  // lama arisan bukan peringatan: field sendiri, tampil sebagai baris biasa di daftar "Periksa sekali lagi"
  return { galat, peringatan, durasiTotal: lamaGrup(i), lamaArisan: kalimatLamaGrup(i) };
}

function lamaGrup(i: InputGrup): bigint {
  return BigInt(Math.max(i.size, 0)) * (i.period + i.revealWindow);
}

/** Perkiraan lama arisan untuk daftar "Periksa sekali lagi". Dihitung sejak grup penuh (putaran 1 baru mulai saat
 *  anggota terakhir gabung). Setiap putaran baru selesai saat ada yang menekan Kocok sesudah waktu buka amplop habis,
 *  dan putaran berikutnya mulai saat itu, jadi lama sebenarnya sedikit lebih panjang. */
export function kalimatLamaGrup(i: InputGrup): string {
  const total = lamaGrup(i);
  return kamus().periksa.lamaArisan(durasi(total), i.size, total > 90n * SEHARI);
}

export type LangkahSetor = { tandaTangan: number; approve: boolean; total: number };

/** Jumlah persetujuan dompet untuk setor: 2 tanda tangan kalau dompet belum diuji (satu juga dipakai sebagai
 *  rahasia), 1 kalau sudah, 0 kalau rahasia sudah ada di cache, ditambah approve kalau perlu, ditambah setor. */
export function langkahSetor(o: { dompetSudahDiuji: boolean; adaCache: boolean; perluApprove: boolean }): LangkahSetor {
  const tandaTangan = o.adaCache ? 0 : o.dompetSudahDiuji ? 1 : 2;
  return { tandaTangan, approve: o.perluApprove, total: tandaTangan + (o.perluApprove ? 1 : 0) + 1 };
}

/** Ringkasan angka grup dalam kalimat, ditampilkan tepat di atas tombol "Buat grup" supaya ketua mengecek sekali lagi. */
export function ringkasanGrup(i: InputGrup): string[] {
  const pot = i.contribution * BigInt(i.size);
  const upah = (pot * BigInt(i.feeBps)) / BigInt(BPS);
  const t = kamus().periksa.ringkasan;
  return [
    t.putaran(i.size),
    t.setoran(qusdcLengkap(i.contribution)),
    t.jaminan(qusdcLengkap(i.minCollateral)),
    t.terkumpul(qusdcLengkap(pot), persen(i.feeBps), qusdcLengkap(upah)),
    t.waktu(durasi(i.period), durasi(i.revealWindow)),
    t.coverage(persen(i.coverageBps)),
  ];
}

/** Pesan saldo kurang sebelum alur gabung atau setor dimulai. Di testnet arahkan ke token uji. */
export function pesanSaldoKurang(tokenUji: boolean, butuh: bigint, saldo: bigint): string {
  const t = kamus().uang;
  const rincian = t.butuh(qusdc(butuh), qusdc(saldo));
  return tokenUji ? t.saldoKurangUji(rincian) : t.saldoKurang(simbolToken(), rincian);
}

/** Kalimat tenang di bawah ucapan selamat, untuk pemenang undian terakhir selama grup berjalan: langkah berikutnya
 *  adalah setor putaran ini, karena pemenang tetap wajib setor. Tanpa tanda "!" (catatan 6 prediksi grup 2). */
export function langkahSesudahMenang(g: Grup, m: Anggota): string | undefined {
  if (g.status !== STATUS.Active || !m.won || m.wonRound !== g.round - 1) return undefined;
  const t = kamus().uang;
  if (m.lastPaidRound === g.round) return t.setoranMasuk(g.round);
  return t.langkahBerikutnya(qusdc(g.contribution), g.round, witPendek(g.contributeDeadline));
}

/** Baris "Bisa ditarik sekarang" untuk siapa pun, dari bisaDitarik. Kalau hadiah tertunda, alasannya ikut disebut.
 *  Saat grup selesai, rincian dari buku besar (D3) memisahkan hadiah, pelunasan piutang, dan bagian denda. */
export function teksBisaDitarik(g: Grup, m: Anggota, rincian?: [string, bigint][], ditarik?: bigint): string {
  const b = bisaDitarik(g.status, m);
  const keterangan = b.tertunda ? kalimatTertunda(b.tertunda, qusdc) : rincian && b.jumlah > 0n ? kalimatRincian(rincian, qusdc) : "";
  // uang yang sudah ditarik disebut, supaya hadiah di kartu Selamat dan "0" di sini tidak tampak bertentangan
  return kamus().uang.bisaDitarik(qusdc(b.jumlah), keterangan || undefined, ditarik && ditarik > 0n ? qusdc(ditarik) : undefined);
}

/** Panel Uangku: rincian pelunasan sebagai baris tabel (seperti tabel kartu Selamat), lalu satu baris jumlah singkat,
 *  lalu catatan (hadiah tertunda, jumlah yang sudah ditarik). Angkanya sama dengan teksBisaDitarik, hanya disusun
 *  supaya baris tebal di HP tetap satu baris. `rincian` kosong = tampilkan baris jaminan dan uang ditahan biasa. */
export function uangkuBisaDitarik(
  g: Grup,
  m: Anggota,
  rincian?: [string, bigint][],
  ditarik?: bigint,
): { rincian?: [string, string][]; jumlah: string; catatan: string[] } {
  const t = kamus().uang;
  const hurufBesar = t.hurufBesar;
  const b = bisaDitarik(g.status, m);
  const catatan: string[] = [];
  if (b.tertunda) catatan.push(`${hurufBesar(kalimatTertunda(b.tertunda, qusdc))}.`);
  if (ditarik && ditarik > 0n) catatan.push(t.sudahDitarik(qusdc(ditarik)));
  const baris =
    rincian && b.jumlah > 0n && !b.tertunda
      ? rincian.map(([nama, v], i): [string, string] => [
          hurufBesar(nama),
          i === 0 && v > 0n ? qusdc(v) : `${v < 0n ? "-" : "+"} ${qusdc(v < 0n ? -v : v)}`,
        ])
      : undefined;
  return { rincian: baris, jumlah: t.bisaDitarik(qusdc(b.jumlah)), catatan };
}

/**
 * Jumlah yang sudah ditarik anggota ini ke dompetnya (temuan 7 uji C1). Grup berjalan: hadiah hanya berkurang lewat
 * claim, yang selalu menarik semuanya, jadi selisih hadiah dari event Drawn dan hadiah tercatat. Grup selesai: dari
 * event Claimed dan Withdrawn di buku besar (hanya kalau buku besar cocok dengan chain). undefined = tidak diketahui.
 */
export function sudahDitarik(g: Grup, m: Anggota, undian: Undian[], buku?: BukuBesar): bigint | undefined {
  if (g.status === STATUS.Completed) return buku?.anggota.get(m.address.toLowerCase())?.ditarik;
  if (g.status !== STATUS.Active || !m.won) return undefined;
  const u = undian.find((x) => x.putaran === m.wonRound);
  if (!u || u.pemenang.toLowerCase() !== m.address.toLowerCase()) return undefined;
  return u.bisaDitarik > m.claimable ? u.bisaDitarik - m.claimable : 0n;
}

/** Rincian pengumuman pemenang. Baris terakhir adalah hadiah dari kocok itu (event Drawn), BUKAN angka yang bisa
 *  ditarik: itu bisa berbeda karena utang, denda, atau penarikan sesudahnya. Angka yang bisa ditarik selalu dari
 *  bisaDitarik (D2), hanya untuk pemenang yang melihat layarnya sendiri. */
export function rincianPengumuman(
  u: Undian,
  g: Grup,
  pemenang?: Anggota,
  rincian?: [string, bigint][],
  ditarik?: bigint,
): { baris: [string, string][]; bisaDitarikSekarang?: string } {
  const pot = u.bisaDitarik + u.ditahan + u.upah;
  const t = kamus().uang.pengumuman;
  return {
    baris: [
      [t.terkumpul(u.putaran), qusdcLengkap(pot)],
      [t.upah, `- ${qusdcLengkap(u.upah)}`],
      [t.ditahan, `- ${qusdcLengkap(u.ditahan)}`],
      [t.hadiah, `= ${qusdcLengkap(u.bisaDitarik)}`],
    ],
    bisaDitarikSekarang: pemenang ? teksBisaDitarik(g, pemenang, rincian, ditarik) : undefined,
  };
}

/**
 * Kartu Selamat diciutkan jadi satu baris riwayat kalau hadiahnya sudah ditarik dan tidak ada lagi yang bisa ditarik:
 * di grup berjalan berarti putaran sudah berganti dan hadiah sudah ditarik (temuan 3 uji testnet grup 3). undefined =
 * tampilkan kartu lengkap. Hanya untuk pemenang yang melihat layarnya sendiri.
 * Grup selesai: baris ini tanpa jumlah, karena jumlah yang sudah ditarik (semua penarikan, bukan hanya hadiah) sudah
 * disebut sekali di Uangku (dua bahasa, tahap 1: dulu tampil dua kali).
 */
export function kartuSelamatRingkas(u: Undian, g: Grup, pemenang: Anggota | undefined, ditarik: bigint | undefined): string | undefined {
  if (!pemenang || !ditarik || ditarik === 0n) return undefined;
  if (bisaDitarik(g.status, pemenang).jumlah > 0n) return undefined;
  if (g.status === STATUS.Active && g.round <= u.putaran) return undefined;
  return kamus().uang.selamatRingkas(u.putaran, g.status === STATUS.Completed ? undefined : qusdc(ditarik));
}

/**
 * Banner potongan dari kocok terakhir diciutkan jadi satu baris riwayat kalau sudah tidak ada yang perlu dilakukan:
 * sudah setor putaran ini, waktu setornya sudah lewat, atau grup selesai dan semua uang sudah ditarik.
 * undefined = tampilkan banner. null = tidak tampil sama sekali: di grup selesai, putaran tanpa apa pun yang bisa diambil
 * (jaminan dan uang ditahan sudah habis) tidak perlu baris riwayat, karena akibatnya (utang yang sudah dipotong dari
 * hadiah) sudah dijelaskan lengkap di Uangku, bagian "Setoran yang diambil otomatis", dan tidak ada lagi yang bisa
 * dilakukan anggota.
 */
export function bannerPotonganRingkas(p: Potongan, g: Grup, m: Anggota, fase: Fase): string | null | undefined {
  const masihPerlu =
    g.status === STATUS.Completed ? bisaDitarik(g.status, m).jumlah > 0n : fase === "setor" && m.lastPaidRound !== g.round;
  if (masihPerlu) return undefined;
  const t = kamus().uang;
  if (p.dariDitahan + p.dariJaminan > 0n) return t.potonganRingkas(p.putaran);
  if (g.status === STATUS.Completed) return null;
  return t.potonganKosongRingkas(p.putaran, !!p.pernahMenang);
}

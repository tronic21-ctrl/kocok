// Buku besar grup: memutar ulang event Kocok dengan langkah yang sama seperti kontrak, untuk rincian yang tidak
// disimpan kontrak per anggota (D3: hadiah, pelunasan piutang, bagian denda; D1: denda antrean dan penerimanya).
// Setiap langkah di sini meniru fungsi kontrak dengan nama yang disebut di komentarnya. Hasilnya selalu dicocokkan:
// total pelunasan dengan event DebtsSettled, dan (di pemanggil) keadaan anggota dengan getMember on-chain. Kalau
// tidak cocok, rincian tidak ditampilkan, supaya aplikasi dan bot tidak pernah menampilkan rincian yang salah.
// Dipakai frontend dan agent (agent meng-import file ini langsung), jadi sengaja tanpa import apa pun.

export interface Peristiwa {
  nama: string;
  args: Record<string, unknown>;
}

export interface BukuAnggota {
  alamat: string;
  jaminan: bigint;
  ditahan: bigint;
  hadiah: bigint; // claimable
  utang: bigint;
  piutang: bigint;
  terlewat: number; // missCount
  antre: number; // deferredRound
  keluar: boolean;
  menang: boolean;
  /** Jumlah yang sudah ditarik ke dompet (event Claimed dan Withdrawn). */
  ditarik: bigint;
  /** Keadaan tepat sebelum pelunasan saat grup selesai, dan apa yang terjadi saat pelunasan. */
  pelunasan?: {
    jaminanSebelum: bigint;
    ditahanSebelum: bigint;
    hadiahSebelum: bigint;
    bagianSisaPot: bigint;
    bayarUtang: bigint;
    utangHangus: bigint;
    terimaPiutang: bigint;
    dendaDibayar: bigint;
    bagianDenda: bigint;
  };
}

export interface HasilPelunasan {
  utangTerkumpul: bigint;
  utangTakTertutup: bigint;
  denda: bigint;
  /** Denda dibagi sebanding piutang (ke yang menanggung), atau rata ke anggota yang tidak antre. */
  caraBagiDenda: "piutang" | "rata" | "tidak-ada";
  /** true kalau hitungan di sini sama dengan angka di event DebtsSettled. */
  cocokEvent: boolean;
}

export interface BukuBesar {
  anggota: Map<string, BukuAnggota>;
  urutan: string[]; // urutan g.members di kontrak
  pelunasan?: HasilPelunasan;
}

const BPS = 10_000n;
const MISS_FINE_BPS = 1_000n; // Kocok.MISS_FINE_BPS: denda antrean 10% setoran per putaran terlewat

const big = (v: unknown): bigint => BigInt(String(v ?? 0));
const num = (v: unknown): number => Number(v ?? 0);
const kecil = (v: unknown): string => String(v).toLowerCase();

export function putarBukuBesar(peristiwa: Peristiwa[], setoran: bigint): BukuBesar {
  const anggota = new Map<string, BukuAnggota>();
  let urutan: string[] = [];
  let pot = 0n;
  let kekurangan = new Map<string, bigint>(); // _settleDues: shortfalls putaran berjalan
  let dendaBuka: { alamat: string; diambil: bigint; utang: bigint }[] = []; // _chargeRevealFines putaran berjalan
  let pelunasan: HasilPelunasan | undefined;
  const ambil = (a: unknown) => anggota.get(kecil(a));

  /** _takeFunds: dari hadiah, lalu uang ditahan, lalu jaminan. */
  const ambilDana = (m: BukuAnggota, jumlah: bigint): bigint => {
    let diambil = m.hadiah < jumlah ? m.hadiah : jumlah;
    m.hadiah -= diambil;
    let bagian = m.ditahan < jumlah - diambil ? m.ditahan : jumlah - diambil;
    m.ditahan -= bagian;
    diambil += bagian;
    bagian = m.jaminan < jumlah - diambil ? m.jaminan : jumlah - diambil;
    m.jaminan -= bagian;
    return diambil + bagian;
  };

  for (const { nama, args } of peristiwa) {
    switch (nama) {
      case "Joined": {
        const alamat = kecil(args.member);
        anggota.set(alamat, {
          alamat, jaminan: big(args.collateral), ditahan: 0n, hadiah: 0n, utang: 0n, piutang: 0n,
          terlewat: 0, antre: 0, keluar: false, menang: false, ditarik: 0n,
        });
        urutan.push(alamat);
        break;
      }
      case "Left": {
        // leave: tukar dengan anggota terakhir lalu pop
        const alamat = kecil(args.member);
        const i = urutan.indexOf(alamat);
        if (i >= 0) {
          urutan[i] = urutan[urutan.length - 1]!;
          urutan.pop();
        }
        anggota.delete(alamat);
        break;
      }
      case "Contributed":
        pot += setoran;
        break;
      case "DueCovered": {
        // _settleDues: uang ditahan dulu, lalu jaminan; sisanya kekurangan
        const m = ambil(args.member);
        if (!m) break;
        const dariDitahan = big(args.fromWithheld);
        const dariJaminan = big(args.fromCollateral);
        m.ditahan -= dariDitahan;
        m.jaminan -= dariJaminan;
        if (setoran - dariDitahan > 0n) m.terlewat++;
        pot += dariDitahan + dariJaminan;
        const kurang = setoran - dariDitahan - dariJaminan;
        if (kurang > 0n) kekurangan.set(m.alamat, kurang);
        break;
      }
      case "Deferred": {
        const m = ambil(args.member);
        if (m) m.antre = num(args.round);
        break;
      }
      case "Expelled": {
        // _settleDues: uang ditahan diambil sampai satu setoran, lalu seluruh jaminan; semuanya masuk pot
        const m = ambil(args.member);
        if (!m) break;
        const hangus = big(args.forfeited);
        const dariDitahan = m.ditahan < setoran ? m.ditahan : setoran;
        m.ditahan -= dariDitahan;
        m.jaminan -= hangus - dariDitahan;
        m.terlewat++;
        m.keluar = true;
        pot += hangus;
        break;
      }
      case "RevealFined": {
        // _chargeRevealFines: dari jaminan, kekurangannya jadi utang; dibagikan saat pemenang diketahui
        const m = ambil(args.member);
        if (!m) break;
        const diambil = big(args.fromCollateral);
        const utang = big(args.toDebt);
        m.jaminan -= diambil;
        m.utang += utang;
        dendaBuka.push({ alamat: m.alamat, diambil, utang });
        break;
      }
      case "Drawn": {
        const pemenang = kecil(args.winner);
        // _recordShortfalls: kekurangan anggota lain menjadi utangnya dan piutang pemenang
        let total = 0n;
        for (const [alamat, kurang] of kekurangan) {
          if (alamat === pemenang) continue;
          anggota.get(alamat)!.utang += kurang;
          total += kurang;
        }
        const w = anggota.get(pemenang);
        if (w) w.piutang += total;
        // _shareRevealFines: dibagi rata ke yang tidak didenda, bukan pemenang, dan tidak dikeluarkan
        if (dendaBuka.length > 0) {
          const didenda = new Set(dendaBuka.map((d) => d.alamat));
          let diambil = dendaBuka.reduce((t, d) => t + d.diambil, 0n);
          let utang = dendaBuka.reduce((t, d) => t + d.utang, 0n);
          const penerima = urutan.map((a) => anggota.get(a)!).filter((m) => !didenda.has(m.alamat) && m.alamat !== pemenang && !m.keluar);
          let sisa = BigInt(penerima.length);
          for (const m of penerima) {
            const bagianAmbil = diambil / sisa;
            const bagianUtang = utang / sisa;
            m.jaminan += bagianAmbil;
            m.piutang += bagianUtang;
            diambil -= bagianAmbil;
            utang -= bagianUtang;
            sisa--;
          }
        }
        // _payWinner
        if (w) {
          w.ditahan += big(args.withheld);
          w.hadiah += big(args.toClaim);
          w.menang = true;
        }
        pot = 0n;
        kekurangan = new Map();
        dendaBuka = [];
        break;
      }
      case "DebtsSettled": {
        pelunasan = lunasi(anggota, urutan, pot, setoran, ambilDana, args);
        pot = 0n;
        kekurangan = new Map();
        dendaBuka = [];
        break;
      }
      case "Claimed": {
        const m = ambil(args.member);
        if (m) {
          m.hadiah -= big(args.amount);
          m.ditarik += big(args.amount);
        }
        break;
      }
      case "Withdrawn": {
        const m = ambil(args.member);
        if (m) {
          m.ditarik += big(args.amount);
          m.jaminan = 0n;
          m.ditahan = 0n;
          m.hadiah = 0n;
        }
        break;
      }
    }
  }
  return { anggota, urutan, pelunasan };
}

/** _finish (sisa pot dibagi rata lewat jaminan) lalu _settleDebts dan _collectQueueFines. */
function lunasi(
  anggota: Map<string, BukuAnggota>,
  urutan: string[],
  pot: bigint,
  setoran: bigint,
  ambilDana: (m: BukuAnggota, jumlah: bigint) => bigint,
  args: Record<string, unknown>,
): HasilPelunasan {
  const daftar = urutan.map((a) => anggota.get(a)!);
  for (const m of daftar) {
    m.pelunasan = {
      jaminanSebelum: m.jaminan, ditahanSebelum: m.ditahan, hadiahSebelum: m.hadiah, bagianSisaPot: 0n,
      bayarUtang: 0n, utangHangus: 0n, terimaPiutang: 0n, dendaDibayar: 0n, bagianDenda: 0n,
    };
  }
  // _finish: pot tanpa pemenang dibagi rata ke anggota yang tidak dikeluarkan, sisa pembagian ke yang pertama
  if (pot > 0n) {
    const aktif = daftar.filter((m) => !m.keluar);
    if (aktif.length > 0) {
      const bagian = pot / BigInt(aktif.length);
      const debu = pot - bagian * BigInt(aktif.length);
      aktif.forEach((m, i) => {
        const dapat = bagian + (i === 0 ? debu : 0n);
        m.jaminan += dapat;
        m.pelunasan!.bagianSisaPot = dapat;
      });
    }
  }
  // _settleDebts
  let kumpul = 0n;
  let takTertutup = 0n;
  let totalPiutang = 0n;
  const bobot = new Map<string, bigint>();
  for (const m of daftar) {
    const diambil = ambilDana(m, m.utang);
    const sisa = m.utang - diambil;
    kumpul += diambil;
    const impas = sisa < m.piutang ? sisa : m.piutang;
    takTertutup += sisa - impas;
    bobot.set(m.alamat, m.piutang);
    m.piutang -= impas;
    m.pelunasan!.bayarUtang = diambil;
    m.pelunasan!.utangHangus = sisa - impas;
    m.utang = 0n;
    totalPiutang += m.piutang;
  }
  let dibayar = 0n;
  let pertama: BukuAnggota | undefined;
  for (const m of daftar) {
    if (m.piutang === 0n) continue;
    const bagian = totalPiutang === kumpul ? m.piutang : (m.piutang * kumpul) / totalPiutang;
    m.hadiah += bagian;
    m.pelunasan!.terimaPiutang += bagian;
    dibayar += bagian;
    m.piutang = 0n;
    pertama ??= m;
  }
  if (kumpul > dibayar && pertama) {
    pertama.hadiah += kumpul - dibayar;
    pertama.pelunasan!.terimaPiutang += kumpul - dibayar;
  }
  // _collectQueueFines
  let totalBobot = [...bobot.values()].reduce((t, v) => t + v, 0n);
  let cara: HasilPelunasan["caraBagiDenda"] = "piutang";
  if (totalBobot === 0n) {
    cara = "rata";
    for (const m of daftar) {
      if (m.antre === 0 && !m.keluar) {
        bobot.set(m.alamat, 1n);
        totalBobot++;
      }
    }
  }
  let denda = 0n;
  if (totalBobot > 0n) {
    for (const m of daftar) {
      if (m.antre === 0) continue;
      const kena = ambilDana(m, (BigInt(m.terlewat) * setoran * MISS_FINE_BPS) / BPS);
      m.pelunasan!.dendaDibayar = kena;
      denda += kena;
    }
    let dibagi = 0n;
    let pertamaDenda: BukuAnggota | undefined;
    for (const m of daftar) {
      const b = bobot.get(m.alamat) ?? 0n;
      if (b === 0n) continue;
      const bagian = (denda * b) / totalBobot;
      m.hadiah += bagian;
      m.pelunasan!.bagianDenda += bagian;
      dibagi += bagian;
      pertamaDenda ??= m;
    }
    if (denda > dibagi && pertamaDenda) {
      pertamaDenda.hadiah += denda - dibagi;
      pertamaDenda.pelunasan!.bagianDenda += denda - dibagi;
    }
  }
  if (denda === 0n) cara = "tidak-ada";
  return {
    utangTerkumpul: kumpul,
    utangTakTertutup: takTertutup,
    denda,
    caraBagiDenda: cara,
    cocokEvent: kumpul === big(args.paid) && takTertutup === big(args.uncovered) && denda === big(args.fines),
  };
}

/**
 * Rincian jumlah yang bisa ditarik saat grup selesai, sebagai pasangan [nama, jumlah] yang jumlahnya sama persis
 * dengan jaminan + uang ditahan + hadiah. Pengurang bernilai negatif. Hanya komponen yang tidak 0.
 * undefined kalau grup belum selesai, sudah ditarik, atau pelunasan tidak cocok dengan event (jangan tampilkan).
 */
export function rincianPenarikan(buku: BukuBesar, alamat: string): [string, bigint][] | undefined {
  const m = buku.anggota.get(alamat.toLowerCase());
  const p = m?.pelunasan;
  if (!m || !p || !buku.pelunasan?.cocokEvent) return undefined;
  const r: [string, bigint][] = [
    ["jaminan", p.jaminanSebelum],
    ["uang ditahan", p.ditahanSebelum],
    ["hadiah", p.hadiahSebelum],
    ["bagian sisa uang terkumpul", p.bagianSisaPot],
    ["pelunasan piutang", p.terimaPiutang],
    ["bagian denda antrean", p.bagianDenda],
    ["pelunasan utang", -p.bayarUtang],
    ["denda antrean", -p.dendaDibayar],
  ];
  const ada = r.filter(([, v]) => v !== 0n);
  const total = ada.reduce((t, [, v]) => t + v, 0n);
  // sudah ditarik (Withdrawn) atau ada perubahan lain: rincian tidak lagi menjelaskan sisa yang ada
  if (total !== m.jaminan + m.ditahan + m.hadiah) return undefined;
  return ada;
}

/** "hadiah 297 QUSDC, dikurangi pelunasan utang 100 QUSDC dan denda antrean 20 QUSDC". */
export function kalimatRincian(rincian: [string, bigint][], fmt: (jumlah: bigint) => string): string {
  const daftar = (xs: string[]) => (xs.length <= 2 ? xs.join(" dan ") : `${xs.slice(0, -1).join(", ")}, dan ${xs.at(-1)}`);
  const tambah = rincian.filter(([, v]) => v > 0n).map(([n, v]) => `${n} ${fmt(v)}`);
  const kurang = rincian.filter(([, v]) => v < 0n).map(([n, v]) => `${n} ${fmt(-v)}`);
  return kurang.length ? `${daftar(tambah)}, dikurangi ${daftar(kurang)}` : daftar(tambah);
}

/** true kalau buku besar sama dengan keadaan on-chain semua anggota (jaminan, uang ditahan, hadiah). Rincian hanya
 *  dipakai kalau cocok, supaya hitungan yang meleset tidak pernah tampil sebagai rincian resmi. */
export function bukuCocok(buku: BukuBesar, daftar: { address: string; collateral: bigint; withheld: bigint; claimable: bigint }[]): boolean {
  return daftar.every((m) => {
    const b = buku.anggota.get(m.address.toLowerCase());
    return !!b && b.jaminan === m.collateral && b.ditahan === m.withheld && b.hadiah === m.claimable;
  });
}

/** true kalau grup selesai tapi buku besar belum ada (pembacaan gagal) atau belum cocok dengan keadaan on-chain.
 *  Log blok kocok terakhir bisa belum tersedia di RPC tepat sesudah kocok, jadi event dibaca ulang sampai cocok,
 *  bukan sekali saat status berubah (temuan 0 uji C1: rincian pembayar denda hilang). */
export function bukuPerluDibacaUlang(
  status: number,
  buku: BukuBesar | undefined,
  daftar: { address: string; collateral: bigint; withheld: bigint; claimable: bigint }[],
): boolean {
  if (status !== 3 || daftar.length === 0) return false;
  return !buku || !bukuCocok(buku, daftar);
}

const daftarNama = (xs: string[]) => (xs.length <= 2 ? xs.join(" dan ") : `${xs.slice(0, -1).join(", ")}, dan ${xs.at(-1)}`);

/** Denda antrean penuh untuk sejumlah putaran terlewat (Kocok._collectQueueFines, sebelum dibatasi sisa dana). */
export function dendaAntrean(terlewat: number, setoran: bigint): bigint {
  return (BigInt(terlewat) * setoran * MISS_FINE_BPS) / BPS;
}

/** Aturan denda antrean untuk halaman buat grup (temuan 12 uji testnet grup 3), sama dengan Kocok._settleDues dan
 *  _collectQueueFines: missCount naik setiap putaran tidak setor (termasuk yang ditutup jaminan dan putaran giliran
 *  sendiri), dan denda hanya ditagih dari anggota yang pernah masuk antrean. */
export const ATURAN_DENDA_ANTREAN =
  "Kalau jaminan seorang anggota habis, ia pindah ke antrean dan dapat giliran paling akhir. Saat arisan selesai, ia " +
  "membayar denda 10% setoran untuk setiap putaran yang tidak ia setor, termasuk yang ditutup jaminan dan putaran " +
  "gilirannya sendiri. Denda diberikan ke anggota yang menanggung kekurangan setorannya.";

/**
 * Untuk anggota yang belum antre dan setorannya ditutup jaminan: putaran ini ikut dihitung kalau nanti ia masuk
 * antrean. Dipakai sebelum dan sesudah kocok, di aplikasi dan bot. Kalau sesudah potongan ini sisa jaminannya 0,
 * kalimatnya menyebut jaminan sudah habis (keputusan Riko); sebelum kocok jaminannya belum diambil, jadi "sesudah itu".
 */
export function kalimatPutaranDicatat(
  setoran: bigint,
  fmt: (jumlah: bigint) => string,
  sisaJaminan?: bigint,
  waktu: "sebelum-kocok" | "sesudah-kocok" = "sesudah-kocok",
): string {
  const denda = `10% setoran (${fmt(dendaAntrean(1, setoran))})`;
  if (sisaJaminan === 0n) {
    return (
      `${waktu === "sesudah-kocok" ? "Jaminanmu sudah habis." : "Sesudah itu jaminanmu habis."} Kalau putaran berikutnya tidak setor, ` +
      `kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda ${denda} saat arisan selesai.`
    );
  }
  return (
    "Putaran ini dicatat. Kalau nanti jaminanmu habis dan kamu masuk antrean, setiap putaran yang tidak kamu setor, " +
    `termasuk putaran ini, didenda ${denda} saat arisan selesai.`
  );
}

/** Anggota antre yang tidak setor putaran ini: setoran itu menjadi utang dan denda antrean naik satu putaran.
 *  Dipakai tombol Setor di aplikasi dan pengingat setor Telegram, supaya isinya sama. */
export function akibatTidakSetorAntre(setoran: bigint, fmt: (jumlah: bigint) => string): string {
  return `utangmu bertambah ${fmt(setoran)} dan denda antrean bertambah ${fmt(dendaAntrean(1, setoran))}`;
}

/** Selama antre (D1): berapa denda sejauh ini, kenapa, dan kepada siapa. Angka pastinya dihitung saat arisan selesai. */
export function kalimatDendaAntre(terlewat: number, setoran: bigint, fmt: (jumlah: bigint) => string): string {
  return (
    "Saat arisan selesai, kamu membayar denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan " +
    `(sejauh ini ${terlewat} kali, ${fmt(dendaAntrean(terlewat, setoran))}). ` +
    "Denda itu dibagikan kepada anggota yang menanggung kekurangan setoranmu."
  );
}

/**
 * Saat arisan selesai (D1): kalimat untuk pembayar denda antrean (berapa, kenapa, kepada siapa) dan untuk penerima
 * bagian denda (berapa, dari siapa, kenapa). undefined kalau anggota ini tidak membayar dan tidak menerima, atau
 * pelunasan di buku besar tidak cocok dengan event.
 */
export function kalimatDenda(
  buku: BukuBesar,
  alamat: string,
  setoran: bigint,
  fmt: (jumlah: bigint) => string,
  nama: (alamat: string) => string,
): string | undefined {
  const m = buku.anggota.get(alamat.toLowerCase());
  const p = m?.pelunasan;
  const hasil = buku.pelunasan;
  if (!m || !p || !hasil?.cocokEvent) return undefined;
  const semua = buku.urutan.map((a) => buku.anggota.get(a)!);
  const pembayar = semua.filter((x) => (x.pelunasan?.dendaDibayar ?? 0n) > 0n);
  const penerima = semua.filter((x) => (x.pelunasan?.bagianDenda ?? 0n) > 0n);
  const bagian: string[] = [];
  if (p.dendaDibayar > 0n) {
    const terbatas = p.dendaDibayar < dendaAntrean(m.terlewat, setoran) ? ", dipotong sebatas sisa uangmu" : "";
    const kepada = penerima.filter((x) => x.alamat !== m.alamat).map((x) => nama(x.alamat));
    bagian.push(
      `Denda antrean ${fmt(p.dendaDibayar)} dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan ` +
        `(${m.terlewat} kali${terbatas}). ` +
        (hasil.caraBagiDenda === "piutang"
          ? `Denda itu dibagikan kepada ${daftarNama(kepada)}, yang menanggung kekurangan setoran${pembayar.length > 1 ? " anggota yang antre" : "mu"}.`
          : `Denda itu dibagi rata kepada ${daftarNama(kepada)}, anggota yang tidak antre.`),
    );
  }
  if (p.bagianDenda > 0n) {
    const dari = pembayar.filter((x) => x.alamat !== m.alamat).map((x) => nama(x.alamat));
    bagian.push(
      `Kamu menerima bagian denda antrean ${fmt(p.bagianDenda)} dari ${daftarNama(dari)}, ` +
        (hasil.caraBagiDenda === "piutang"
          ? `karena kamu menanggung kekurangan setoran${dari.length > 1 ? " mereka" : "nya"}.`
          : "dibagi rata ke anggota yang tidak antre."),
    );
  }
  return bagian.length ? bagian.join(" ") : undefined;
}

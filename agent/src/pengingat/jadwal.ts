// Jadwal dan teks pengingat. Fungsi murni: tidak ada jaringan, tidak ada LLM. Teksnya template tetap,
// jadi tidak ada teks dari luar yang bisa masuk ke pesan.
import { kalimatBelumAdaYangBuka, kalimatPotongan, kalimatTidakSetor } from "../../../frontend/src/logika/kalimat.ts";
import { bisaDitarik, kalimatTertunda, type KeadaanUang } from "../../../frontend/src/logika/uang.ts";
import { akibatTidakSetorAntre, kalimatDenda, kalimatDendaAntre, kalimatPutaranDicatat, kalimatRincian } from "../../../frontend/src/logika/bukubesar.ts";
import { calonSaatKocok } from "../../../frontend/src/logika/ramalan.ts";
import { kalimatTidakMembuka, tidakMembukaAmplop } from "../../../frontend/src/logika/tidakmembuka.ts";
import { getAddress } from "viem";
import { qusdc } from "../format.ts";
import type { BukuGrup } from "../pelunasan.ts";
import type { EventRow, GroupRow, MemberRow } from "../indexer/queries.ts";

export type Kind = "setor" | "buka" | "menang" | "antre" | "potong" | "denda" | "selesai";

export interface Reminder {
  groupId: number;
  round: number;
  address: string;
  kind: Kind;
  slot: number; // 0 = awal fase, 1 = sepertiga waktu tersisa
  text: string;
  /** Pesan lain yang isinya sudah tercakup pesan ini: ikut ditandai terkirim, supaya tidak dikirim terpisah nanti. */
  tandaiJuga?: { round: number; kind: Kind; slot: number }[];
}

const ACTIVE = 2;
const COMPLETED = 3;
const FULL_COVERAGE = 10_000;


/** Jam WIT (Maluku), karena pengguna sasaran ada di Kei dan Kota Tual. */
export function wit(unixSeconds: number): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jayapura",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(unixSeconds * 1000)) + " WIT"
  );
}

function slotFor(now: number, start: number, end: number): number | undefined {
  if (now < start || now > end) return undefined;
  const third = Math.floor((end - start) / 3);
  return end - now <= third ? 1 : 0;
}

/** Sama persis dengan himpunan yang didenda di _findNonRevealers. Inilah sasaran pengingat buka amplop (R3-1). */
export function wouldBeFined(m: MemberRow, round: number): boolean {
  return !m.won && !m.expelled && m.deferredRound === 0 && m.commitRound === round && m.revealedRound !== round;
}

/** Baris indexer dalam bentuk yang dipakai ramalan kocok (frontend/src/logika/ramalan.ts). */
function grupRamalan(g: GroupRow) {
  return { contribution: BigInt(g.contribution), deferredCount: g.deferredCount, size: g.size, round: g.round, unwonActive: g.unwonActive };
}
function anggotaRamalan(m: MemberRow) {
  return {
    won: m.won, expelled: m.expelled, lastPaidRound: m.lastPaidRound, deferredRound: m.deferredRound,
    withheld: BigInt(m.withheld), collateral: BigInt(m.collateral),
  };
}

/** Keadaan uang anggota dari baris indexer, untuk bisaDitarik (sumber tunggal angka "bisa ditarik", D2). */
export function keadaanUang(m: MemberRow): KeadaanUang {
  return {
    collateral: BigInt(m.collateral),
    withheld: BigInt(m.withheld),
    claimable: BigInt(m.claimable),
    debt: BigInt(m.debt),
    deferredRound: m.deferredRound,
  };
}

/** Grup berjalan: angka dari bisaDitarik; hadiah yang tertunda (antre atau berutang) disebut alasannya. */
function sisaBerjalan(m: MemberRow): string {
  const b = bisaDitarik(ACTIVE, keadaanUang(m));
  if (b.tertunda) {
    const t = kalimatTertunda(b.tertunda, qusdc);
    return `Bisa ditarik sekarang ${qusdc(b.jumlah)}. ${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
  }
  return (
    `Bisa ditarik sekarang ${qusdc(b.jumlah)}` +
    (BigInt(m.withheld) > 0n ? `, ditahan ${qusdc(m.withheld)} untuk menjamin setoran berikutnya.` : ".")
  );
}

/** Sisa uang saat grup selesai (withdraw), sama dengan tombol Tarik semua sisa uang. Rincian hanya komponen
 *  yang tidak 0, misalnya "hadiah 297 QUSDC dan jaminan 100 QUSDC". Dipakai pesan pemenang dan /status. */
export function rincianSisaAkhir(m: Pick<MemberRow, "claimable" | "withheld" | "collateral">): { total: bigint; rincian: string } {
  const bagian: [string, bigint][] = [
    ["hadiah", BigInt(m.claimable)],
    ["uang ditahan", BigInt(m.withheld)],
    ["jaminan", BigInt(m.collateral)],
  ];
  const ada = bagian.filter(([, v]) => v > 0n).map(([nama, v]) => `${nama} ${qusdc(v)}`);
  // total dari bisaDitarik, sama dengan tombol Tarik semua sisa uang (D2)
  // (utang dan antrean sudah dilunasi saat grup selesai, jadi withdraw mengirim ketiga komponen)
  const total = bisaDitarik(COMPLETED, {
    collateral: BigInt(m.collateral),
    withheld: BigInt(m.withheld),
    claimable: BigInt(m.claimable),
    debt: 0n,
    deferredRound: 0,
  }).jumlah;
  const rincian = ada.length <= 2 ? ada.join(" dan ") : `${ada.slice(0, -1).join(", ")}, dan ${ada.at(-1)}`;
  return { total, rincian };
}

/** Grup selesai: semua sisa uang bisa ditarik sekaligus. Rincian dari buku besar kalau ada (D3): undefined = tanpa
 *  buku besar (rincian komponen biasa), null = buku besar tidak cocok (total saja). */
function sisaAkhir(m: MemberRow, rincian?: [string, bigint][] | null): string {
  const { total, rincian: biasa } = rincianSisaAkhir(m);
  const teks = rincian === undefined ? biasa : rincian === null ? "" : kalimatRincian(rincian, qusdc);
  return `Arisan sudah selesai. Bisa ditarik sekarang ${qusdc(total)}${teks ? `: ${teks}` : ""}.`;
}

/** Baris tautan langsung ke layar grup di aplikasi resmi, misalnya kocokarisan.vercel.app/#/grup/1. */
export function groupLink(appUrl: string | undefined, groupId: number): string {
  return appUrl ? `\nBuka grup: ${appUrl}/#/grup/${groupId}` : "";
}

/**
 * Pengingat dan ucapan selamat yang jatuh tempo. `events` dan `sejakBlok` (batas blok pesan, lihat sendDueReminders)
 * dipakai untuk ucapan selamat pemenang yang sudah menarik hadiahnya sebelum layanan sempat mengirim, misalnya karena
 * layanan mati. Tanpa keduanya, perilakunya sama dengan sebelumnya.
 */
export function dueReminders(
  g: GroupRow,
  members: MemberRow[],
  now: number,
  appUrl?: string,
  buku?: BukuGrup,
  events?: EventRow[],
  sejakBlok?: number,
  /** Pesan yang sudah pernah terkirim (tabel reminders_sent). Dipakai untuk pesan selesai, lihat di bawah. */
  sudah?: (r: Reminder) => boolean,
): Reminder[] {
  const out: Reminder[] = [];
  const base = { groupId: g.id };
  const tag = `Kocok grup #${g.id}`;
  /** " Hasil kocok putaran N, tidak membuka amplop: 0x...": siapa yang menyerahkan amplop tapi tidak membukanya
   *  (SPEC.md, risiko anggota terakhir). Kosong untuk cara cadangan, calon tunggal, dan putaran tanpa undian. Putaran
   *  terakhir selalu calon tunggal (satu pemenang per putaran), jadi pesan saat grup selesai tidak perlu kalimat ini. */
  const hasilKocok = (putaran: number): string => {
    const drawn = events?.find((e) => e.name === "Drawn" && Number(e.args.round) === putaran);
    if (!events || !drawn) return "";
    const daftar = tidakMembukaAmplop(putaran, String(drawn.args.fallbackSeed) === "true", events.map((e) => ({ nama: e.name, args: e.args })), members);
    const k = kalimatTidakMembuka(daftar.map(singkat));
    return k ? ` Hasil kocok putaran ${putaran}, ${k.charAt(0).toLowerCase()}${k.slice(1)}` : "";
  };

  if (g.status === ACTIVE) {
    // fase setor: dari awal putaran sampai contributeDeadline
    const setorStart = g.period ? g.contributeDeadline - g.period : g.contributeDeadline - 1;
    const setorSlot = slotFor(now, setorStart, g.contributeDeadline);
    if (setorSlot !== undefined) {
      for (const m of members) {
        if (m.expelled || m.lastPaidRound === g.round) continue;
        // sumber potongan mengikuti angka sebenarnya (kalimat yang sama dengan aplikasi)
        const uang = { won: m.won, withheld: BigInt(m.withheld), collateral: BigInt(m.collateral) };
        const akibat =
          m.deferredRound !== 0 && !m.won
            ? `Kamu sedang antre. Kalau tidak menyetor, ${akibatTidakSetorAntre(BigInt(g.contribution), qusdc)}.`
            : kalimatTidakSetor(uang, BigInt(g.contribution), "Kalau tidak menyetor", {
                ukuranGrup: g.size,
                belumMenang: g.unwonActive,
                antre: g.deferredCount,
                fmt: qusdc,
              });
        // belum antre dan setorannya akan ditutup jaminan: putaran ini ikut dihitung kalau nanti masuk antrean (temuan 12)
        const dicatat =
          !m.won && m.deferredRound === 0 && BigInt(m.collateral) >= BigInt(g.contribution)
            ? ` ${kalimatPutaranDicatat(BigInt(g.contribution), qusdc, BigInt(m.collateral) - BigInt(g.contribution), "sebelum-kocok")}`
            : "";
        out.push({
          ...base,
          round: g.round,
          address: m.address,
          kind: "setor",
          slot: setorSlot,
          text:
            `${tag}, putaran ${g.round}: setoran ${qusdc(g.contribution)} belum masuk. ` +
            `Batas setor ${wit(g.contributeDeadline)}. ${akibat}${dicatat}` +
            // pengingat setor pertama sesudah kocok sampai ke hampir semua anggota: hasil kocok putaran sebelumnya
            (setorSlot === 0 && g.round > 1 ? hasilKocok(g.round - 1) : ""),
        });
      }
    }

    // fase buka amplop: setelah contributeDeadline sampai revealDeadline
    const bukaSlot = now > g.contributeDeadline ? slotFor(now, g.contributeDeadline, g.revealDeadline) : undefined;
    if (bukaSlot !== undefined) {
      const akibat =
        g.coverageBps < FULL_COVERAGE
          ? `Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian dan didenda 1 setoran (${qusdc(g.contribution)}).`
          : "Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini.";
      // calon satu-satunya tetap menang walau tidak membuka (undian cadangan dengan satu calon, tanpa denda),
      // jadi cukup satu pesan informasi di awal fase buka, tanpa kalimat "sementara anggota lain membuka".
      // Yang akan masuk antrean atau dikeluarkan saat kocok tidak dihitung sebagai calon (sama dengan aplikasi).
      const calonTunggal = calonSaatKocok(grupRamalan(g), members.map(anggotaRamalan)) <= 1;
      // sepertiga terakhir, dua calon atau lebih, dan belum ada calon yang membuka: pengingat kedua mengajak membuka
      // supaya undian benar-benar acak (temuan 17). Kuncinya sama dengan pengingat kedua, jadi tidak dobel saat restart.
      const belumAdaYangBuka =
        bukaSlot === 1 && !calonTunggal && !members.some((m) => !m.won && !m.expelled && m.deferredRound === 0 && m.revealedRound === g.round);
      for (const m of members) {
        if (!wouldBeFined(m, g.round)) continue;
        if (calonTunggal && bukaSlot !== 0) continue;
        out.push({
          ...base,
          round: g.round,
          address: m.address,
          kind: "buka",
          slot: bukaSlot,
          text: calonTunggal
            ? `${tag}, putaran ${g.round}: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini ` +
              "walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib."
            : belumAdaYangBuka
              ? `${tag}, putaran ${g.round}: ${kalimatBelumAdaYangBuka(wit(g.revealDeadline), true)}`
              : `${tag}, putaran ${g.round}: amplopmu belum dibuka. Buka sebelum ${wit(g.revealDeadline)}. ${akibat}`,
        });
      }
    }
  }

  if (g.status === ACTIVE || g.status === COMPLETED) {
    for (const m of members) {
      if (m.won && BigInt(m.claimable) > 0n) {
        out.push({
          ...base,
          round: m.wonRound,
          address: m.address,
          kind: "menang",
          slot: 0,
          text:
            `${tag}: selamat, kamu dapat giliran putaran ${m.wonRound}! ` +
            (g.status === COMPLETED ? sisaAkhir(m, buku?.rincian(m.address)) : sisaBerjalan(m)),
        });
      } else if (m.won && events && sejakBlok !== undefined) {
        // hadiah sudah ditarik sebelum ucapan selamat terkirim (layanan mati): ucapan tetap dikirim, tanpa angka
        // "bisa ditarik" yang sudah 0
        const sama = (a: unknown) => String(a).toLowerCase() === m.address.toLowerCase();
        const drawn = events.find((e) => e.name === "Drawn" && Number(e.args.round) === m.wonRound && sama(e.args.winner));
        const tarik = drawn && events.filter((e) => (e.name === "Claimed" || e.name === "Withdrawn") && sama(e.args.member) && e.block >= drawn.block);
        if (drawn && drawn.block >= sejakBlok && tarik && tarik.length > 0) {
          out.push({
            ...base,
            round: m.wonRound,
            address: m.address,
            kind: "menang",
            slot: 0,
            text:
              `${tag}: selamat, kamu dapat giliran putaran ${m.wonRound}! ` +
              (tarik.some((e) => e.name === "Claimed")
                ? `Hadiah ${qusdc(String(drawn.args.toClaim))} dari giliran ini sudah kamu tarik.`
                : "Arisan sudah selesai dan semua sisa uangmu sudah kamu tarik."),
          });
        }
      }
      // yang sudah menang tidak lagi antre, walau masuk antrean dan menang di kocok yang sama (D4)
      if (m.deferredRound !== 0 && !m.won) {
        out.push({
          ...base,
          round: m.deferredRound,
          address: m.address,
          kind: "antre",
          slot: 0,
          text:
            // deferredRound = putaran masuk antrean, bukan putaran jaminan habis (temuan 4 uji C1); sama dengan aplikasi
            `${tag}: kamu sedang antre sejak putaran ${m.deferredRound}. ` +
            `Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. ` +
            kalimatDendaAntre(m.missCount, BigInt(g.contribution), qusdc),
        });
      }
    }
  }
  // Arisan selesai: setiap anggota yang masih punya saldo mendapat pesan selesai dengan jumlah dari bisaDitarik
  // (temuan 10 uji testnet grup 3). Kalau ucapan selamat yang belum terkirim sudah memuat sisa uangnya (pemenang yang
  // hadiahnya belum ditarik), pesan selesai tidak dikirim terpisah tetapi ikut ditandai terkirim, jadi tidak dobel
  // walau layanan restart. Ucapan selamat yang sudah terkirim saat grup berjalan tidak menggantikan pesan selesai.
  if (g.status === COMPLETED) {
    for (const m of members) {
      if (rincianSisaAkhir(m).total === 0n) continue;
      const menang = out.find((r) => r.kind === "menang" && r.address === m.address && BigInt(m.claimable) > 0n);
      if (menang && !sudah?.(menang)) {
        menang.tandaiJuga = [...(menang.tandaiJuga ?? []), { round: g.round, kind: "selesai", slot: 0 }];
        continue;
      }
      out.push({ ...base, round: g.round, address: m.address, kind: "selesai", slot: 0, text: `${tag}: ${sisaAkhir(m, buku?.rincian(m.address))}` });
    }
  }
  // ucapan selamat lebih dulu, lalu antre, baru pengingat setor dan buka (urutan stabil dalam satu jenis)
  urutkan(out);
  // setiap pengingat membawa tautan langsung ke grupnya
  const link = groupLink(appUrl, g.id);
  return link ? out.map((r) => ({ ...r, text: r.text + link })) : out;
}

/** Urutan kirim pesan satu grup (temuan 2 uji C1): apa yang terjadi saat kocok dulu (potongan, ucapan selamat,
 *  antre, denda), baru apa yang harus dilakukan berikutnya (setor, buka amplop). */
const URUTAN: Record<Kind, number> = { potong: 0, menang: 1, antre: 2, selesai: 3, denda: 4, setor: 5, buka: 6 };

function urutkan(r: Reminder[]): Reminder[] {
  return r.sort((a, b) => URUTAN[a.kind] - URUTAN[b.kind]);
}

/** Semua pesan satu grup yang jatuh tempo, dalam urutan kirim. Dipakai sendDueReminders dan simulasi.
 *  `sejakBlok`: potongan dan ucapan selamat dari kocok sejak blok ini tetap dikirim walau sudah lewat satu kocok. */
export function pesanGrup(
  g: GroupRow,
  members: MemberRow[],
  events: EventRow[],
  now: number,
  appUrl?: string,
  buku?: BukuGrup,
  sejakBlok?: number,
  sudah?: (r: Reminder) => boolean,
): Reminder[] {
  return urutkan([
    ...potonganNotices(g, members, events, appUrl, sejakBlok),
    ...dueReminders(g, members, now, appUrl, buku, events, sejakBlok, sudah),
    ...dendaNotices(g, members, buku, appUrl), // saat arisan selesai: pembayar dan penerima denda antrean (D1)
  ]);
}

/**
 * Pemberitahuan setoran yang diambil otomatis saat kocok (event DueCovered): berapa, dari mana, dan sisa jaminan.
 * Kocok terakhir grup ini selalu; kocok sebelumnya hanya kalau eventnya sejak `sejakBlok` (pesan yang tertinggal
 * karena layanan mati), supaya grup lama tidak dibanjiri pesan saat layanan baru dipasang. Sisa jaminan hanya
 * disebut untuk kocok terakhir, karena keadaan yang diketahui adalah keadaan sekarang.
 * Kalimatnya sama dengan aplikasi (frontend/src/logika/kalimat.ts).
 */
export function potonganNotices(g: GroupRow, members: MemberRow[], events: EventRow[], appUrl?: string, sejakBlok?: number): Reminder[] {
  if (g.status !== ACTIVE && g.status !== COMPLETED) return [];
  const putaranKocok = g.status === COMPLETED ? g.round : g.round - 1;
  const out: Reminder[] = [];
  const dipakai = events
    .filter((e) => {
      if (e.name !== "DueCovered") return false;
      const r = Number(e.args.round);
      return r === putaranKocok || (sejakBlok !== undefined && e.block >= sejakBlok && r < putaranKocok);
    })
    .sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);
  for (const e of dipakai) {
    const putaran = Number(e.args.round);
    const address = String(e.args.member);
    const m = members.find((x) => x.address.toLowerCase() === address.toLowerCase());
    const p = {
      putaran,
      dariDitahan: BigInt(String(e.args.fromWithheld)),
      dariJaminan: BigInt(String(e.args.fromCollateral)),
      menangPutaranIni: !!m && m.won && m.wonRound === putaran,
      pernahMenang: !!m && m.won && m.wonRound < putaran,
      sudahAntre: !!m && m.deferredRound !== 0 && m.deferredRound < putaran,
    };
    const sisa = m && putaran === putaranKocok ? { jaminan: BigInt(m.collateral), ditahan: BigInt(m.withheld) } : undefined;
    out.push({
      groupId: g.id,
      round: putaran,
      address,
      kind: "potong",
      slot: 0,
      text: `Kocok grup #${g.id}: ${kalimatPotongan(p, BigInt(g.contribution), sisa, qusdc)}${groupLink(appUrl, g.id)}`,
    });
  }
  return out;
}

/** Alamat singkat untuk pesan Telegram (bot tidak tahu nama panggilan), misalnya 0x4143...cbA7. Selalu checksum, sama
 *  dengan aplikasi (temuan 7 uji testnet grup 3: buku besar menyimpan alamat huruf kecil). */
export function singkat(alamat: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(alamat)) return alamat;
  const a = getAddress(alamat);
  return `${a.slice(0, 6)}...${a.slice(-4)}`;
}

/** Saat arisan selesai (D1): pesan untuk yang membayar denda antrean dan yang menerima bagiannya, dari buku besar.
 *  Tidak ada pesan kalau buku besar tidak cocok dengan keadaan on-chain. */
export function dendaNotices(g: GroupRow, members: MemberRow[], buku?: BukuGrup, appUrl?: string): Reminder[] {
  if (g.status !== COMPLETED || !buku?.cocok) return [];
  const out: Reminder[] = [];
  for (const m of members) {
    const teks = kalimatDenda(buku.buku, m.address, BigInt(g.contribution), qusdc, singkat);
    if (!teks) continue;
    out.push({ groupId: g.id, round: g.round, address: m.address, kind: "denda", slot: 0, text: `Kocok grup #${g.id}: ${teks}${groupLink(appUrl, g.id)}` });
  }
  return out;
}

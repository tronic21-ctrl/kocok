// Layar aplikasi sungguhan di Chrome headless selebar 360 px, dengan token desain baru (docs/desain/desain-kocok.md).
// Aplikasi hasil build (dist-tampilan, jaringan testnet) dimuat dengan RPC tiruan: setiap eth_call dan eth_getLogs
// dijawab dari keadaan grup yang di-encode di sini memakai ABI kontrak, dan dompet tiruan memberi satu alamat. Jadi yang
// diukur adalah komponen React dan logika yang sama dengan yang dipakai anggota, bukan salinan markup.
//
// Empat layar: grup dengan status anggota terpanjang, kartu Selamat, buat grup (dengan angka salah), dan layar dengan
// kotak pemberitahuan. Di setiap layar: tidak ada yang keluar layar atau terpotong, alamat pendek tidak patah, target
// sentuh minimal 44 x 44 px, angka uang DM Sans dengan angka rata, tidak ada teks selain ungu di atas oranye, warna
// status hanya di latar krem atau krem tua, tidak ada garis kiri aksen, dan pemberitahuan tanpa bayangan.
//
// Pemeriksaan uji pratinjau desain (HP 360 px): titik tepat di atas garis bawah bilah atas milik bilah, bukan isi yang
// di-scroll (A); status anggota, juga yang pendek, selalu di bawah nama (C); Ajak anggota hanya di grup yang masih
// menerima anggota (D); tinggi bilah atas dicetak ke log (F); label tombol yang memuat jumlah uang satu baris (M).
// Dijalankan lewat npm run test:tampilan (sesudah build). Dilewati kalau Chrome tidak ada.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { encodeAbiParameters, encodeEventTopics, encodeFunctionData, encodeFunctionResult, erc20Abi, getAddress, numberToHex, type Address, type Hex } from "viem";
import { kocokAbi } from "../../src/abi.ts";
import { TESTNET } from "../../src/config.ts";
import { WARNA_TEMA } from "../../src/rute.ts";
import { TERPANJANG } from "../data/status-anggota.ts";
import { CHROME, ukurDiIframe } from "./chrome-iframe.ts";

const DIST = fileURLToPath(new URL("../../dist-tampilan/", import.meta.url));
const J = TESTNET;
const C = 100_000_000n;
const ID = 7n;
const BLOK = J.startBlock + 500n;
// Selasa 17 November 2026, 12.00 WIT
const T = 1_795_489_200n;

// alamat contoh dari uji testnet grup 3 (awal dan akhirnya), 40 digit hex
const A = getAddress(`0x4143${"c".repeat(32)}cba7`);
const B = getAddress(`0x01c8${"b".repeat(32)}7752`);
const D = getAddress(`0x5a0b${"d".repeat(32)}ba32`);
const NAMA_PANJANG = "Uji Ketua Panjang Sekali";

interface Anggota {
  joined: boolean; won: boolean; expelled: boolean; wonRound: number; lastPaidRound: number; commitRound: number; revealedRound: number;
  deferredRound: number; missCount: number; collateral: bigint; withheld: bigint; claimable: bigint; debt: bigint; credit: bigint; commitment: Hex;
}
const anggota = (o: Partial<Anggota> = {}): Anggota => ({
  joined: true, won: false, expelled: false, wonRound: 0, lastPaidRound: 0, commitRound: 0, revealedRound: 0, deferredRound: 0, missCount: 0,
  collateral: C, withheld: 0n, claimable: 0n, debt: 0n, credit: 0n, commitment: `0x${"00".repeat(32)}`, ...o,
});

interface Grup { round: number; unwonActive: number; contributeDeadline: bigint; revealDeadline: bigint; deferredCount?: number; status?: number; jaminan?: bigint }
type Peristiwa = { nama: "GroupCreated" | "Drawn" | "DueCovered" | "Contributed"; args: Record<string, unknown>; blok: bigint };

interface Skenario {
  nama: string;
  hash: string;
  akun?: Address;
  grup?: Grup;
  anggota?: [Address, Anggota][];
  peristiwa?: Peristiwa[];
  /** teks dan elemen yang harus sudah tampil sebelum diukur */
  siap: { teks: string[]; selektor: string; jumlah: number };
  aksi?: "ukuran-salah";
}

const dibuat: Peristiwa = {
  nama: "GroupCreated",
  args: { groupId: ID, creator: B, size: 3, contribution: C, minCollateral: C, period: 3600, revealWindow: 1800, feeBps: 100, coverageBps: 10_000 },
  blok: BLOK - 400n,
};
const diundi = (round: number, winner: Address, blok: bigint): Peristiwa => ({
  nama: "Drawn",
  args: { groupId: ID, round, winner, toClaim: 197n * 1_000_000n, withheld: C, fee: 3n * 1_000_000n, keeper: D, fallbackSeed: false },
  blok,
});

const SKENARIO: Skenario[] = [
  {
    // putaran 3 dari 3, waktu buka amplop: A dan B sudah menang, D (kamu) tidak setor dan jaminannya habis, jadi
    // D masuk antrean saat kocok lalu dapat giliran (status anggota terpanjang), ditambah kotak pemberitahuan
    nama: "status-terpanjang",
    hash: `#/grup/${ID}`,
    akun: D,
    grup: { round: 3, unwonActive: 1, contributeDeadline: T - 600n, revealDeadline: T + 1200n },
    anggota: [
      [A, anggota({ won: true, wonRound: 1, lastPaidRound: 3 })],
      [B, anggota({ won: true, wonRound: 2, lastPaidRound: 3, withheld: C })],
      [D, anggota({ lastPaidRound: 2, commitRound: 2, collateral: 0n })],
    ],
    peristiwa: [dibuat, diundi(1, A, BLOK - 300n), diundi(2, B, BLOK - 200n),
      { nama: "DueCovered", args: { groupId: ID, round: 2, member: D, fromWithheld: 0n, fromCollateral: C }, blok: BLOK - 200n }],
    siap: { teks: [TERPANJANG, "Giliran yang sudah keluar", "Uangku di grup ini", NAMA_PANJANG], selektor: ".info", jumlah: 1 },
  },
  {
    // putaran 2, waktu setor: kamu (A) menang putaran 1, hadiah belum ditarik
    nama: "selamat",
    hash: `#/grup/${ID}`,
    akun: A,
    grup: { round: 2, unwonActive: 2, contributeDeadline: T + 2400n, revealDeadline: T + 4200n },
    anggota: [
      [A, anggota({ won: true, wonRound: 1, lastPaidRound: 1, commitRound: 1, revealedRound: 1, claimable: 197n * 1_000_000n, withheld: C })],
      [B, anggota({ lastPaidRound: 1, commitRound: 1 })],
      [D, anggota({ lastPaidRound: 1, commitRound: 1 })],
    ],
    peristiwa: [dibuat, diundi(1, A, BLOK - 100n)],
    siap: { teks: ["Selamat, kamu dapat giliran putaran 1!", "Uangku di grup ini", "Bisa ditarik"], selektor: ".selamat", jumlah: 1 },
  },
  {
    nama: "buat-grup",
    hash: "#/buat",
    akun: A,
    siap: { teks: ["Buat grup baru", "Paling cepat 1 jam", "Paling cepat 30 menit"], selektor: "button.utama", jumlah: 1 },
    aksi: "ukuran-salah",
  },
  {
    // putaran 1, sepertiga terakhir waktu buka amplop: kamu (A) tidak setor, dan belum ada yang membuka amplop
    nama: "pemberitahuan",
    hash: `#/grup/${ID}`,
    akun: A,
    grup: { round: 1, unwonActive: 3, contributeDeadline: T - 1400n, revealDeadline: T + 400n },
    anggota: [
      [A, anggota()],
      [B, anggota({ lastPaidRound: 1, commitRound: 1 })],
      [D, anggota({ lastPaidRound: 1, commitRound: 1 })],
    ],
    peristiwa: [dibuat,
      { nama: "Contributed", args: { groupId: ID, round: 1, member: B }, blok: BLOK - 50n },
      { nama: "Contributed", args: { groupId: ID, round: 1, member: D }, blok: BLOK - 40n }],
    siap: { teks: ["Belum ada satu pun yang membuka amplop", "Kamu tidak setor di putaran 1"], selektor: ".info", jumlah: 2 },
  },
  {
    // arisan selesai: kamu (A) masih punya jaminan 100 untuk ditarik; D antre sejak putaran 2 lalu dapat giliran
    // putaran 3 lewat antrean, jadi kamu melihat kartu Pemenang dengan alamat D tanpa nama
    nama: "selesai",
    hash: `#/grup/${ID}`,
    akun: A,
    grup: { round: 3, unwonActive: 0, contributeDeadline: T - 5000n, revealDeadline: T - 4000n, status: 3 },
    anggota: [
      [A, anggota({ won: true, wonRound: 1, lastPaidRound: 3 })],
      [B, anggota({ won: true, wonRound: 2, lastPaidRound: 3, collateral: 0n })],
      [D, anggota({ won: true, wonRound: 3, lastPaidRound: 3, deferredRound: 2, collateral: 0n })],
    ],
    peristiwa: [dibuat, diundi(1, A, BLOK - 300n), diundi(2, B, BLOK - 200n), diundi(3, D, BLOK - 100n)],
    siap: { teks: ["Arisan selesai", "Giliran yang sudah keluar", "Uangku di grup ini", "Pemenang putaran 3"], selektor: "button.utama", jumlah: 1 },
  },
  {
    // grup belum penuh (2 dari 3), kamu (D) belum gabung, jaminan 1.000: label tombol gabung terpanjang
    nama: "menunggu",
    hash: `#/grup/${ID}`,
    akun: D,
    grup: { round: 0, unwonActive: 0, contributeDeadline: 0n, revealDeadline: 0n, status: 1, jaminan: 1000n * 1_000_000n },
    anggota: [
      [A, anggota({ collateral: 1000n * 1_000_000n })],
      [B, anggota({ collateral: 1000n * 1_000_000n })],
    ],
    peristiwa: [dibuat],
    siap: { teks: ["Menunggu anggota", "Ajak anggota", "Gabung, titip"], selektor: "button.utama", jumlah: 1 },
  },
];

/** Beranda tanpa dompet, untuk tinggi bilah atas dan bilah yang buram. */
const BERANDA: Skenario = {
  nama: "beranda",
  hash: "#/aplikasi",
  siap: { teks: ["Arisan yang uangnya tidak bisa dibawa kabur", "Buka grup"], selektor: ".bilah", jumlah: 1 },
};

/** Jawaban eth_call (kunci: alamat kontrak + calldata) dan log, di-encode dari ABI. */
function tiruanRpc(s: Skenario) {
  const panggilan: Record<string, Hex> = {};
  const kocok = (functionName: string, args: unknown[], result: unknown) => {
    const data = encodeFunctionData({ abi: kocokAbi, functionName, args } as never);
    panggilan[`${J.kocok.toLowerCase()}:${data}`] = encodeFunctionResult({ abi: kocokAbi, functionName, result } as never);
  };
  kocok("MIN_PERIOD", [], 3600n);
  kocok("MIN_REVEAL_WINDOW", [], 1800n);
  kocok("groupCount", [], ID);
  for (let n = 3; n <= 20; n++) kocok("minCoverageBps", [BigInt(n)], 6400n);
  if (s.akun) {
    const token = (functionName: "balanceOf" | "allowance", args: Address[], result: bigint) =>
      (panggilan[`${J.token.toLowerCase()}:${encodeFunctionData({ abi: erc20Abi, functionName, args } as never)}`] = encodeFunctionResult({ abi: erc20Abi, functionName, result } as never));
    token("balanceOf", [s.akun], 500n * C);
    token("allowance", [s.akun, J.kocok], 0n);
  }
  if (s.grup && s.anggota) {
    const g = s.grup;
    const alamat = s.anggota.map(([a]) => a);
    kocok("getGroup", [ID], [B, 3, g.round, g.unwonActive, 100, g.status ?? 2, C, g.jaminan ?? C, g.contributeDeadline, g.revealDeadline, 0n]);
    kocok("getCoverageBps", [ID], 10_000);
    kocok("getDeferredCount", [ID], g.deferredCount ?? 0);
    kocok("getUncoveredDebt", [ID], 0n);
    kocok("getMembers", [ID], alamat);
    for (const [a, m] of s.anggota) kocok("getMember", [ID, a], m);
  }
  const log = (s.peristiwa ?? []).map((p, i) => {
    const item = kocokAbi.find((x) => x.type === "event" && x.name === p.nama) as unknown as { inputs: { name: string; type: string; indexed?: boolean }[] };
    const terindeks = Object.fromEntries(item.inputs.filter((x) => x.indexed).map((x) => [x.name, p.args[x.name]]));
    const lain = item.inputs.filter((x) => !x.indexed);
    return {
      address: J.kocok.toLowerCase(),
      topics: encodeEventTopics({ abi: kocokAbi, eventName: p.nama, args: terindeks } as never),
      data: encodeAbiParameters(lain, lain.map((x) => p.args[x.name]) as never),
      blockNumber: numberToHex(p.blok),
      blockHash: `0x${(i + 1).toString(16).padStart(64, "0")}`,
      transactionHash: `0x${(i + 101).toString(16).padStart(64, "0")}`,
      transactionIndex: "0x0",
      logIndex: numberToHex(i),
      removed: false,
    };
  });
  return { panggilan, log };
}

/** Dijalankan di halaman sebelum aplikasi dimuat: fetch ke RPC QIE dijawab tiruan, dompet tiruan, dan isi awal
 *  penyimpanan perangkat. Hanya JavaScript biasa, karena dijalankan Chrome. */
function pasangTiruan(cfg: { hash: string; akun?: string; blok: string; waktu: string; chainId: number; panggilan: Record<string, string>; log: { address: string; topics: string[]; blockNumber: string }[]; simpan: Record<string, string> }) {
  const w = window as unknown as Record<string, unknown>;
  const tidakDikenal: string[] = [];
  w.__tidakDikenal = tidakDikenal;
  try {
    localStorage.clear();
    for (const [k, v] of Object.entries(cfg.simpan)) localStorage.setItem(k, v);
  } catch {
    /* penyimpanan tidak tersedia: aplikasi memakai memori */
  }
  history.replaceState(null, "", cfg.hash);
  const cocokTopik = (filter: (string | string[] | null)[] | undefined, topik: string[]) =>
    (filter ?? []).every((f, i) => f === null || f === undefined || (Array.isArray(f) ? f.includes(topik[i]!) : f === topik[i]));
  const jawab = (req: { id: number; method: string; params?: unknown[] }) => {
    const ok = (result: unknown) => ({ jsonrpc: "2.0", id: req.id, result });
    const p = req.params ?? [];
    if (req.method === "eth_blockNumber") return ok(cfg.blok);
    if (req.method === "eth_chainId") return ok(`0x${cfg.chainId.toString(16)}`);
    if (req.method === "eth_getBalance") return ok("0xde0b6b3a7640000");
    if (req.method === "eth_getBlockByNumber") {
      return ok({ number: cfg.blok, timestamp: cfg.waktu, hash: `0x${"ab".repeat(32)}`, parentHash: `0x${"cd".repeat(32)}`, transactions: [], gasLimit: "0x1c9c380", gasUsed: "0x0", baseFeePerGas: "0x7", difficulty: "0x0", extraData: "0x", logsBloom: `0x${"00".repeat(256)}`, miner: `0x${"00".repeat(20)}`, nonce: "0x0000000000000000", size: "0x200", stateRoot: `0x${"00".repeat(32)}`, receiptsRoot: `0x${"00".repeat(32)}`, transactionsRoot: `0x${"00".repeat(32)}`, sha3Uncles: `0x${"00".repeat(32)}`, uncles: [], mixHash: `0x${"00".repeat(32)}`, totalDifficulty: "0x0" });
    }
    if (req.method === "eth_call") {
      const call = p[0] as { to: string; data: string };
      const hasil = cfg.panggilan[`${call.to.toLowerCase()}:${call.data.toLowerCase()}`];
      if (hasil) return ok(hasil);
    }
    if (req.method === "eth_getLogs") {
      const f = p[0] as { address?: string; topics?: (string | string[] | null)[]; fromBlock: string; toBlock: string };
      const dari = BigInt(f.fromBlock);
      const sampai = BigInt(f.toBlock);
      return ok(cfg.log.filter((l) => (!f.address || f.address.toLowerCase() === l.address) && BigInt(l.blockNumber) >= dari && BigInt(l.blockNumber) <= sampai && cocokTopik(f.topics, l.topics)));
    }
    tidakDikenal.push(`${req.method} ${JSON.stringify(p).slice(0, 160)}`);
    return { jsonrpc: "2.0", id: req.id, error: { code: -32000, message: "tidak ada di tiruan" } };
  };
  const fetchAsli = window.fetch.bind(window);
  window.fetch = async (masukan: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof masukan === "string" ? masukan : masukan instanceof URL ? masukan.href : masukan.url;
    if (!url.includes("qie.digital")) return fetchAsli(masukan, init);
    const isi = JSON.parse(String(init?.body ?? "null"));
    const balasan = Array.isArray(isi) ? isi.map(jawab) : jawab(isi);
    return new Response(JSON.stringify(balasan), { status: 200, headers: { "content-type": "application/json" } });
  };
  if (cfg.akun) {
    w.ethereum = {
      request: async ({ method }: { method: string }) => {
        if (method === "eth_accounts" || method === "eth_requestAccounts") return [cfg.akun];
        if (method === "eth_chainId") return `0x${cfg.chainId.toString(16)}`;
        throw new Error(`dompet tiruan tidak mengenal ${method}`);
      },
      on: () => undefined,
      removeListener: () => undefined,
    };
  }
}

/** Diukur di halaman sesudah layar siap. Hanya JavaScript biasa, karena dijalankan Chrome. */
async function ukurLayar(cfg: { nama: string; siap: { teks: string[]; selektor: string; jumlah: number }; aksi?: string }) {
  const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));
  // bundel aplikasi dibaca lewat \\wsl.localhost dan bisa lambat saat tes lain berjalan, sama dengan tes landing
  const sampai = async (f: () => unknown, batas = 240000) => {
    const t0 = Date.now();
    while (!f()) {
      if (Date.now() - t0 > batas) return false;
      await tunggu(100);
    }
    return true;
  };
  const nama = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} "${(el.textContent ?? "").trim().slice(0, 50)}"`;
  const galatHalaman: string[] = [];
  addEventListener("error", (e) => galatHalaman.push(String(e.error?.stack ?? e.message).slice(0, 600)));
  addEventListener("unhandledrejection", (e) => galatHalaman.push(String(e.reason?.stack ?? e.reason).slice(0, 600)));
  const hasil: Record<string, unknown> = { nama: cfg.nama, lebar: innerWidth, galatHalaman, gerakDikurangi: matchMedia("(prefers-reduced-motion: reduce)").matches };
  try {
    const teksAkar = () => (document.getElementById("root") as HTMLElement | null)?.innerText ?? "";
    hasil.siap = await sampai(() => cfg.siap.teks.every((t) => teksAkar().includes(t)) && document.querySelectorAll(cfg.siap.selektor).length >= cfg.siap.jumlah);
    // layar yang tidak pernah siap dilaporkan apa adanya oleh periksaUmum (dengan teks layarnya), bukan sebagai galat
    // dari langkah berikutnya
    if (cfg.aksi === "ukuran-salah" && hasil.siap) {
      const label = [...document.querySelectorAll("label.isian")].find((l) => l.querySelector("span")?.textContent === "Jumlah anggota")!;
      const input = label.querySelector("input")!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "abc");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      hasil.kotakSalah = await sampai(() => document.querySelector(".info.perhatian"), 10000);
    }
    // Dulu: tunggu tetap 1,5 detik. Diganti menunggu kondisi, karena yang ditunggu tidak punya jadwal pasti di Chrome
    // headless dengan waktu virtual: kelas gulung kartu Selamat (IntersectionObserver) muncul 0 sampai 14,6 detik
    // sesudah layar siap, dan data yang dibaca menyusul (Uangku, potongan, amplop) bisa datang belakangan.
    await document.fonts.ready;
    if (document.querySelector(".selamat")) hasil.gulungMuncul = await sampai(() => document.querySelector(".selamat.gulung"), 60000);
    // isi halaman dianggap selesai kalau tidak ada perubahan DOM selama 5 pemeriksaan berturut-turut
    let ubahan = 0;
    const pengamat = new MutationObserver((m) => (ubahan += m.length));
    pengamat.observe(document.getElementById("root")!, { subtree: true, childList: true, attributes: true, characterData: true });
    let terakhir = -1;
    let tenang = 0;
    hasil.stabil = await sampai(() => {
      tenang = ubahan === terakhir && document.fonts.status === "loaded" ? tenang + 1 : 0;
      terakhir = ubahan;
      return tenang >= 5;
    }, 60000);
    pengamat.disconnect();
    const akar = document.getElementById("root")!;
    hasil.teks = teksAkar();
    hasil.lebarGulir = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    hasil.fontSiap = document.fonts.check("16px Anton") && document.fonts.check('16px "DM Sans"');
    hasil.tema = document.querySelector('meta[name="theme-color"]')?.getAttribute("content");
    const bilah = document.querySelector(".bilah");
    hasil.latarBilah = bilah ? getComputedStyle(bilah).backgroundColor : undefined;

    const UNGU = "rgb(60, 13, 37)";
    const ORANYE = "rgb(255, 106, 77)";
    const STATUS = ["rgb(0, 121, 86)", "rgb(149, 61, 0)", "rgb(191, 0, 15)"];
    const KREM = ["rgb(255, 248, 232)", "rgb(255, 239, 210)"];
    const UANG = /\d[\d.,]*\s+\S*QUSDC/;
    const latarEfektif = (el: Element) => {
      for (let a: Element | null = el; a; a = a.parentElement) {
        const bg = getComputedStyle(a).backgroundColor;
        if (bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
      }
      return getComputedStyle(document.body).backgroundColor;
    };
    const teksSendiri = (el: Element) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join("").trim();
    const keluar: string[] = [];
    const angkaSalah: string[] = [];
    const statusSalahLatar: string[] = [];
    const oranyeSalah: string[] = [];
    const garisKiri: string[] = [];
    let diperiksa = 0;
    for (const el of [...akar.querySelectorAll("*")]) {
      if (el.closest(".sr-only") || !el.getClientRects().length) continue;
      const gs = getComputedStyle(el);
      const teks = teksSendiri(el);
      if (teks) {
        diperiksa++;
        const r = el.getBoundingClientRect();
        if (r.left < -0.5 || r.right > innerWidth + 0.5) keluar.push(`keluar layar ${Math.round(r.left)}..${Math.round(r.right)}: ${nama(el)}`);
        if (gs.display !== "inline" && el.scrollWidth > el.clientWidth + 1) keluar.push(`teks terpotong ${el.scrollWidth}>${el.clientWidth}: ${nama(el)}`);
        if (UANG.test(teks) && (!gs.fontFamily.startsWith('"DM Sans"') || !gs.fontVariantNumeric.includes("tabular-nums"))) angkaSalah.push(`${gs.fontFamily} ${gs.fontVariantNumeric}: ${nama(el)}`);
        if (STATUS.includes(gs.color) && !KREM.includes(latarEfektif(el))) statusSalahLatar.push(`${gs.color} di ${latarEfektif(el)}: ${nama(el)}`);
        if (latarEfektif(el) === ORANYE && gs.color !== UNGU) oranyeSalah.push(`${gs.color}: ${nama(el)}`);
      }
      const kiri = parseFloat(gs.borderLeftWidth);
      if (kiri > 0 && (kiri !== parseFloat(gs.borderTopWidth) || gs.borderLeftColor !== gs.borderTopColor || kiri >= 3)) garisKiri.push(`${gs.borderLeftWidth} ${gs.borderLeftColor}: ${nama(el)}`);
    }
    hasil.diperiksa = diperiksa;
    hasil.keluar = keluar;
    hasil.angkaSalah = angkaSalah;
    hasil.statusSalahLatar = statusSalahLatar;
    hasil.oranyeSalah = oranyeSalah;
    hasil.garisKiri = garisKiri;
    // alamat pendek harus satu baris
    hasil.alamat = [...akar.querySelectorAll(".alamat-pendek")].map((el) => {
      const rentang = document.createRange();
      rentang.selectNodeContents(el);
      const baris = new Set([...rentang.getClientRects()].filter((k) => k.width > 0).map((k) => Math.round(k.top)));
      return `${baris.size === 1 ? "utuh" : "patah"} ${(el.textContent ?? "").trim()}`;
    });
    // target sentuh, kecuali tautan di tengah kalimat (pengecualian WCAG untuk tautan sebaris)
    hasil.targetKecil = [...akar.querySelectorAll("button, a[href], input, textarea, select, summary, li.bisa-ditekan")]
      .filter((el) => el.getClientRects().length && !el.closest(".sr-only"))
      .filter((el) => !(el.tagName === "A" && (el.parentElement?.textContent ?? "").trim().length > (el.textContent ?? "").trim().length + 1))
      .map((el) => [el, el.getBoundingClientRect()] as const)
      .filter(([, r]) => r.width < 44 || r.height < 44)
      .map(([el, r]) => `${Math.round(r.width)}x${Math.round(r.height)} ${nama(el)}`);
    // pemberitahuan: garis 2 px keempat sisi, tanpa bayangan, tab di tepi atas
    hasil.info = [...akar.querySelectorAll(".info")].map((el) => {
      const gs = getComputedStyle(el);
      const tab = el.querySelector(".tab");
      const tanda = el.querySelector(".tanda");
      return {
        garis: [gs.borderTopWidth, gs.borderRightWidth, gs.borderBottomWidth, gs.borderLeftWidth].join(" "),
        bayangan: gs.boxShadow,
        latar: gs.backgroundColor,
        warnaTeks: gs.color,
        tab: tab?.textContent,
        teks: (el.querySelector(".isi-info")?.textContent ?? "").trim(),
        tabDiAtas: tab ? tab.getBoundingClientRect().top < el.getBoundingClientRect().top : false,
        tabAnton: tab ? getComputedStyle(tab).fontFamily.startsWith("Anton") : false,
        tanda: tanda?.textContent,
      };
    });
    // jarak kotak pemberitahuan ke tetangganya
    hasil.jarakInfo = [...akar.querySelectorAll(".info")].flatMap((el) => {
      const r = el.getBoundingClientRect();
      const tab = el.querySelector(".tab")!.getBoundingClientRect();
      const out: number[] = [];
      const seb = el.previousElementSibling;
      if (seb && seb.getClientRects().length) out.push(Math.round(tab.top - seb.getBoundingClientRect().bottom));
      const ses = el.nextElementSibling;
      if (ses && ses.getClientRects().length) out.push(Math.round(ses.getBoundingClientRect().top - r.bottom));
      return out;
    });
    // status: titik berwarna dan kata
    hasil.status = [...akar.querySelectorAll(".status")].map((el) => {
      const titik = el.querySelector(".titik");
      // kata = teks status tanpa isi titik ("!") dan tanpa teks khusus pembaca layar
      const kata = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join("").trim();
      return { kata, titik: !!titik && titik.getBoundingClientRect().width > 0, warna: titik ? getComputedStyle(titik).backgroundColor : "" };
    });
    hasil.tombolUtama = [...akar.querySelectorAll("button.utama")].filter((b) => b.getClientRects().length && !(b as HTMLButtonElement).disabled).length;
    const tombol = akar.querySelector("button.utama, button.kedua");
    hasil.transisiTombol = tombol ? getComputedStyle(tombol).transitionDuration : undefined;
    const selamat = akar.querySelector(".selamat");
    hasil.selamat = selamat ? { kelas: [...selamat.classList], animasi: getComputedStyle(selamat).animationName, latar: getComputedStyle(selamat).backgroundColor } : undefined;
    // C: status anggota selalu di bawah nama, pendek atau panjang
    hasil.statusAnggota = [...akar.querySelectorAll("ul.daftar li")]
      .filter((li) => li.querySelector(".status") && li.querySelector(".nama > b"))
      .map((li) => {
        const st = li.querySelector(".status")!;
        const kata = [...st.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join("").trim();
        const bawahNama = !!st.closest(".nama") && st.getBoundingClientRect().top >= li.querySelector(".nama > b")!.getBoundingClientRect().bottom - 0.5;
        return { kata, bawahNama };
      });
    // M: label tombol yang memuat jumlah uang tidak patah baris (baris = kelompok kotak teks dengan tepi atas berbeda)
    hasil.tombolUang = [...akar.querySelectorAll("button.utama, button.kedua")]
      .filter((b) => b.getClientRects().length && UANG.test(b.textContent ?? ""))
      .map((b) => {
        const r = document.createRange();
        r.selectNodeContents(b);
        const atas = [...r.getClientRects()].filter((k) => k.width > 0).map((k) => k.top).sort((x, y) => x - y);
        const baris = atas.filter((t, i) => i === 0 || t - atas[i - 1]! > 8).length;
        return { teks: (b.textContent ?? "").trim(), baris };
      });
    // F dan A: tinggi bilah atas; lalu halaman di-scroll supaya isi ada di bawah bilah, dan titik tepat di atas garis
    // bawah bilah harus milik bilah. Halaman dipanjangkan dulu supaya layar pendek juga bisa di-scroll.
    const bilahEl = document.querySelector(".bilah")!;
    hasil.tinggiBilah = Math.round(bilahEl.getBoundingClientRect().height * 10) / 10;
    document.body.style.minHeight = `${document.documentElement.scrollHeight + 2000}px`;
    scrollTo(0, 600);
    await sampai(() => Math.round(scrollY) === 600, 10000);
    const rb = bilahEl.getBoundingClientRect();
    const garis = parseFloat(getComputedStyle(bilahEl).borderBottomWidth);
    hasil.titikBilah = [20, 180, 340].flatMap((x) =>
      [1, 3, 6].map((dy) => {
        const y = rb.bottom - garis - dy;
        const atasnya = document.elementFromPoint(x, y);
        const isiDiBelakang = document.elementsFromPoint(x, y).some((z) => z !== akar && akar.contains(z) && !bilahEl.contains(z));
        return { x, dy, milikBilah: !!atasnya && bilahEl.contains(atasnya), isiDiBelakang };
      }),
    );
    hasil.tidakDikenal = (window as unknown as { __tidakDikenal: string[] }).__tidakDikenal;
  } catch (e) {
    hasil.galat = String((e as Error)?.stack ?? e);
  }
  parent.postMessage(JSON.stringify(hasil), "*");
}

interface HasilLayar {
  nama: string;
  lebar: number;
  gerakDikurangi: boolean;
  galat?: string;
  galatHalaman: string[];
  siap: boolean;
  kotakSalah?: boolean;
  teks: string;
  lebarGulir: number;
  fontSiap: boolean;
  tema: string;
  latarBilah: string;
  diperiksa: number;
  keluar: string[];
  angkaSalah: string[];
  statusSalahLatar: string[];
  oranyeSalah: string[];
  garisKiri: string[];
  alamat: string[];
  targetKecil: string[];
  info: { garis: string; bayangan: string; latar: string; warnaTeks: string; tab: string; teks: string; tabDiAtas: boolean; tabAnton: boolean; tanda: string }[];
  jarakInfo: number[];
  status: { kata: string; titik: boolean; warna: string }[];
  tombolUtama: number;
  transisiTombol?: string;
  selamat?: { kelas: string[]; animasi: string; latar: string };
  gulungMuncul?: boolean;
  stabil: boolean;
  tidakDikenal: string[];
  statusAnggota: { kata: string; bawahNama: boolean }[];
  tombolUang: { teks: string; baris: number }[];
  tinggiBilah: number;
  titikBilah: { x: number; dy: number; milikBilah: boolean; isiDiBelakang: boolean }[];
}

async function jalankan(s: Skenario, mode: "gerak" | "tanpa-gerak"): Promise<HasilLayar> {
  const { panggilan, log } = tiruanRpc(s);
  const simpan: Record<string, string> = { [`kocok:nama:${J.chainId}`]: JSON.stringify({ [B.toLowerCase()]: NAMA_PANJANG }) };
  if (s.akun) simpan["kocok:dompet-terakhir"] = "bawaan";
  const cfgTiruan = { hash: s.hash, akun: s.akun, blok: numberToHex(BLOK), waktu: numberToHex(T), chainId: J.chainId, panggilan, log, simpan };
  const cfgUkur = { nama: s.nama, siap: s.siap, aksi: s.aksi };
  const html = readFileSync(join(DIST, "index.html"), "utf8")
    .replace("<head>", `<head><script>(${pasangTiruan.toString()})(${JSON.stringify(cfgTiruan)})</script>`)
    .replace("</body>", `<script>(${ukurLayar.toString()})(${JSON.stringify(cfgUkur)})</script></body>`);
  const berkas = `layar-${s.nama}-${mode}.html`;
  writeFileSync(join(DIST, berkas), html);
  const flag = [mode === "gerak" ? "--force-prefers-no-reduced-motion" : "--force-prefers-reduced-motion"];
  return JSON.parse(await ukurDiIframe({ dir: DIST, anak: berkas, lebar: 360, tinggi: 800, flag, virtualMs: 600_000 })) as HasilLayar;
}

/** Berlaku di semua layar. */
function periksaUmum(h: HasilLayar) {
  assert.equal(h.galat, undefined, `${h.galat}\n${h.galatHalaman.join("\n")}`);
  assert.deepEqual(h.galatHalaman, []);
  assert.equal(h.siap, true, `layar ${h.nama} tidak pernah siap. Teks:\n${h.teks}\nRPC tidak dikenal: ${h.tidakDikenal?.join("\n")}`);
  assert.equal(h.stabil, true, `isi layar ${h.nama} terus berubah, tidak pernah tenang`);
  assert.deepEqual(h.tidakDikenal, [], "aplikasi meminta data yang tidak ada di tiruan");
  assert.equal(h.lebar, 360);
  assert.ok(h.lebarGulir <= 360, `lebar gulir ${h.lebarGulir} px`);
  assert.ok(h.diperiksa > 20, `hanya ${h.diperiksa} elemen teks diperiksa`);
  assert.deepEqual(h.keluar, [], "ada teks yang keluar layar atau terpotong");
  for (const a of h.alamat) assert.match(a, /^utuh /, `alamat patah: ${a}`);
  assert.deepEqual(h.targetKecil, [], "target sentuh di bawah 44 x 44 px");
  assert.deepEqual(h.angkaSalah, [], "angka uang tidak memakai DM Sans dengan angka rata");
  assert.deepEqual(h.statusSalahLatar, [], "warna status di luar latar krem atau krem tua");
  assert.deepEqual(h.oranyeSalah, [], "teks selain ungu di atas oranye");
  assert.deepEqual(h.garisKiri, [], "ada garis kiri aksen");
  assert.ok(h.tombolUtama <= 1, `${h.tombolUtama} tombol utama oranye di satu layar`);
  assert.equal(h.fontSiap, true, "Anton atau DM Sans tidak termuat");
  assert.equal(h.tema, WARNA_TEMA.aplikasi);
  assert.equal(h.latarBilah, "rgb(255, 248, 232)", "bilah atas belum krem");
  for (const i of h.info) {
    assert.equal(i.garis, "2px 2px 2px 2px", "garis pemberitahuan harus 2 px di keempat sisi");
    assert.equal(i.bayangan, "none", "pemberitahuan tidak boleh berbayangan");
    assert.equal(i.latar, "rgb(255, 239, 210)", "latar pemberitahuan krem tua");
    assert.equal(i.warnaTeks, "rgb(60, 13, 37)", "teks pemberitahuan ungu");
    assert.ok(["Perhatian", "Penting", "Beres"].includes(i.tab), `label tab ${i.tab}`);
    assert.equal(i.tabDiAtas, true, "label tab harus di tepi atas kotak");
    assert.equal(i.tabAnton, true);
  }
  for (const j of h.jarakInfo) assert.ok(j >= 12, `jarak kotak pemberitahuan ke tetangganya hanya ${j} px`);
  for (const st of h.status) {
    assert.equal(st.titik, true, `status tanpa titik: ${st.kata}`);
    assert.ok(st.kata.length > 0, "status tanpa kata");
    assert.doesNotMatch(st.kata, /^!/, `tanda ! masih di depan kata: ${st.kata}`);
  }
  periksaPratinjau(h);
}

/** Pemeriksaan uji pratinjau desain, juga untuk beranda. */
function periksaPratinjau(h: HasilLayar) {
  // A
  assert.equal(h.titikBilah.length, 9);
  for (const t of h.titikBilah) assert.equal(t.milikBilah, true, `${h.nama}: titik x=${t.x}, ${t.dy} px di atas garis bawah bilah bukan milik bilah`);
  assert.ok(h.titikBilah.every((t) => t.isiDiBelakang), `${h.nama}: tidak ada isi halaman di belakang bilah, pemeriksaan A tidak bermakna`);
  // C
  for (const s of h.statusAnggota) assert.equal(s.bawahNama, true, `${h.nama}: status "${s.kata}" tidak di bawah nama`);
  // M
  for (const b of h.tombolUang) assert.equal(b.baris, 1, `${h.nama}: label tombol patah ${b.baris} baris: ${b.teks}`);
}

test("layar aplikasi di Chrome 360 px dengan token desain baru", { timeout: 1_800_000 }, async (t) => {
  assert.ok(existsSync(join(DIST, ".vite/manifest.json")), "dist-tampilan belum ada: jalankan lewat npm run test:tampilan, yang membuat build-nya dulu");
  if (!CHROME) {
    t.skip("Chrome tidak ditemukan");
    return;
  }
  const [terpanjang, selamat, buat, pemberitahuan, selesai, menunggu] = SKENARIO as [Skenario, Skenario, Skenario, Skenario, Skenario, Skenario];

  await t.test("beranda: bilah atas pendek dan buram", async (t2) => {
    const h = await jalankan(BERANDA, "tanpa-gerak");
    assert.equal(h.galat, undefined, `${h.galat}\n${h.galatHalaman.join("\n")}`);
    assert.equal(h.siap, true, `beranda tidak pernah siap. Teks:\n${h.teks}`);
    assert.deepEqual(h.tidakDikenal, []);
    assert.ok(h.lebarGulir <= 360);
    assert.deepEqual(h.keluar, []);
    assert.deepEqual(h.targetKecil, []);
    periksaPratinjau(h);
    // F: yang lengket hanya Kocok dan nama jaringan; tagline ikut isi halaman
    t2.diagnostic(`tinggi bilah atas beranda di 360 px: ${h.tinggiBilah} px`);
    console.log(`tinggi bilah atas beranda di 360 px: ${h.tinggiBilah} px`);
    assert.ok(h.tinggiBilah < 90, `bilah beranda ${h.tinggiBilah} px`);
  });

  await t.test("grup dengan status anggota terpanjang", async (t2) => {
    const h = await jalankan(terpanjang, "tanpa-gerak");
    periksaUmum(h);
    t2.diagnostic(`tinggi bilah atas layar grup di 360 px: ${h.tinggiBilah} px`);
    console.log(`tinggi bilah atas layar grup di 360 px: ${h.tinggiBilah} px`);
    assert.ok(!h.teks.includes("Ajak anggota"), "grup penuh dan berjalan tidak boleh menampilkan Ajak anggota");
    assert.ok(h.teks.includes(TERPANJANG));
    assert.ok(h.status.some((s) => s.kata === TERPANJANG), "status terpanjang tampil dengan titik");
    assert.ok(h.alamat.some((a) => a.toLowerCase().includes("0x4143...cba7")), `alamat tanpa nama tidak diuji: ${h.alamat.join(", ")}`);
    // waktu setor sudah lewat: tidak ada yang bisa dilakukan lagi, jadi Perhatian, bukan Penting (poin N)
    assert.ok(h.info.some((i) => i.tab === "Perhatian"), "kotak Perhatian untuk anggota yang tidak setor");
  });

  await t.test("kartu Selamat, gerak dikurangi: langsung tampil tanpa animasi", async () => {
    const h = await jalankan(selamat, "tanpa-gerak");
    periksaUmum(h);
    assert.equal(h.gerakDikurangi, true);
    assert.equal(h.selamat?.latar, "rgb(255, 240, 179)", "kartu Selamat kuning muda");
    assert.equal(h.selamat?.animasi, "none");
    assert.equal(h.transisiTombol, "0s", "transisi tombol harus mati saat gerak dikurangi");
    // C: status pendek juga di bawah nama
    assert.ok(h.statusAnggota.some((s) => s.kata.length <= 14), `tidak ada status pendek: ${h.statusAnggota.map((s) => s.kata).join(", ")}`);
    // M: tombol Setor dengan jumlah uang diukur
    assert.ok(h.tombolUang.some((b) => b.teks === "Setor 100 MockQUSDC"), `tombol Setor tidak terukur: ${JSON.stringify(h.tombolUang)}`);
    assert.match(h.teks, /Bisa ditarik sekarang: 197 MockQUSDC|197 MockQUSDC/);
    // halaman dimuat dari nama host uji, bukan situs resmi: kotak keamanan di dekat tombol Setor harus tetap Penting
    assert.ok(h.info.some((i) => i.tab === "Penting" && i.teks.includes("Ini bukan situs resmi Kocok")), `kotak keamanan bukan Penting: ${JSON.stringify(h.info.map((i) => [i.tab, i.teks.slice(0, 40)]))}`);
    assert.ok(h.info.filter((i) => i.tab === "Penting").every((i) => i.teks.includes("Ini bukan situs resmi Kocok")), "kotak Penting lain di layar Selamat");
  });

  await t.test("kartu Selamat, gerak normal: terbuka seperti gulungan", async () => {
    const h = await jalankan(selamat, "gerak");
    periksaUmum(h);
    assert.equal(h.gerakDikurangi, false);
    assert.ok(h.selamat?.kelas.includes("gulung"), `kartu Selamat tidak terbuka: ${h.selamat?.kelas.join(" ")}`);
    assert.equal(h.selamat?.animasi, "buka-gulungan");
    assert.notEqual(h.transisiTombol, "0s");
  });

  await t.test("buat grup dengan angka yang salah", async () => {
    const h = await jalankan(buat, "tanpa-gerak");
    periksaUmum(h);
    assert.equal(h.kotakSalah, true, "kotak Perhatian untuk angka yang salah tidak muncul");
    assert.ok(h.teks.includes("Ada angka yang belum benar."));
  });

  await t.test("grup selesai: Ajak anggota hilang, Bisa ditarik sekali, judul pemenang terpisah dari alamat", async () => {
    const h = await jalankan(selesai, "tanpa-gerak");
    periksaUmum(h);
    assert.ok(!h.teks.includes("Ajak anggota"), "grup selesai tidak boleh menampilkan Ajak anggota");
    assert.equal(h.teks.match(/Bisa ditarik sekarang/g)?.length, 1, "Bisa ditarik sekarang harus tampil sekali");
    assert.ok(!h.teks.includes("Arisan sudah selesai. Tekan"), "petunjuk tombol mengulang judul Arisan selesai");
    assert.match(h.teks, /Pemenang putaran 3\n+0x5a0b\.\.\.ba32/i, "alamat pemenang harus di baris sendiri di bawah judul");
    assert.match(h.teks, /lewat antrean/);
    assert.deepEqual(h.tombolUang.map((b) => b.teks), ["Tarik 100 MockQUSDC"]);
  });

  await t.test("grup menunggu anggota: Ajak anggota tampil, tombol gabung terpanjang satu baris", async () => {
    const h = await jalankan(menunggu, "tanpa-gerak");
    periksaUmum(h);
    assert.ok(h.teks.includes("Ajak anggota"));
    assert.deepEqual(h.tombolUang.map((b) => b.teks), ["Gabung, titip 1.000 MockQUSDC"]);
  });

  await t.test("layar dengan kotak pemberitahuan", async () => {
    const h = await jalankan(pemberitahuan, "tanpa-gerak");
    periksaUmum(h);
    assert.deepEqual(h.info.map((i) => i.tab).sort(), ["Perhatian", "Perhatian"]);
    assert.ok(h.info.every((i) => i.tanda === "!"));
    assert.ok(h.jarakInfo.length >= 2, "jarak kotak ke tetangganya tidak terukur");
  });
});

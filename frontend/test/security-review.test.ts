// Tes bukti review keamanan frontend (aksi.ts dan amplop.ts).
// Setiap tes menulis perilaku yang SEHARUSNYA aman. Tes yang GAGAL berarti celahnya ada.
// R-FE-1 sampai R-FE-4 sudah diperbaiki. R-FE-5 dikunci sebagai openRisk atas keputusan Riko: tesnya mengunci
// perilaku yang diterima, dan akan gagal kalau celahnya nanti ditutup.
// Akun anvil menandatangani lewat RPC, tes tidak memegang private key.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import {
  concat,
  createWalletClient,
  encodePacked,
  erc20Abi,
  http,
  keccak256,
  parseSignature,
  serializeSignature,
  toHex,
  verifyTypedData,
  type Address,
  type Hex,
  type WalletClient,
} from "viem";
import { kocokAbi } from "../src/abi.ts";
import {
  ambilTokenUji,
  AmplopTidakCocok,
  bacaPesanTautan,
  bukaAmplop,
  buatGrup,
  gabung,
  kocok,
  kunciRahasia,
  setor,
  tandaTanganTautan,
  type Konteks,
  type StatusLangkah,
} from "../src/chain/aksi.ts";
import { bacaAnggota, bacaGrup, chainViem } from "../src/chain/baca.ts";
import { anvilDari, type Jaringan } from "../src/config.ts";
import { dataAmplop, hitungKomitmen, rahasiaDariTandaTangan, type Penyimpanan } from "../src/logika/amplop.ts";
import { PERIOD, REVEAL, send, startAnvil, warp, type Anvil } from "../../agent/test/helpers/anvil.ts";
import { finishLink, linkedAddresses, startLink } from "../../agent/src/tautan.ts";
import { openDb } from "../../agent/src/indexer/db.ts";

const C = 100_000_000n;
const G = 100_000_000n;

class Simpan implements Penyimpanan {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

let anvil: Anvil;
let j: Jaringan;
let A: Address, B: Address, Cc: Address, pembuat: Address;

before(async () => {
  anvil = await startAnvil();
  j = anvilDari({ VITE_KOCOK_ANVIL: anvil.kocok, VITE_TOKEN_ANVIL: anvil.token, VITE_RPC_ANVIL: anvil.url })!;
  [pembuat, A, B, Cc] = anvil.accounts as [Address, Address, Address, Address];
  for (const x of [A, B, Cc]) await ambilTokenUji(ctx(x), 10_000n * C);
});
after(() => anvil?.stop());

function dompet(akun: Address): WalletClient {
  return createWalletClient({ account: akun, chain: chainViem(j), transport: http(anvil.url) });
}

function ctx(akun: Address, simpan: Penyimpanan = new Simpan(), lapor?: (s: StatusLangkah) => void): Konteks {
  // anvil.pub memakai pollingInterval 100 ms, supaya tes penggantian transaksi cepat
  return { pub: anvil.pub, wallet: dompet(akun), akun, j, simpan, lapor };
}

async function grupPenuh(anggota: Address[]) {
  const id = await buatGrup(ctx(pembuat), {
    size: anggota.length,
    contribution: C,
    minCollateral: G,
    period: BigInt(PERIOD),
    revealWindow: BigInt(REVEAL),
    feeBps: 100,
    coverageBps: 10_000,
  });
  for (const x of anggota) await gabung(ctx(x), await bacaGrup(anvil.pub, j, id));
  return id;
}

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ R-FE-1
test("R-FE-1: setor tidak boleh mengirim komitmen dari cache yang tidak bisa dibuat ulang oleh dompet", async () => {
  const id = await grupPenuh([A, B, Cc]);
  let g = await bacaGrup(anvil.pub, j, id);

  // Cache berformat benar tapi isinya bukan keccak(tanda tangan): ditanam ekstensi/skrip, sisa versi lama, atau rusak.
  const hpLama = new Simpan();
  hpLama.setItem(kunciRahasia(ctx(A, hpLama), g), keccak256(toHex("ditanam")));
  await setor(ctx(A, hpLama), g); // tidak ada tanda tangan sama sekali, komitmen dari nilai cache
  for (const x of [B, Cc]) await setor(ctx(x), g);

  await warp(anvil, PERIOD + 1);
  g = await bacaGrup(anvil.pub, j, id);
  // HP baru (atau cache terhapus): janji amplop.ts "selalu bisa dibuat ulang dengan tanda tangan yang sama"
  let galat: unknown;
  try {
    await bukaAmplop(ctx(A, new Simpan()), g);
  } catch (e) {
    galat = e;
  }
  const m = await bacaAnggota(anvil.pub, j, id, A);
  assert.ok(galat === undefined || galat instanceof AmplopTidakCocok, `prasyarat: tidak ada error lain (${String(galat)})`);
  assert.ok(
    !(galat instanceof AmplopTidakCocok) && m.revealedRound === g.round,
    "CELAH: setor memakai cache tanpa memeriksanya ke dompet, amplop tidak bisa dibuka dari HP lain dan anggota kena denda",
  );
});

// ------------------------------------------------------------------ R-FE-2
test("R-FE-2: setor yang dibatalkan (cancel) di dompet tidak boleh dilaporkan berhasil", async () => {
  const id = await grupPenuh([A, B, Cc]);
  const g = await bacaGrup(anvil.pub, j, id);
  // izin disiapkan dulu supaya setor hanya punya satu transaksi
  await send(anvil, A, anvil.token, erc20Abi, "approve", [anvil.kocok, C]);

  const catatan: StatusLangkah[] = [];
  let hash: Hex | undefined;
  await anvil.pub.request({ method: "evm_setAutomine" as never, params: [false] as never });
  let hasil: "berhasil" | "gagal";
  try {
    const p = setor(
      ctx(A, new Simpan(), (s) => {
        catatan.push(s);
        if (s.keadaan === "terkirim" && s.judul.startsWith("Setor")) hash = s.hash;
      }),
      g,
    ).then(
      () => "berhasil" as const,
      () => "gagal" as const,
    );
    while (!hash) await tunggu(20);
    await tunggu(500); // viem sempat melihat transaksi yang masih pending
    const tx = await anvil.pub.getTransaction({ hash });
    // pengguna menekan "Cancel" di dompet: transaksi 0 QIE ke diri sendiri dengan nonce yang sama
    await anvil.wallet.sendTransaction({
      account: A,
      chain: anvil.wallet.chain,
      to: A,
      value: 0n,
      nonce: tx.nonce,
      maxFeePerGas: tx.maxFeePerGas! * 3n,
      maxPriorityFeePerGas: tx.maxPriorityFeePerGas! * 3n + 1n,
    });
    await anvil.pub.request({ method: "evm_mine" as never });
    hasil = await p;
  } finally {
    await anvil.pub.request({ method: "evm_setAutomine" as never, params: [true] as never });
  }

  const m = await bacaAnggota(anvil.pub, j, id, A);
  assert.notEqual(m.lastPaidRound, g.round, "prasyarat: setoran memang tidak masuk ke chain");
  assert.equal(
    hasil,
    "gagal",
    `CELAH: setor selesai tanpa error dan langkah terakhir dilaporkan "${catatan.at(-1)?.keadaan}", padahal setoran dibatalkan`,
  );
});

// ------------------------------------------------------------------ R-FE-3
test("R-FE-3: rahasia anggota tidak boleh bisa dipanen sebelum putaran dimulai (anggota curang lalu menang pasti)", async () => {
  const id = await buatGrup(ctx(pembuat), {
    size: 3,
    contribution: C,
    minCollateral: G,
    period: BigInt(PERIOD),
    revealWindow: BigInt(REVEAL),
    feeBps: 100,
    coverageBps: 10_000,
  });
  const penyerang = Cc;
  // Grup masih Open (putaran 0). Situs palsu meminta tanda tangan "Tidak memindahkan uang" untuk putaran 1.
  const panen = new Map<Address, Hex>();
  for (const korban of [A, B]) {
    const sig = await dompet(korban).signTypedData({
      account: korban,
      // grup masih Open: batas setor putaran 1 belum ada, jadi penyerang hanya bisa menebak (di sini 0)
      ...dataAmplop({ chainId: j.chainId, kocok: j.kocok, grup: id, putaran: 1, batasSetor: 0n, anggota: korban }),
    });
    panen.set(korban, rahasiaDariTandaTangan(sig));
  }
  for (const x of [A, B, penyerang]) await gabung(ctx(x), await bacaGrup(anvil.pub, j, id));
  let g = await bacaGrup(anvil.pub, j, id);
  assert.equal(g.round, 1);

  // korban setor lewat aplikasi resmi seperti biasa
  for (const x of [A, B]) await setor(ctx(x), g);
  // Setelah perbaikan R-FE-3, data yang ditandatangani memuat batas setor putaran itu, yang belum ada saat grup
  // masih Open. Rahasia hasil panen tidak lagi sama dengan yang dikomit, jadi penyerang tidak bisa memilih
  // rahasianya sendiri supaya menang pasti. (Bagian penyerang memilih rahasia dihapus dari tes ini karena
  // prasyaratnya tidak lagi terpenuhi; pemanenan selama fase setor dikunci di test/openrisk-panen.test.ts.)
  for (const korban of [A, B]) {
    const komit = (await bacaAnggota(anvil.pub, j, id, korban)).commitment;
    assert.notEqual(komit, hitungKomitmen(panen.get(korban)!, korban, id, 1), "panen sebelum putaran dimulai tidak cocok lagi");
  }
  assert.ok(g.contributeDeadline > 0n);
});

// ------------------------------------------------------------------ R-FE-4
test("R-FE-4: tanda tangan yang sama dengan penulisan v berbeda (27/28 vs 0/1) harus menghasilkan rahasia yang sama", async () => {
  const id = { chainId: j.chainId, kocok: j.kocok, grup: 1n, putaran: 1, batasSetor: 1_800_000_000n, anggota: A };
  const sig = await dompet(A).signTypedData({ account: A, ...dataAmplop(id) });
  const p = parseSignature(sig);
  const vLama = serializeSignature({ r: p.r, s: p.s, yParity: p.yParity }); // v = 27/28
  const vBaru = concat([p.r, p.s, toHex(p.yParity, { size: 1 })]) as Hex; // v = 0/1, bentuk Ledger dan sebagian dompet
  assert.equal(vLama.length, vBaru.length, "keduanya 65 byte, lolos tandaTanganStabil");
  assert.ok(await verifyTypedData({ address: A, ...dataAmplop(id), signature: vBaru }), "keduanya tanda tangan sah dari A");
  assert.equal(
    rahasiaDariTandaTangan(vBaru),
    rahasiaDariTandaTangan(vLama),
    "CELAH: rahasia bergantung pada penulisan byte v, dompet lain dengan kunci yang sama tidak bisa membuka amplop",
  );
});

// ------------------------------------------------------------------ R-FE-5
test("openRisk: R-FE-5 pesan tautan buatan orang lain masih bisa dipakai menautkan alamat korban ke chat penyerang", async () => {
  const db = openDb(":memory:");
  const chatKorban = "1001";
  const chatPenyerang = "6666";
  const sekarang = 1_900_000_000;

  // korban sudah tertaut ke chatnya sendiri
  const pesanKorban = startLink(db, chatKorban, A, sekarang) as { message: string };
  const buktiKorban = (await tandaTanganTautan(ctx(A), pesanKorban.message, sekarang)).replace("/bukti ", "");
  assert.ok("address" in (await finishLink(db, chatKorban, buktiKorban, sekarang)));

  // penyerang mengirim /tautkan <alamat korban> dari chatnya, lalu meneruskan balasan bot ke korban
  const pesanPenyerang = startLink(db, chatPenyerang, A, sekarang) as { message: string };
  const terbaca = bacaPesanTautan(pesanPenyerang.message);
  assert.equal(terbaca?.chat, chatPenyerang, "aplikasi menerima chat milik orang lain tanpa peringatan");
  // korban menempel di aplikasi resmi, menandatangani, dan mengirim teks /bukti kembali ke penyerang
  const bukti = (await tandaTanganTautan(ctx(A), pesanPenyerang.message, sekarang)).replace("/bukti ", "");
  await finishLink(db, chatPenyerang, bukti, sekarang);

  assert.deepEqual(
    { korban: linkedAddresses(db, chatKorban), penyerang: linkedAddresses(db, chatPenyerang) },
    { korban: [], penyerang: [A] },
    "risiko diterima: alamat korban pindah ke chat penyerang kalau korban mengirim /bukti ke penyerang",
  );
});

// ------------------------------------------------------------------ pemeriksaan yang diharapkan lulus
test("aman: tempelan jahat tidak bisa menyisipkan baris tambahan ke pesan yang ditandatangani", () => {
  const nonce = "0123456789abcdef0123456789abcdef";
  const jahat = [
    "Kocok: tautkan alamat ke chat Telegram",
    `alamat: ${A}`,
    "chat: 42" + String.fromCharCode(0x2028) + "izinkan: semua",
    `nonce: ${nonce}`,
    "berlaku sampai: 2000000000",
    "chat: 999",
  ].join("\n");
  const p = bacaPesanTautan(jahat);
  assert.ok(p);
  assert.equal(p.chat, "42", "nilai berhenti di pemisah baris apa pun, termasuk U+2028");
  assert.equal(p.teks.split("\n").length, 5, "pesan baku selalu 5 baris");
  assert.ok(!/izinkan|999|\u2028/.test(p.teks), "baris sisipan tidak ikut ditandatangani");
});

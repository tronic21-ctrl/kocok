import { test } from "node:test";
import assert from "node:assert/strict";
import { hashTypedData, type Address, type Hex } from "viem";
import { kocokAbi } from "../src/abi.ts";
import {
  bacaCache,
  cocokkan,
  dataAmplop,
  hitungKomitmen,
  kunciCache,
  statusDompet,
  tandaTanganStabil,
  TUJUAN_AMPLOP,
  type IdAmplop,
} from "../src/logika/amplop.ts";
import { daftarAksi, faseGrup, jumlahApprove, langkahSetor, periksaGrup, wouldBeFined } from "../src/logika/aturan.ts";
import { bacaJumlah, durasi, qusdc } from "../src/logika/format.ts";
import { TERJEMAHAN_GALAT, terjemahkanGalat } from "../src/logika/galat.ts";
import { STATUS, type Anggota, type Grup } from "../src/logika/tipe.ts";
import { wouldBeFined as wouldBeFinedAgent } from "../../agent/src/pengingat/jadwal.ts";

const KOCOK = "0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A" as Address;
const ANGGOTA = "0x1111111111111111111111111111111111111111" as Address;
const ID: IdAmplop = { chainId: 1983, kocok: KOCOK, grup: 7n, putaran: 2, batasSetor: 1_800_000_000n, anggota: ANGGOTA };
const C = 100_000_000n;

class PenyimpananTes {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

// ---------------------------------------------------------------- amplop

test("tujuan amplop persis dan ikut masuk ke hash yang ditandatangani", () => {
  assert.equal(TUJUAN_AMPLOP, "Siapa pun yang memegang tanda tangan ini tahu isi amplopmu. Tanda tangani hanya di aplikasi Kocok resmi.");
  const data = dataAmplop(ID);
  assert.equal(data.message.tujuan, TUJUAN_AMPLOP);
  assert.deepEqual(data.domain, { name: "Kocok", version: "1", chainId: 1983, verifyingContract: KOCOK });
  assert.notEqual(hashTypedData(data), hashTypedData(dataAmplop(ID, "teks lain")), "mengubah tujuan mengubah hash");
  assert.notEqual(hashTypedData(data), hashTypedData(dataAmplop({ ...ID, chainId: 1990 })), "jaringan lain, hash lain");
  assert.notEqual(hashTypedData(data), hashTypedData(dataAmplop({ ...ID, putaran: 3 })), "putaran lain, hash lain");
  assert.notEqual(hashTypedData(data), hashTypedData(dataAmplop({ ...ID, batasSetor: ID.batasSetor + 1n })), "batas setor lain, hash lain");
});

test("dompet stabil hanya kalau dua tanda tangan sama persis dan 65 byte", () => {
  const sig65 = `0x${"ab".repeat(65)}` as Hex;
  assert.ok(tandaTanganStabil(sig65, sig65.toUpperCase().replace("0X", "0x") as Hex));
  assert.ok(!tandaTanganStabil(sig65, `0x${"cd".repeat(65)}` as Hex), "tanda tangan berubah");
  const sigKontrak = `0x${"ab".repeat(200)}` as Hex;
  assert.ok(!tandaTanganStabil(sigKontrak, sigKontrak), "dompet kontrak pintar dianggap tidak stabil");
});

test("pencocokan komitmen menolak rahasia yang salah", () => {
  const rahasia = `0x${"11".repeat(32)}` as Hex;
  const komitmen = hitungKomitmen(rahasia, ANGGOTA, 7n, 2);
  assert.ok(cocokkan(rahasia, ID, komitmen));
  assert.ok(!cocokkan(`0x${"22".repeat(32)}` as Hex, ID, komitmen));
  assert.ok(!cocokkan(rahasia, { ...ID, putaran: 3 }, komitmen));
});

test("cache amplop per jaringan, kontrak, grup, putaran, dan anggota", () => {
  const s = new PenyimpananTes();
  assert.equal(statusDompet(s, 1983, ANGGOTA), "belum-diuji");
  s.setItem(kunciCache(ID), `0x${"11".repeat(32)}`);
  assert.equal(bacaCache(s, ID), `0x${"11".repeat(32)}`);
  assert.equal(bacaCache(s, { ...ID, putaran: 3 }), undefined);
  s.setItem(kunciCache({ ...ID, grup: 8n }), "bukan-hex");
  assert.equal(bacaCache(s, { ...ID, grup: 8n }), undefined, "isi cache yang rusak diabaikan");
});

// ---------------------------------------------------------------- aturan

function grup(o: Partial<Grup> = {}): Grup {
  return {
    id: 1n,
    creator: ANGGOTA,
    size: 3,
    round: 2,
    unwonActive: 2,
    feeBps: 100,
    status: STATUS.Active,
    contribution: C,
    minCollateral: C,
    contributeDeadline: 1000n,
    revealDeadline: 1500n,
    pot: 0n,
    coverageBps: 10_000,
    deferredCount: 0,
    uncoveredDebt: 0n,
    members: [ANGGOTA],
    period: 3600n,
    revealWindow: 1800n,
    ...o,
  };
}

function anggota(o: Partial<Anggota> = {}): Anggota {
  return {
    address: ANGGOTA,
    joined: true,
    won: false,
    expelled: false,
    wonRound: 0,
    lastPaidRound: 1,
    commitRound: 1,
    revealedRound: 1,
    deferredRound: 0,
    missCount: 0,
    collateral: C,
    withheld: 0n,
    claimable: 0n,
    debt: 0n,
    credit: 0n,
    commitment: `0x${"00".repeat(32)}`,
    ...o,
  };
}

test("wouldBeFined frontend sama dengan agent untuk semua kombinasi", () => {
  for (const won of [false, true])
    for (const expelled of [false, true])
      for (const deferredRound of [0, 2])
        for (const commitRound of [1, 2])
          for (const revealedRound of [1, 2]) {
            const m = anggota({ won, expelled, deferredRound, commitRound, revealedRound });
            const row = { ...m, groupId: 1, position: 0, collateral: "0", withheld: "0", claimable: "0", debt: "0", credit: "0", updatedBlock: 0 };
            assert.equal(wouldBeFined(m, 2), wouldBeFinedAgent(row, 2));
          }
});

test("fase grup dan tombol utama mengikuti waktu blok", () => {
  const g = grup();
  assert.equal(faseGrup(g, 1000n), "setor");
  assert.equal(faseGrup(g, 1001n), "buka");
  assert.equal(faseGrup(g, 1501n), "siap-dikocok");
  assert.equal(faseGrup(grup({ status: STATUS.Open }), 0n), "menunggu-anggota");

  const belumSetor = anggota();
  assert.equal(daftarAksi(g, belumSetor, 900n)[0]?.jenis, "setor");

  const sudahSetor = anggota({ lastPaidRound: 2, commitRound: 2 });
  const buka = daftarAksi(g, sudahSetor, 1200n);
  assert.equal(buka[0]?.jenis, "buka", "penangkal R3-1: tombol buka amplop jadi yang utama");
  assert.ok(buka[0]!.utama);

  const kocok = daftarAksi(g, undefined, 1501n);
  assert.deepEqual(kocok.map((a) => a.jenis), ["kocok"], "siapa pun, termasuk bukan anggota, bisa kocok");

  const gabung = daftarAksi(grup({ status: STATUS.Open, members: [] }), undefined, 0n);
  assert.equal(gabung[0]?.jenis, "gabung");
  assert.deepEqual(daftarAksi(grup({ status: STATUS.Open }), anggota(), 0n).map((a) => a.jenis), ["keluar"]);

  const menang = anggota({ won: true, claimable: 2n * C, lastPaidRound: 2 });
  assert.ok(daftarAksi(g, menang, 900n).some((a) => a.jenis === "tarik-hadiah"));
  assert.ok(!daftarAksi(g, { ...menang, debt: 1n }, 900n).some((a) => a.jenis === "tarik-hadiah"), "berutang: hadiah menunggu grup selesai");

  const selesai = daftarAksi(grup({ status: STATUS.Completed }), anggota({ claimable: 5n }), 0n);
  assert.equal(selesai[0]?.jenis, "tarik-sisa");
});

test("approve hanya sebesar yang dibutuhkan", () => {
  assert.equal(jumlahApprove(0n, C), C);
  assert.equal(jumlahApprove(C - 1n, C), C);
  assert.equal(jumlahApprove(C, C), 0n);
});

test("langkah setor pertama 4, berikutnya 2 atau 3", () => {
  assert.equal(langkahSetor({ dompetSudahDiuji: false, adaCache: false, perluApprove: true }).total, 4);
  assert.equal(langkahSetor({ dompetSudahDiuji: true, adaCache: false, perluApprove: false }).total, 2);
  assert.equal(langkahSetor({ dompetSudahDiuji: true, adaCache: true, perluApprove: false }).total, 1);
});

test("form buat grup: galat sama dengan kontrak, peringatan fase pendek dan durasi total", () => {
  const batas = { minPeriod: 3600n, minRevealWindow: 1800n, minCoverageBps: 5000 };
  const baik = { size: 5, contribution: C, minCollateral: C, period: 3n * 86_400n, revealWindow: 86_400n, feeBps: 100, coverageBps: 10_000 };
  const ok = periksaGrup(baik, batas);
  assert.deepEqual(ok.galat, []);
  assert.equal(ok.durasiTotal, 5n * 4n * 86_400n);
  // lama arisan di field sendiri, bukan peringatan (poin H dan 3 uji pratinjau desain)
  assert.match(ok.lamaArisan, /sekitar 20 hari/);
  assert.deepEqual(ok.peringatan, [], "grup biasa tanpa peringatan");
  assert.doesNotMatch(ok.peringatan.join(" "), /kurang dari 24 jam/);

  const pendek = periksaGrup({ ...baik, period: 3600n, revealWindow: 1800n }, batas);
  assert.match(pendek.peringatan.join(" "), /Waktu setor kurang dari 24 jam/);
  assert.match(pendek.peringatan.join(" "), /Waktu buka amplop kurang dari 24 jam/);

  const salah = periksaGrup({ ...baik, size: 2, minCollateral: C - 1n, period: 60n, feeBps: 300, coverageBps: 4000 }, batas);
  assert.equal(salah.galat.length, 5);

  const lama = periksaGrup({ ...baik, size: 20, period: 5n * 86_400n }, batas);
  assert.match(lama.lamaArisan, /lebih dari 3 bulan/);
  assert.match(periksaGrup({ ...baik, coverageBps: 7000 }, batas).peringatan.join(" "), /anggota lain ikut menanggung/);
});

test("format angka dan durasi", () => {
  assert.equal(qusdc(1_234_500_000n), "1.234,5 QUSDC");
  assert.equal(qusdc(100_000_000n), "100 QUSDC");
  assert.equal(bacaJumlah("100"), 100_000_000n);
  assert.equal(bacaJumlah("1.000,5"), 1_000_500_000n);
  assert.equal(bacaJumlah("abc"), undefined);
  assert.equal(durasi(3n * 86_400n + 4n * 3600n), "3 hari 4 jam");
  assert.equal(durasi(45 * 60), "45 menit");
});

// ---------------------------------------------------------------- galat

test("setiap custom error di ABI punya terjemahan bahasa awam", () => {
  const nama = kocokAbi.filter((x) => x.type === "error").map((x) => x.name);
  assert.ok(nama.length >= 18);
  for (const n of nama) assert.ok(TERJEMAHAN_GALAT[n], `terjemahan untuk ${n}`);
});

test("terjemahan error dari rantai cause viem dan dompet", () => {
  const revert = { name: "ContractFunctionExecutionError", cause: { name: "ContractFunctionRevertedError", data: { errorName: "AlreadyPaid" } } };
  assert.equal(terjemahkanGalat(revert), "Kamu sudah setor untuk putaran ini.");
  assert.match(terjemahkanGalat({ name: "UserRejectedRequestError", code: 4001, message: "User rejected the request." }), /membatalkan di dompet/);
  assert.match(terjemahkanGalat(new Error("execution reverted: ERC20InsufficientBalance(0x..)")), /Saldo QUSDC kurang/);
  assert.match(terjemahkanGalat(new Error("insufficient funds for gas * price + value")), /Saldo QIE/);
  assert.match(terjemahkanGalat(new Error("aneh sekali")), /^Transaksi gagal: aneh sekali/);
});

test("bentuk baku tanda tangan: v 0/1 dan s tinggi menghasilkan rahasia yang sama", async () => {
  const { bentukBaku, rahasiaDariTandaTangan } = await import("../src/logika/amplop.ts");
  const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
  const r = `0x${"12".repeat(32)}` as Hex;
  const sRendah = 0x3456n;
  const biasa = `${r}${sRendah.toString(16).padStart(64, "0")}1b` as Hex; // v = 27
  const vNol = `${r}${sRendah.toString(16).padStart(64, "0")}00` as Hex; // v = 0, bentuk lain dari yang sama
  const sTinggi = `${r}${(N - sRendah).toString(16).padStart(64, "0")}1c` as Hex; // s tinggi, paritas terbalik
  assert.equal(bentukBaku(vNol), bentukBaku(biasa));
  assert.equal(bentukBaku(sTinggi), bentukBaku(biasa));
  assert.equal(rahasiaDariTandaTangan(sTinggi), rahasiaDariTandaTangan(vNol));
  const kontrak = `0x${"ab".repeat(200)}` as Hex;
  assert.equal(bentukBaku(kontrak), kontrak, "tanda tangan dompet kontrak tidak diubah");
});

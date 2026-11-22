// Layar aplikasi yang sama dengan layar-aplikasi-360.tampilan.ts, dalam bahasa Inggris (dua bahasa, tahap 1). Mesin dan
// pemeriksaannya sama (test/tampilan/layar-aplikasi.ts): tidak ada yang keluar layar, target sentuh 44 px, angka uang
// DM Sans, label tombol uang satu baris (M), tinggi bilah atas (F), titik di atas garis bilah (A), status di bawah nama
// (C). Bahasa dipilih lewat localStorage seperti pilihan pengguna. Ditambah: tombol ID / EN di bilah, label tab
// pemberitahuan dalam bahasa Inggris, dan jebakan formulir Buat grup (isian "1.000,5" menjadi "1,000.5", bukan 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { KAMUS } from "../../src/bahasa/index.ts";
import { TINGGI_VISUAL_BAHASA } from "../../src/bahasa/ukuran.ts";
import { CHROME } from "./chrome-iframe.ts";
import { BERANDA, DIST, jalankan, NAMA_PANJANG, periksaPratinjau, periksaUmum, SKENARIO, type HasilLayar, type Skenario } from "./layar-aplikasi.ts";

const EN = KAMUS.en;
const TAB = [EN.ui.info.Perhatian, EN.ui.info.Penting, EN.ui.info.Beres];
const TERPANJANG = EN.status.antreLaluMenang;
const d = EN.ui.detail;

/** Skenario versi Inggris: keadaan grup sama, teks siap dari kamus Inggris. */
function inggris(s: Skenario, siap: string[], tambahan: Partial<Skenario> = {}): Skenario {
  return { ...s, nama: `en-${s.nama}`, bahasa: "en", siap: { ...s.siap, teks: siap }, ...tambahan };
}

const [terpanjang, selamat, buat, pemberitahuan, selesai, menunggu] = SKENARIO as [Skenario, Skenario, Skenario, Skenario, Skenario, Skenario];
const EN_SKENARIO = {
  beranda: inggris(BERANDA, [EN.ui.beranda.tagline, EN.ui.beranda.bukaGrup]),
  terpanjang: inggris(terpanjang, [TERPANJANG, d.giliranKeluar, d.uangku, NAMA_PANJANG]),
  selamat: inggris(selamat, [`${d.selamat}${d.selamatPutaran(1)}`, d.uangku, "Available to withdraw"]),
  buat: inggris(buat, [EN.ui.buat.judul, "At least 1 hour", "At least 30 minutes"], { labelUkuran: EN.ui.buat.ukuran }),
  pemberitahuan: inggris(pemberitahuan, ["Nobody has opened an envelope yet", "You didn't contribute in round 1"]),
  selesai: inggris(selesai, [d.selesai, d.giliranKeluar, d.uangku, `${d.pemenang}${d.pemenangPutaran(3)}`]),
  menunggu: inggris(menunggu, [d.menungguAnggota, d.ajakAnggota, "Join, deposit"]),
};

/** Tombol bahasa di bilah: ID dan EN, EN yang aktif, dan bahasa halaman en. */
function periksaBahasa(h: HasilLayar) {
  assert.equal(h.lang, "en", `${h.nama}: bahasa halaman`);
  assert.deepEqual(h.tombolBahasa, ["ID:false", "EN:true"], `${h.nama}: tombol bahasa`);
  // tidak ada teks Indonesia yang tertinggal di layar (kecuali nama, alamat, MockQUSDC, dan Kocok)
  assert.doesNotMatch(h.teks.replace(/Kocok|MockQUSDC|Uji Ketua Panjang Sekali/g, ""), /\b(Kamu|kamu|setor|jaminan|putaran|Tarik|Gabung|Anggota|Selamat|Pemenang|Bisa ditarik)\b/, `${h.nama}: teks Indonesia di layar Inggris`);
}

test("layar aplikasi di Chrome 360 px dalam bahasa Inggris", { timeout: 1_800_000 }, async (t) => {
  assert.ok(existsSync(join(DIST, ".vite/manifest.json")), "dist-tampilan belum ada: jalankan lewat npm run test:tampilan, yang membuat build-nya dulu");
  if (!CHROME) {
    t.skip("Chrome tidak ditemukan");
    return;
  }

  await t.test("beranda: bilah atas pendek dengan tombol ID / EN", async (t2) => {
    const h = await jalankan(EN_SKENARIO.beranda, "tanpa-gerak");
    assert.equal(h.galat, undefined, `${h.galat}\n${h.galatHalaman.join("\n")}`);
    assert.equal(h.siap, true, `beranda tidak pernah siap. Teks:\n${h.teks}`);
    assert.deepEqual(h.tidakDikenal, []);
    assert.ok(h.lebarGulir <= 360);
    assert.deepEqual(h.keluar, []);
    assert.deepEqual(h.targetKecil, [], "tombol ID / EN juga minimal 44 x 44 px");
    periksaPratinjau(h);
    periksaBahasa(h);
    t2.diagnostic(`tinggi bilah atas beranda EN di 360 px: ${h.tinggiBilah} px`);
    console.log(`tinggi bilah atas beranda EN di 360 px: ${h.tinggiBilah} px`);
    assert.ok(h.tinggiBilah < 90, `bilah beranda ${h.tinggiBilah} px`);
    // pil bahasa sama dengan navigasi landing (satu CSS, tombol-bahasa.css); area tekan tetap 44 px (targetKecil di atas)
    for (const p of h.pilBahasa) assert.ok(Math.abs(p - TINGGI_VISUAL_BAHASA) <= 0.5, `pil bahasa ${p} px`);
  });

  await t.test("grup dengan status anggota terpanjang", async (t2) => {
    const h = await jalankan(EN_SKENARIO.terpanjang, "tanpa-gerak");
    periksaUmum(h, TAB);
    periksaBahasa(h);
    t2.diagnostic(`tinggi bilah atas layar grup EN di 360 px: ${h.tinggiBilah} px`);
    console.log(`tinggi bilah atas layar grup EN di 360 px: ${h.tinggiBilah} px`);
    assert.ok(!h.teks.includes(d.ajakAnggota));
    assert.ok(h.status.some((s) => s.kata === TERPANJANG), "status terpanjang tampil dengan titik");
    assert.ok(h.info.some((i) => i.tab === EN.ui.info.Perhatian), "kotak Note untuk anggota yang tidak setor");
  });

  await t.test("kartu Selamat", async () => {
    const h = await jalankan(EN_SKENARIO.selamat, "tanpa-gerak");
    periksaUmum(h, TAB);
    periksaBahasa(h);
    assert.ok(h.tombolUang.some((b) => b.teks === "Contribute 100 MockQUSDC"), `tombol Contribute tidak terukur: ${JSON.stringify(h.tombolUang)}`);
    assert.match(h.teks, /Available to withdraw now: 197 MockQUSDC/);
    // tombol Contribute meminta tanda tangan amplop: disebut bahwa pesan di dompet sengaja berbahasa Indonesia
    assert.ok(h.teks.includes(EN.ui.komponen.pesanDompetIndonesia), "kalimat pesan dompet berbahasa Indonesia tidak tampil");
    assert.ok(h.info.some((i) => i.tab === EN.ui.info.Penting && i.teks.includes(EN.ui.komponen.bukanResmi)), "kotak keamanan harus Important");
  });

  await t.test("buat grup dengan angka yang salah", async () => {
    const h = await jalankan(EN_SKENARIO.buat, "tanpa-gerak");
    periksaUmum(h, TAB);
    periksaBahasa(h);
    assert.equal(h.kotakSalah, true, "kotak Note untuk angka yang salah tidak muncul");
    assert.ok(h.teks.includes(EN.ui.buat.adaSalah));
  });

  await t.test("buat grup: isian 1.000,5 tetap bernilai sama sesudah pindah ke EN", async () => {
    const s: Skenario = { ...buat, nama: "id-ke-en-buat-grup", aksi: "isi-lalu-ganti-bahasa" };
    const h = await jalankan(s, "tanpa-gerak");
    periksaUmum(h, TAB);
    periksaBahasa(h);
    assert.equal(h.isianSesudah, "1,000.5", "isian setoran harus ditulis ulang dalam format Inggris dengan nilai yang sama");
    assert.equal(h.jaminanSesudah, "Same as the contribution (1,000.5)");
    assert.match(h.teks, /Contribution of 1,000\.5 MockQUSDC per round\./, "ringkasan memakai nilai yang sama");
  });

  await t.test("grup selesai: Available to withdraw sekali, judul pemenang terpisah dari alamat", async () => {
    const h = await jalankan(EN_SKENARIO.selesai, "tanpa-gerak");
    periksaUmum(h, TAB);
    periksaBahasa(h);
    assert.equal(h.teks.match(/Available to withdraw now/g)?.length, 1, "Available to withdraw now harus tampil sekali");
    assert.match(h.teks, /Winner of round 3\n+0x5a0b\.\.\.ba32/i, "alamat pemenang harus di baris sendiri di bawah judul");
    assert.match(h.teks, /through the queue/);
    assert.deepEqual(h.tombolUang.map((b) => b.teks), ["Withdraw 100 MockQUSDC"]);
  });

  await t.test("grup menunggu anggota: tombol gabung terpanjang satu baris", async () => {
    const h = await jalankan(EN_SKENARIO.menunggu, "tanpa-gerak");
    periksaUmum(h, TAB);
    periksaBahasa(h);
    assert.ok(h.teks.includes(d.ajakAnggota));
    assert.deepEqual(h.tombolUang.map((b) => b.teks), ["Join, deposit 1,000 MockQUSDC"]);
  });

  await t.test("layar dengan kotak pemberitahuan", async () => {
    const h = await jalankan(EN_SKENARIO.pemberitahuan, "tanpa-gerak");
    periksaUmum(h, TAB);
    periksaBahasa(h);
    assert.deepEqual(h.info.map((i) => i.tab).sort(), [EN.ui.info.Perhatian, EN.ui.info.Perhatian]);
  });
});

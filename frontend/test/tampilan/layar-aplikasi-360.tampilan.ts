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
import { existsSync } from "node:fs";
import { join } from "node:path";
import { TERPANJANG } from "../data/status-anggota.ts";
import { CHROME } from "./chrome-iframe.ts";
import { BERANDA, DIST, jalankan, periksaPratinjau, periksaUmum, SKENARIO, type Skenario } from "./layar-aplikasi.ts";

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

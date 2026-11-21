// Prioritas 2 dari uji testnet: alur gabung, saldo, kolom durasi, petunjuk jaminan, dan nama grup.
import { KAMUS } from "../src/bahasa/index.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PESAN_UJI_DOMPET } from "../src/chain/aksi.ts";
import { pesanSaldoKurang } from "../src/logika/aturan.ts";
import { aturSimbolToken, tanpaTitikAkhir } from "../src/logika/format.ts";
import { bacaDurasi, PESAN_DURASI } from "../src/logika/masukan.ts";
import { namaGrup, simpanNamaGrup } from "../src/logika/nama.ts";

class Simpan {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const detik = (teks: string) => {
  const h = bacaDurasi(teks);
  assert.ok(h.ok, `${teks} seharusnya diterima`);
  return h.detik;
};

test("kolom durasi menerima menit, jam, dan hari dengan satuannya", () => {
  assert.equal(detik("1 jam"), 3_600n);
  assert.equal(detik("1,5 jam"), 5_400n);
  assert.equal(detik("2 Jam"), 7_200n);
  assert.equal(detik("30 menit"), 1_800n);
  assert.equal(detik("90mnt"), 5_400n);
  assert.equal(detik(" 24 jam "), 86_400n);
  assert.equal(detik("1 hari"), 86_400n);
  assert.equal(detik("0,5 hari"), 43_200n);
});

test("kolom durasi yang salah memakai satu pesan sederhana, bukan pesan titik dan koma", () => {
  assert.equal(PESAN_DURASI, "Tulis angka dan satuannya: menit, jam, atau hari. Misalnya 2 hari atau 30 menit.");
  for (const t of ["1.5", "abc", "0", "1 minggu", "jam", "-1", "1,234"]) {
    const h = bacaDurasi(t);
    assert.ok(!h.ok, `${t} seharusnya ditolak`);
    assert.equal(h.pesan, PESAN_DURASI, t);
  }
});

test("saldo kurang di testnet mengarahkan ke token uji, dengan angka butuh dan saldo", () => {
  aturSimbolToken("MockQUSDC");
  assert.equal(
    pesanSaldoKurang(true, 100_000_000n, 40_000_000n),
    "Saldo kurang, ambil token uji dulu. Butuh 100 MockQUSDC, saldomu 40 MockQUSDC.",
  );
  aturSimbolToken("QUSDC");
  assert.equal(pesanSaldoKurang(false, 100_000_000n, 0n), "Saldo QUSDC kurang. Butuh 100 QUSDC, saldomu 0 QUSDC.");
});

test("judul langkah yang berakhir titik tidak membuat titik ganda", () => {
  const judul = `Tanda tangan uji. ${PESAN_UJI_DOMPET}`;
  assert.ok(judul.endsWith("dari HP lain."));
  const baris = `${tanpaTitikAkhir(judul)}. Menunggu persetujuan di dompet.`;
  assert.doesNotMatch(baris, /\.\./);
  assert.match(baris, /dari HP lain\. Menunggu persetujuan/);
});

test("nama grup hanya di perangkat, dirapikan, dan bisa dihapus", () => {
  const s = new Simpan();
  assert.equal(namaGrup(s, 1983, 1n), undefined);
  assert.equal(simpanNamaGrup(s, 1983, 1n, "  Arisan   Papalele  "), "Arisan Papalele");
  assert.equal(namaGrup(s, 1983, 1n), "Arisan Papalele");
  assert.equal(namaGrup(s, 1983, 2n), undefined, "nama per nomor grup");
  assert.equal(namaGrup(s, 31_337, 1n), undefined, "nama per jaringan");
  assert.equal(simpanNamaGrup(s, 1983, 1n, "x".repeat(50))!.length, 30);
  assert.equal(simpanNamaGrup(s, 1983, 1n, "  "), undefined);
  assert.equal(namaGrup(s, 1983, 1n), undefined);
  s.setItem("kocok:namagrup:1983", "bukan json");
  assert.equal(namaGrup(s, 1983, 1n), undefined, "data rusak tidak membuat layar error");
});

test("layar grup: setelah gabung, tombol utama Ajak anggota dan Keluar hanya tautan kecil", () => {
  const isi = readFileSync(new URL("../src/ui/DetailGrup.tsx", import.meta.url), "utf8");
  // teks pindah ke kamus (dua bahasa): teks Indonesianya dicek di kamus, layarnya memakai kunci yang benar
  assert.equal(KAMUS.id.ui.detail.tungguAnggota(2), "Kamu sudah gabung. Tunggu 2 orang lagi.");
  assert.equal(KAMUS.id.ui.detail.ajakAnggota, "Ajak anggota");
  assert.match(isi, /t\.tungguAnggota\(grup\.size - grup\.members\.length\)/);
  assert.match(isi, /<button className="utama" onClick=\{ajak\}>\{t\.ajakAnggota\}<\/button>/);
  assert.match(isi, /aksi\.find\(\(a\) => a\.utama\) \?\? \(sudahGabung \? undefined : aksi\[0\]\)/, "keluar tidak jadi tombol utama");
});

test("petunjuk kolom jaminan tidak memakai teks setoran yang belum valid", () => {
  const isi = readFileSync(new URL("../src/ui/BuatGrup.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(isi, /Sama dengan setoran \(\$\{setoran/);
  // teks pindah ke kamus: petunjuk hanya memakai angka setoran kalau setorannya valid
  assert.match(isi, /t\.samaSetoran\(baca\.setoran\.ok \? angka\(baca\.setoran\.nilai, DESIMAL, DESIMAL\) : undefined\)/);
  assert.equal(KAMUS.id.ui.buat.samaSetoran(undefined), "Sama dengan setoran");
  assert.equal(KAMUS.id.ui.buat.samaSetoran("100"), "Sama dengan setoran (100)");
  assert.equal(KAMUS.id.ui.buat.palingAman, " (paling aman)");
  assert.match(isi, /t\.palingAman/, "baris jaminan pemenang tampil walau mode lanjutan tertutup");
});

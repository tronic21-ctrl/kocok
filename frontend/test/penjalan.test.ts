// Bug uji testnet grup 1: "Tarik semua sisa uang. Berhasil." tetap tampil setelah akun di dompet berganti,
// jadi akun baru melihat centang Berhasil padahal belum menarik apa pun. Status harus kosong begitu akun
// atau grup berubah, dan laporan terlambat dari aksi akun lama tidak boleh muncul untuk akun baru.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { StatusLangkah } from "../src/chain/aksi.ts";
import { awalPenjalan, kurangiPenjalan, type AksiPenjalan, type KeadaanPenjalan, type Lingkup } from "../src/logika/penjalan.ts";

const A = "0x1111111111111111111111111111111111111111";
const B = "0x2222222222222222222222222222222222222222";
const berhasil: StatusLangkah = { langkah: 1, total: 1, judul: "Tarik semua sisa uang", keadaan: "berhasil", tautan: "https://x/tx/1" };

const jalankan = (k: KeadaanPenjalan, ...aksi: AksiPenjalan[]) => aksi.reduce(kurangiPenjalan, k);
const sesudahTarik = (lingkup: Lingkup) =>
  jalankan(
    awalPenjalan(lingkup),
    { jenis: "mulai", generasi: 0, kunci: "tarik-sisa" },
    { jenis: "lapor", generasi: 0, status: berhasil },
    { jenis: "selesai", generasi: 0 },
  );
const kosong = (k: KeadaanPenjalan) => {
  assert.equal(k.status, undefined, "status kosong");
  assert.equal(k.galat, undefined, "galat kosong");
  assert.equal(k.kunci, undefined, "kunci aksi kosong");
  assert.equal(k.tidakStabil, false);
  assert.equal(k.sibuk, false);
};

test("ganti akun di dompet: status transaksi akun lama hilang", () => {
  const k = sesudahTarik({ akun: A, grup: "1" });
  assert.equal(k.status?.keadaan, "berhasil");
  kosong(kurangiPenjalan(k, { jenis: "lingkup", lingkup: { akun: B, grup: "1" } }));
});

test("pindah grup: status transaksi grup lama hilang", () => {
  kosong(kurangiPenjalan(sesudahTarik({ akun: A, grup: "1" }), { jenis: "lingkup", lingkup: { akun: A, grup: "2" } }));
});

test("dompet diputus: status hilang", () => {
  kosong(kurangiPenjalan(sesudahTarik({ akun: A, grup: "1" }), { jenis: "lingkup", lingkup: { akun: undefined, grup: "1" } }));
});

test("galat akun lama juga hilang setelah ganti akun", () => {
  const k = jalankan(
    awalPenjalan({ akun: A, grup: "1" }),
    { jenis: "mulai", generasi: 0, kunci: "setor" },
    { jenis: "gagal", generasi: 0, galat: "Kamu membatalkan di dompet.", tidakStabil: true },
    { jenis: "selesai", generasi: 0 },
  );
  kosong(kurangiPenjalan(k, { jenis: "lingkup", lingkup: { akun: B, grup: "1" } }));
});

test("laporan terlambat dari aksi akun lama tidak muncul untuk akun baru", () => {
  let k = jalankan(awalPenjalan({ akun: A, grup: "1" }), { jenis: "mulai", generasi: 0, kunci: "tarik-sisa" });
  k = kurangiPenjalan(k, { jenis: "lingkup", lingkup: { akun: B, grup: "1" } });
  k = jalankan(k, { jenis: "lapor", generasi: 0, status: berhasil }, { jenis: "gagal", generasi: 0, galat: "x", tidakStabil: false });
  kosong(k);
});

test("sambung dompet di tengah aksi (belum ada akun lalu ada akun): aksi tetap dilaporkan", () => {
  let k = jalankan(awalPenjalan({ akun: undefined, grup: "1" }), { jenis: "mulai", generasi: 0, kunci: "gabung" });
  k = kurangiPenjalan(k, { jenis: "lingkup", lingkup: { akun: A, grup: "1" } });
  k = jalankan(k, { jenis: "lapor", generasi: 0, status: berhasil });
  assert.equal(k.status?.keadaan, "berhasil");
  assert.equal(k.sibuk, true, "aksi masih berjalan");
});

test("akun yang sama dengan huruf besar kecil berbeda tidak mereset status", () => {
  const k = kurangiPenjalan(sesudahTarik({ akun: A, grup: "1" }), { jenis: "lingkup", lingkup: { akun: A.toUpperCase().replace("0X", "0x"), grup: "1" } });
  assert.equal(k.status?.keadaan, "berhasil");
});

test("pemuatan data: hasil polling lama tidak menimpa hasil pemuatan sesudah transaksi", async () => {
  const { buatUrutan } = await import("../src/logika/urutan.ts");
  const u = buatUrutan();
  const polling = u.mulai(); // polling 15 detik mulai, transaksi belum tertambang
  const sesudahTx = u.mulai(); // transaksi berhasil, muat() dipanggil langsung
  assert.equal(u.terbaru(sesudahTx), true, "hasil sesudah transaksi dipakai");
  assert.equal(u.terbaru(polling), false, "hasil polling lama yang datang belakangan dibuang");
});

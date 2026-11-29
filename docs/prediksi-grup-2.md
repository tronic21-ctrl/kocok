# Prediksi uji grup 2 (testnet)

Tabel ini dipakai untuk mencocokkan hasil uji grup 2 di testnet. Setiap angka dan teks di bawah dihasilkan oleh
simulasi di anvil yang memakai fungsi yang sama dengan aplikasi (`frontend/src/chain/aksi.ts`, `statusAnggota`,
`daftarAksi`) dan bot Telegram (`dueReminders`, `memberSummary`). Teks di tabel adalah teks yang akan tampil.

Cara menjalankan ulang (dari root repo, sekitar 1 menit):

```bash
source scripts/dev-env.sh && cd frontend && node simulasi/grup-2.ts
```

Skrip hanya menimpa bagian di antara penanda tabel. Bagian lain di file ini ditulis manual. Bagian umum skrip
(anvil, aksi, tabel, pesan Telegram, saldo) ada di `frontend/simulasi/mesin.ts`. Akun anvil diambil lewat
`eth_accounts` dan dipakai dalam mode unlocked, sama dengan `script/demo-anvil.sh`, tanpa private key.

## Parameter dan skenario

- 3 anggota: Uji Ketua (membuat grup dan ikut), Uji 2, Uji 3. Setoran 100, jaminan 100, coverage 100%, upah kocok 1%.
- Setiap anggota mulai dengan 1.000 MockQUSDC dari tombol token uji. Keeper adalah wallet terpisah yang menekan kocok.
- Putaran 1: semua setor. Uji 2 dan Uji 3 membuka amplop, Uji Ketua sengaja tidak membuka.
- Putaran 2, cabang A: satu anggota yang belum menang tidak setor. Ada dua kemungkinan orangnya (Uji Ketua, atau
  anggota lain yang belum menang), jadi keduanya dijalankan (A1 dan A2).
- Putaran 2, cabang B: pemenang putaran 1 tidak setor. Pemenang putaran 2 acak di antara dua anggota yang membuka
  amplop, jadi keduanya dijalankan.
- Putaran 3: semua setor, yang belum menang membuka amplop.
- Pemenang putaran 1 hanya bisa Uji 2 atau Uji 3 (Uji Ketua tidak membuka amplop, dan ada yang membuka, jadi bukan
  undian cadangan). Total 8 kasus.

## Yang sama di semua kasus

- Tidak ada yang masuk antrean, tidak ada utang atau piutang, dan tidak ada denda. Coverage 100% berarti tidak ada
  denda tidak membuka amplop. Anggota yang tidak setor di putaran 2 masih punya jaminan 100, jadi setorannya
  ditutup tanpa antre.
- Setiap anggota rugi tepat 3 MockQUSDC (bagiannya dari upah kocok), keeper menerima 9 MockQUSDC (3 x 3),
  dan saldo kontrak 0 setelah semua menarik.
- Yang tidak setor di putaran 2 menarik 297 di akhir, yang lain 397. Selisih 100 itu adalah setoran putaran 2
  yang diambil dari jaminan (cabang A) atau dari uang ditahan (cabang B), bukan kerugian tambahan.

## Batasan simulasi

- Waktu di tabel (misalnya Senin 12.12 WIT) adalah waktu anvil, bukan waktu uji sebenarnya. Fase setor 1 jam dan
  fase buka 30 menit, sama dengan batas minimal testnet.
- Pengingat Telegram dicatat di awal fase setor, awal fase buka, dan sesudah kocok. Pengingat kedua (sepertiga waktu
  terakhir) tidak dicatat karena teksnya sama.
- Nomor grup di tautan dan pesan Telegram adalah #1. Di testnet nomornya mengikuti grup yang dibuat.
- Pemenang dipaksa dengan menggeser waktu beberapa detik lalu kembali ke snapshot anvil. Di testnet pemenang acak,
  jadi cocokkan dengan kasus yang pemenangnya sama.

<!-- MULAI GRUP 2: dibuat oleh frontend/simulasi, jangan diubah manual -->

## Ringkasan semua kasus grup 2

Tarik akhir = jumlah di tombol Tarik semua sisa uang (jaminan + uang ditahan + hadiah) saat arisan selesai.

| Kasus | Pemenang P1 | Tidak setor P2 | Pemenang P2 | Pemenang P3 | Tarik akhir Uji Ketua | Tarik akhir Uji 2 | Tarik akhir Uji 3 |
|---|---|---|---|---|---|---|---|
| A1-Uji 2 | Uji 2 | Uji Ketua | Uji 3 | Uji Ketua | 297 MockQUSDC | 397 MockQUSDC | 397 MockQUSDC |
| A2-Uji 2 | Uji 2 | Uji 3 | Uji Ketua | Uji 3 | 397 MockQUSDC | 397 MockQUSDC | 297 MockQUSDC |
| B-Uji 2-Uji Ketua | Uji 2 | Uji 2 | Uji Ketua | Uji 3 | 397 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC |
| B-Uji 2-Uji 3 | Uji 2 | Uji 2 | Uji 3 | Uji Ketua | 397 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC |
| A1-Uji 3 | Uji 3 | Uji Ketua | Uji 2 | Uji Ketua | 297 MockQUSDC | 397 MockQUSDC | 397 MockQUSDC |
| A2-Uji 3 | Uji 3 | Uji 2 | Uji Ketua | Uji 2 | 397 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC |
| B-Uji 3-Uji Ketua | Uji 3 | Uji 3 | Uji Ketua | Uji 2 | 397 MockQUSDC | 397 MockQUSDC | 297 MockQUSDC |
| B-Uji 3-Uji 2 | Uji 3 | Uji 3 | Uji 2 | Uji Ketua | 397 MockQUSDC | 397 MockQUSDC | 297 MockQUSDC |

## Rincian per kasus grup 2

### Cabang A, yang tidak setor Uji Ketua. Pemenang putaran 1: Uji 2

#### Akhir putaran 1

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.57 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.27 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 03.27 WIT, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 297 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji Ketua: "! Kamu tidak setor di putaran 2, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji Ketua: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.27 WIT (00.27 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Hadiah 297 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Cabang A, yang tidak setor Uji 3 (belum menang). Pemenang putaran 1: Uji 2

#### Akhir putaran 1

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.57 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.27 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 03.27 WIT, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 2, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.27 WIT (00.27 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 3: "Hadiah 297 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Cabang B, yang tidak setor Uji 2 (pemenang putaran 1). Pemenang putaran 1: Uji 2, putaran 2: Uji Ketua

#### Akhir putaran 1

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.57 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.27 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 2: "! Kamu tidak setor di putaran 2. Saat kocok, setoran 100 MockQUSDC akan diambil dari uang ditahanmu (sisa 0 MockQUSDC)."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.27 WIT (00.27 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.27 WIT (00.27 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Cabang B, yang tidak setor Uji 2 (pemenang putaran 1). Pemenang putaran 1: Uji 2, putaran 2: Uji 3

#### Akhir putaran 1

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.57 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.57 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.27 WIT (22 Nov, 22.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.57 WIT (22 Nov, 22.57 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.57 WIT (22 Nov, 23.57 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.27 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.27 WIT, setoran diambil dari jaminanmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 297 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 2: "! Kamu tidak setor di putaran 2. Saat kocok, setoran 100 MockQUSDC akan diambil dari uang ditahanmu (sisa 0 MockQUSDC)."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.27 WIT (00.27 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.27 WIT (00.27 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.27 WIT (01.27 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Cabang A, yang tidak setor Uji Ketua. Pemenang putaran 1: Uji 3

#### Akhir putaran 1

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.58 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.28 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 03.28 WIT, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji Ketua: "! Kamu tidak setor di putaran 2, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji Ketua: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.28 WIT (00.28 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Hadiah 297 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Cabang A, yang tidak setor Uji 2 (belum menang). Pemenang putaran 1: Uji 3

#### Akhir putaran 1

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.58 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.28 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 03.28 WIT, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 2: "! Kamu tidak setor di putaran 2, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.28 WIT (00.28 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Hadiah 297 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Cabang B, yang tidak setor Uji 3 (pemenang putaran 1). Pemenang putaran 1: Uji 3, putaran 2: Uji Ketua

#### Akhir putaran 1

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.58 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.28 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 2. Saat kocok, setoran 100 MockQUSDC akan diambil dari uang ditahanmu (sisa 0 MockQUSDC)."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.28 WIT (00.28 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.28 WIT (00.28 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Cabang B, yang tidak setor Uji 3 (pemenang putaran 1). Pemenang putaran 1: Uji 3, putaran 2: Uji 2

#### Akhir putaran 1

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.58 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.58 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.28 WIT (22 Nov, 22.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.58 WIT (22 Nov, 22.58 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.58 WIT (22 Nov, 23.58 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x7099...79C8. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.28 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.28 WIT, setoran diambil dari jaminanmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 2. Saat kocok, setoran 100 MockQUSDC akan diambil dari uang ditahanmu (sisa 0 MockQUSDC)."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.28 WIT (00.28 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.28 WIT (00.28 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.28 WIT (01.28 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 297 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 197 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 297 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

<!-- AKHIR GRUP 2 -->

## Kasus C: jalur antrean

Semua kasus grup 2 tidak pernah masuk antrean. Kasus C mencari skenario terkecil yang membuat satu anggota benar-benar
masuk antrean, dilewati di undian, lalu menang paling akhir:

- 3 anggota, karena itu batas paling sedikit di kontrak (`MIN_MEMBERS`), jadi 3 putaran.
- Jaminan 100, paling kecil yang diizinkan kontrak (`minCollateral` tidak boleh kurang dari setoran). Setoran terlewat
  pertama menghabiskan jaminan, jadi baru setoran terlewat kedua yang membuat anggota masuk antrean.
- Batas antrean 3 / 2 = 1 orang. Supaya dilewati di satu undian lalu menang paling akhir, anggota itu harus masuk
  antrean paling lambat di putaran 2. Jadi Uji 3 tidak setor di putaran 1 dan 2 (C1).
- C2: seperti C1, tapi Uji 3 juga tidak setor di putaran terakhir.
- C3: jalur catatan (4), yaitu anggota yang jaminannya habis di putaran 2 lalu tidak setor di putaran terakhir.
  Supaya Uji 3 pasti belum menang sampai putaran terakhir, ia setor tapi tidak membuka amplop di putaran 1
  (coverage 100%, jadi tanpa denda).
- C4: cara cadangan dengan tiga calon. Di putaran 1 semua setor tapi tidak ada yang membuka amplop. Simulasi mencatat
  pengingat kedua Telegram dan peringatan aplikasi di sepertiga terakhir waktu buka amplop ("Belum ada satu pun yang
  membuka amplop ..."). Di anvil `blockhash` bernilai asli, sedangkan di QIE testnet 0 (`docs/bukti-blockhash.md`),
  jadi pemenang putaran 1 di testnet bisa berbeda dari tabel.
- Denda antrean menurut kontrak: jumlah terlewat x setoran x 10%, ditagih saat arisan selesai, dibagi ke anggota yang
  menanggung (sebanding piutangnya).

Cara menjalankan ulang: `source scripts/dev-env.sh && cd frontend && node simulasi/kasus-c.ts`

<!-- MULAI KASUS C: dibuat oleh frontend/simulasi, jangan diubah manual -->

## Ringkasan kasus C (jalur antrean)

Pemenang putaran 1 dan 2 acak di antara anggota yang membuka amplop, jadi nama Uji Ketua dan Uji 2 bisa bertukar kalau dijalankan ulang. Angka untuk Uji 3 tidak berubah. Di C4 putaran 1 diundi dengan cara cadangan; di anvil blockhash bernilai asli, sedangkan di QIE testnet 0 (docs/bukti-blockhash.md), jadi pemenangnya bisa berbeda.

| Kasus | Pemenang P1 | Pemenang P2 | Pemenang P3 | Tarik akhir Uji Ketua | Tarik akhir Uji 2 | Tarik akhir Uji 3 |
|---|---|---|---|---|---|---|
| C1 | Uji Ketua | Uji 2 | Uji 3 | 397 MockQUSDC | 418 MockQUSDC | 177 MockQUSDC |
| C2 | Uji Ketua | Uji 2 | Uji 3 | 397 MockQUSDC | 428 MockQUSDC | 68 MockQUSDC |
| C3 | Uji Ketua | Uji 2 | Uji 3 | 407 MockQUSDC | 407 MockQUSDC | 178 MockQUSDC |
| C4 | Uji 3 | Uji Ketua | Uji 2 | 397 MockQUSDC | 397 MockQUSDC | 397 MockQUSDC |

## Rincian kasus C

### Kasus C1: Uji 3 tidak setor di putaran 1 dan 2 (masuk antrean di putaran 2), lalu setor di putaran 3

#### Akhir putaran 1

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.59 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.59 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.59 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 01.59 WIT, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 1, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.29 WIT (22 Nov, 22.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.29 WIT (22 Nov, 22.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.29 WIT (22 Nov, 22.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.59 WIT (22 Nov, 22.59 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.59 WIT (22 Nov, 22.59 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.59 WIT (22 Nov, 23.59 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.59 WIT (22 Nov, 23.59 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.59 WIT (22 Nov, 23.59 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Uang terkumpul 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 198 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.29 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.29 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 198 MockQUSDC | 198 MockQUSDC | 0 MockQUSDC / 100 MockQUSDC | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.29 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 100 MockQUSDC / 0 MockQUSDC | 2 kali | antre sejak putaran 2 | ! Masuk antrean saat kocok (jaminan tidak cukup) | ! Antre, belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.29 WIT, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 198 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 2 dan jaminanmu sudah habis. Saat kocok, setoran 100 MockQUSDC menjadi utangmu, dan kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 198 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (antre): "Kocok grup #1: kamu sedang antre sejak putaran 2. Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. Saat arisan selesai, kamu membayar denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (sejauh ini 2 kali, 20 MockQUSDC). Denda itu dibagikan kepada anggota yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.29 WIT (01.29 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.29 WIT (01.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.29 WIT (01.29 WIB). Kamu sedang antre. Kalau tidak menyetor, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 198 MockQUSDC; Piutang dari anggota lain: 100 MockQUSDC
- Uji 3: Antre sejak putaran 2; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC; Utang ke anggota lain: 100 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 318 MockQUSDC | 418 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 418 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 177 MockQUSDC | 177 MockQUSDC | - | 2 kali | antre sejak putaran 2 | Dapat giliran putaran ini lewat antrean | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 177 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 198 MockQUSDC | Pelunasan piutang + 100 MockQUSDC | Bagian denda antrean + 20 MockQUSDC | Bisa ditarik sekarang: 418 MockQUSDC" lalu "Kamu menerima bagian denda antrean 20 MockQUSDC dari Uji 3, karena kamu menanggung kekurangan setorannya."
- Uji 3: "Hadiah 297 MockQUSDC | Pelunasan utang - 100 MockQUSDC | Denda antrean - 20 MockQUSDC | Bisa ditarik sekarang: 177 MockQUSDC" lalu "Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagikan kepada Uji 2, yang menanggung kekurangan setoranmu."

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 177 MockQUSDC: hadiah 297 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 418 MockQUSDC: jaminan 100 MockQUSDC, hadiah 198 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 20 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (denda): "Kocok grup #1: Kamu menerima bagian denda antrean 20 MockQUSDC dari 0x90F7...b906, karena kamu menanggung kekurangan setorannya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (denda): "Kocok grup #1: Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagikan kepada 0x3C44...93BC, yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 418 MockQUSDC (jaminan 100 MockQUSDC, hadiah 198 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 20 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 177 MockQUSDC (hadiah 297 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 100 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 20 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 418 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 177 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 1.018 MockQUSDC | 18 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 977 MockQUSDC | -23 MockQUSDC |
| keeper | 0 MockQUSDC | 8 MockQUSDC | 8 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Kasus C2: seperti C1, tapi Uji 3 juga tidak setor di putaran terakhir

#### Akhir putaran 1

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 01.59 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.59 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 01.59 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 01.59 WIT, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 1, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.29 WIT (22 Nov, 22.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.29 WIT (22 Nov, 22.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.29 WIT (22 Nov, 22.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.59 WIT (22 Nov, 22.59 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 00.59 WIT (22 Nov, 22.59 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.59 WIT (22 Nov, 23.59 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.59 WIT (22 Nov, 23.59 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 01.59 WIT (22 Nov, 23.59 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Uang terkumpul 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 198 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.29 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.29 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 198 MockQUSDC | 198 MockQUSDC | 0 MockQUSDC / 100 MockQUSDC | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.29 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 100 MockQUSDC / 0 MockQUSDC | 2 kali | antre sejak putaran 2 | ! Masuk antrean saat kocok (jaminan tidak cukup) | ! Antre, belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.29 WIT, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 198 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 2 dan jaminanmu sudah habis. Saat kocok, setoran 100 MockQUSDC menjadi utangmu, dan kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 198 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (antre): "Kocok grup #1: kamu sedang antre sejak putaran 2. Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. Saat arisan selesai, kamu membayar denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (sejauh ini 2 kali, 20 MockQUSDC). Denda itu dibagikan kepada anggota yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.29 WIT (01.29 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.29 WIT (01.29 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.29 WIT (01.29 WIB). Kamu sedang antre. Kalau tidak menyetor, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 198 MockQUSDC; Piutang dari anggota lain: 100 MockQUSDC
- Uji 3: Antre sejak putaran 2; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC; Utang ke anggota lain: 100 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Uang terkumpul 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 328 MockQUSDC | 428 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 428 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 68 MockQUSDC | 68 MockQUSDC | - | 3 kali | antre sejak putaran 2 | Dapat giliran putaran ini lewat antrean | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 68 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 198 MockQUSDC | Pelunasan piutang + 100 MockQUSDC | Bagian denda antrean + 30 MockQUSDC | Bisa ditarik sekarang: 428 MockQUSDC" lalu "Kamu menerima bagian denda antrean 30 MockQUSDC dari Uji 3, karena kamu menanggung kekurangan setorannya."
- Uji 3: "Hadiah 198 MockQUSDC | Pelunasan utang - 100 MockQUSDC | Denda antrean - 30 MockQUSDC | Bisa ditarik sekarang: 68 MockQUSDC" lalu "Denda antrean 30 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (3 kali). Denda itu dibagikan kepada Uji 2, yang menanggung kekurangan setoranmu."

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu sedang antre dan tidak setor di putaran 3. Saat kocok, kamu tetap dapat giliran putaran ini lewat antrean, tetapi kurangnya setoran 100 MockQUSDC membuat uang yang kamu terima lebih kecil, dan denda antrean bertambah 10 MockQUSDC."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 3, dan jaminanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 3, dan jaminanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 68 MockQUSDC: hadiah 198 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 30 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 428 MockQUSDC: jaminan 100 MockQUSDC, hadiah 198 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 30 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (denda): "Kocok grup #1: Kamu menerima bagian denda antrean 30 MockQUSDC dari 0x90F7...b906, karena kamu menanggung kekurangan setorannya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (denda): "Kocok grup #1: Denda antrean 30 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (3 kali). Denda itu dibagikan kepada 0x3C44...93BC, yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 428 MockQUSDC (jaminan 100 MockQUSDC, hadiah 198 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 30 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 68 MockQUSDC (hadiah 198 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 30 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 100 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 30 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 428 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 68 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 1.028 MockQUSDC | 28 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 968 MockQUSDC | -32 MockQUSDC |
| keeper | 0 MockQUSDC | 7 MockQUSDC | 7 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Kasus C3 (catatan 4): Uji 3 setor tapi tidak membuka amplop di putaran 1, tidak setor di putaran 2 (jaminan habis) dan di putaran 3 (masuk antrean di putaran terakhir)

#### Akhir putaran 1

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 02.00 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.00 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.00 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.00 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.00 WIT (00.00 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. Hasil kocok putaran 1, tidak membuka amplop: 0x90F7...b906. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.00 WIT (00.00 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x90F7...b906. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.00 WIT (00.00 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. Hasil kocok putaran 1, tidak membuka amplop: 0x90F7...b906. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.30 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.30 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.30 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 03.30 WIT, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 2, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.30 WIT (00.30 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.30 WIT (01.30 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.30 WIT (01.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.30 WIT (01.30 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Uang terkumpul 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 207 MockQUSDC | 407 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 407 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 307 MockQUSDC | 407 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 407 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 178 MockQUSDC | 178 MockQUSDC | - | 2 kali | antre sejak putaran 3 | Masuk antrean saat kocok, lalu dapat giliran putaran ini | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 178 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bagian denda antrean + 10 MockQUSDC | Bisa ditarik sekarang: 407 MockQUSDC" lalu "Kamu menerima bagian denda antrean 10 MockQUSDC dari Uji 3, dibagi rata ke anggota yang tidak antre."
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bagian denda antrean + 10 MockQUSDC | Bisa ditarik sekarang: 407 MockQUSDC" lalu "Kamu menerima bagian denda antrean 10 MockQUSDC dari Uji 3, dibagi rata ke anggota yang tidak antre."
- Uji 3: "Hadiah 198 MockQUSDC | Denda antrean - 20 MockQUSDC | Bisa ditarik sekarang: 178 MockQUSDC" lalu "Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagi rata kepada Uji Ketua dan Uji 2, anggota yang tidak antre."

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 3: "! Kamu tidak setor di putaran 3 dan jaminanmu sudah habis. Saat kocok, kamu masuk antrean, lalu tetap dapat giliran putaran ini karena tidak ada calon lain. Kurangnya setoran 100 MockQUSDC membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 3, dan jaminanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 3, dan jaminanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 178 MockQUSDC: hadiah 198 MockQUSDC, dikurangi denda antrean 20 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 407 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, hadiah 197 MockQUSDC, dan bagian denda antrean 10 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 407 MockQUSDC: jaminan 100 MockQUSDC, hadiah 297 MockQUSDC, dan bagian denda antrean 10 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (denda): "Kocok grup #1: Kamu menerima bagian denda antrean 10 MockQUSDC dari 0x90F7...b906, dibagi rata ke anggota yang tidak antre. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (denda): "Kocok grup #1: Kamu menerima bagian denda antrean 10 MockQUSDC dari 0x90F7...b906, dibagi rata ke anggota yang tidak antre. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (denda): "Kocok grup #1: Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagi rata kepada 0x7099...79C8 dan 0x3C44...93BC, anggota yang tidak antre. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 407 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, hadiah 197 MockQUSDC, dan bagian denda antrean 10 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 407 MockQUSDC (jaminan 100 MockQUSDC, hadiah 297 MockQUSDC, dan bagian denda antrean 10 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 178 MockQUSDC (hadiah 198 MockQUSDC, dikurangi denda antrean 20 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 20 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 407 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 407 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 178 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 1.007 MockQUSDC | 7 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 1.007 MockQUSDC | 7 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 978 MockQUSDC | -22 MockQUSDC |
| keeper | 0 MockQUSDC | 8 MockQUSDC | 8 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Kasus C4 (cara cadangan): di putaran 1 semua setor tapi tidak ada yang membuka amplop (tiga calon), putaran 2 dan 3 biasa

#### Akhir putaran 1

Pemenang: **Uji 3** (undian cara cadangan). Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 02.20 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian cadangan | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.20 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian cadangan | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.20 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian cadangan | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.20 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Peringatan di aplikasi di sepertiga terakhir waktu buka amplop (belum ada yang membuka):

- Uji Ketua: "! Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum Senin 01.00 WIT supaya undian tidak memakai cara cadangan. Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok."
- Uji 2: "! Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum Senin 01.00 WIT supaya undian tidak memakai cara cadangan. Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok."
- Uji 3: "! Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum Senin 01.00 WIT supaya undian tidak memakai cara cadangan. Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sepertiga terakhir buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB) supaya undian tidak memakai cara cadangan. Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sepertiga terakhir buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB) supaya undian tidak memakai cara cadangan. Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sepertiga terakhir buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB) supaya undian tidak memakai cara cadangan. Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.20 WIT (00.20 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.20 WIT (00.20 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.20 WIT (00.20 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 297 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.50 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.50 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.50 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.50 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 297 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.50 WIT (00.50 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 23 Nov, 02.50 WIT (00.50 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.50 WIT (01.50 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.50 WIT (01.50 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.50 WIT (01.50 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 24 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 11 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 397 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 2: "Jaminan 100 MockQUSDC | Hadiah + 297 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"
- Uji 3: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Hadiah + 197 MockQUSDC | Bisa ditarik sekarang: 397 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC dan hadiah 297 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (jaminan 100 MockQUSDC, uang ditahan 100 MockQUSDC, dan hadiah 197 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

<!-- AKHIR KASUS C -->

## Langkah uji C1 di testnet

Kasus C1 dengan satu perubahan: wallet yang tertaut Telegram adalah Uji 2, jadi di testnet **Uji 2** yang tidak setor
di putaran 1 dan 2 (bukan Uji 3). P1 adalah pemenang putaran 1 (acak antara Uji Ketua dan Uji 3, keduanya membuka
amplop), P2 adalah anggota lain yang belum menang. Angka untuk Uji 2 sama di kedua kemungkinan; angka P1 dan P2
bertukar sesuai siapa yang menang. Rincian lengkap kedua kemungkinan ada di bagian yang dibuat simulasi di bawah.

### Persiapan

1. Push dan deploy dulu (dilakukan Riko), supaya aplikasi di kocokarisan.vercel.app dan layanan agent memakai versi ini.
   Restart layanan agent (proses B) dan keeper. Pesan potong, denda, dan rincian pelunasan hanya ada di versi ini.
2. Tiga wallet Rabby: Uji Ketua, Uji 2, Uji 3. Masing-masing punya QIE testnet untuk biaya (faucet) dan minimal
   300 MockQUSDC (tombol Ambil 1.000 MockQUSDC di menu Token uji).
3. Pastikan Uji 2 masih tertaut ke @kocok_arisan_bot (kirim /status, harus menjawab).
4. Catat saldo MockQUSDC ketiga wallet dan wallet keeper sebelum mulai.

### Tindakan per wallet per putaran

Fase setor 1 jam, fase buka amplop 30 menit (batas minimal testnet). Satu putaran sekitar 1,5 jam ditambah jeda
sampai keeper menekan kocok. Total sekitar 5 jam.

| Saat | Uji Ketua | Uji 2 | Uji 3 |
|---|---|---|---|
| Mulai | Buat grup: 3 anggota, setoran 100, jaminan 100, setor 1 jam, buka 30 menit, upah kocok 1%, jaminan pemenang 100%. Lalu gabung. | Gabung (sesudah Uji Ketua) | Gabung (paling akhir) |
| Putaran 1, fase setor | Setor | **Tidak setor** | Setor |
| Putaran 1, fase buka | Buka amplop | (tidak ada tombol) | Buka amplop |
| Putaran 1, sesudah batas | Keeper menekan kocok. Kalau tidak dalam beberapa menit, siapa pun boleh menekan Kocok sekarang. | | |
| Putaran 2, fase setor | Setor. P1 menekan Tarik hadiah (197). | **Tidak setor** | Setor |
| Putaran 2, fase buka | P2 membuka amplop (tombol bertulisan tidak wajib, karena P2 satu-satunya calon) | (tidak ada tombol) | (P2 yang membuka) |
| Putaran 2, sesudah batas | Keeper menekan kocok | | |
| Putaran 3, fase setor | Setor. P2 menekan Tarik hadiah (198). | **Setor** (sedang antre) | Setor |
| Putaran 3, fase buka | Tidak ada amplop yang perlu dibuka | | |
| Putaran 3, sesudah batas | Keeper menekan kocok, arisan selesai | | |
| Selesai | Tarik semua sisa uang | Tarik semua sisa uang | Tarik semua sisa uang |

### Yang harus muncul di setiap akhir putaran

Akhir putaran 1:
- Fase buka, sebelum kocok: Uji 2 melihat "! Kamu tidak setor di putaran 1, jadi tidak ikut undian, kecuali sampai batas
  tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC)."
  (kalimat "kecuali" hilang begitu ada yang membuka). Di daftar anggota: "! Tidak setor, setoran diambil dari jaminan
  saat kocok". Tidak ada lagi "Tidak ada yang perlu kamu lakukan".
- Pemenang P1: pot 300, upah kocok 3, uang ditahan 100, hadiah putaran ini 197. Layar P1: "Bisa ditarik sekarang:
  197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 ...". Status P1 tanpa tanda "!" sampai
  sepertiga terakhir fase setor, begitu juga "Belum setor" P2.
- Uji 2 di aplikasi (paling atas layar grup): "! Kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari
  jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC." Jaminan 0, terlewat 1 kali. Akibat tombol setor: "Jaminanmu sudah
  habis. Kalau belum setor sampai ..., kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi
  kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang terlewat."
- Telegram Uji 2, berurutan: pesan potong (kalimat yang sama dengan aplikasi), lalu pengingat setor putaran 2 dengan
  akibat yang sama dengan tombol. Pesan baru datang sekitar 5 blok (kurang lebih 22 detik) sesudah kocok.
- Sesudah P1 menarik hadiah: kartu Selamat dan Uangku P1 "Bisa ditarik sekarang: 0 MockQUSDC. 197 MockQUSDC sudah kamu tarik."

Akhir putaran 2:
- Fase buka: P2 satu-satunya calon (Uji 2 akan masuk antrean saat kocok). Tombol P2 "Buka amplop (tidak wajib)" yang
  bukan tombol utama, status P2 "Belum buka (tidak wajib)" tanpa tanda "!", dan Telegram P2 satu pesan di awal fase buka:
  "kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka,
  tanpa denda. Membuka amplop tidak wajib." Tidak ada kalimat "sementara anggota lain membuka". Judul daftar anggota
  diikuti "P2 satu-satunya calon, jadi giliran putaran 2 pasti miliknya." (di layar P2: "Kamu satu-satunya calon ...").
- Fase buka, Uji 2: "! Kamu tidak setor di putaran 2 dan jaminanmu sudah habis. Saat kocok, setoran 100 MockQUSDC
  menjadi utangmu, dan kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean
  10 MockQUSDC untuk setiap putaran yang terlewat."
- Sebelum kocok, daftar anggota: Uji 2 "! Masuk antrean saat kocok (jaminan tidak cukup)".
- Pemenang P2: pot 200 (setoran Uji 2 tidak tertutup), upah kocok 2, hadiah putaran ini 198, bisa ditarik 198. Kalau P2
  tidak membuka amplop (cara cadangan), catatan di pengumuman: "Kamu satu-satunya calon, jadi giliran ini pasti milikmu."
- Uji 2: utang 100, terlewat 2 kali, antre sejak putaran 2. Aplikasi: "! Kamu belum setor di putaran 2, dan jaminan serta
  uang ditahanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. ..." Akibat tombol setor:
  "... utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC."
- Telegram Uji 2, berurutan: pesan potong, lalu pesan antre ("kamu sedang antre sejak putaran 2. ... sejauh ini 2 kali,
  20 MockQUSDC"), lalu pengingat setor putaran 3 ("Kamu sedang antre. Kalau tidak menyetor, utangmu bertambah 100
  MockQUSDC dan denda antrean bertambah 10 MockQUSDC.", sama dengan tombol).
- Sesudah P2 menarik hadiah: kartu Selamat P2 "Hadiah putaran ini 198", lalu "Bisa ditarik sekarang: 0 MockQUSDC.
  198 MockQUSDC sudah kamu tarik."

Akhir putaran 3:
- Fase buka: daftar anggota berjudul "Anggota (3 dari 3)" dengan "Tidak ada undian di putaran ini. Giliran putaran 3
  milik Uji 2 lewat antrean." Bukan "0 dari 0 sudah buka". Sebelum kocok, Uji 2 "Dapat giliran putaran ini lewat antrean".
- Pemenang Uji 2: pot 300, upah kocok 3, hadiah putaran ini 297. Kartu Selamat dan Uangku Uji 2: "Bisa ditarik sekarang:
  177 MockQUSDC (hadiah 297 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC)", lalu
  kalimat denda yang menyebut P2 sebagai penerima. Kalau rincian belum muncul tepat sesudah kocok, tunggu sampai 15 detik:
  layar membaca ulang event sampai cocok.
- P1 menarik 200 (jaminan 100, uang ditahan 100; hadiah 197 sudah ditarik). P2 menarik 220 (jaminan 100, pelunasan
  piutang 100, bagian denda antrean 20; hadiah 198 sudah ditarik), dengan kalimat "Kamu menerima bagian denda antrean
  20 MockQUSDC dari Uji 2, karena kamu menanggung kekurangan setorannya." (nama mengikuti nama panggilan di HP itu).
  Sesudah menarik, Uangku: P1 "397 MockQUSDC sudah kamu tarik", Uji 2 "177", P2 "418".
- Telegram Uji 2, berurutan: pesan pemenang ("Arisan sudah selesai. Bisa ditarik sekarang 177 MockQUSDC: hadiah 297
  MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC."), lalu pesan denda.
- /status sesudah semua menarik: grup ini diringkas jadi "Grup selesai tanpa sisa uang: #N."
- Saldo akhir setelah semua menarik: P1 -3, Uji 2 -23, P2 +18, keeper +8 (upah 3 + 2 + 3), saldo kontrak Kocok 0.

Yang tidak dicatat simulasi tapi akan terjadi di testnet: pengingat kedua (sepertiga waktu terakhir) untuk setor dan
buka amplop, dengan teks yang sama. Waktu di tabel simulasi adalah waktu anvil.

<!-- MULAI UJI C1 TESTNET: dibuat oleh frontend/simulasi, jangan diubah manual -->

### Uji C1 testnet, kemungkinan pemenang putaran 1: Uji Ketua

#### Akhir putaran 1

Pemenang: **Uji Ketua**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 02.00 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.00 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 02.00 WIT, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.00 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 197 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 2: "! Kamu tidak setor di putaran 1, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.00 WIT (00.00 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.00 WIT (00.00 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.00 WIT (00.00 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 3**. Uang terkumpul 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 198 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.30 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.30 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 100 MockQUSDC / 0 MockQUSDC | 2 kali | antre sejak putaran 2 | ! Masuk antrean saat kocok (jaminan tidak cukup) | ! Antre, belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.30 WIT, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 198 MockQUSDC | 198 MockQUSDC | 0 MockQUSDC / 100 MockQUSDC | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.30 WIT, setoran diambil dari jaminanmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 197 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 198 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 2: "! Kamu tidak setor di putaran 2 dan jaminanmu sudah habis. Saat kocok, setoran 100 MockQUSDC menjadi utangmu, dan kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 198 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (antre): "Kocok grup #1: kamu sedang antre sejak putaran 2. Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. Saat arisan selesai, kamu membayar denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (sejauh ini 2 kali, 20 MockQUSDC). Denda itu dibagikan kepada anggota yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.30 WIT (01.30 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.30 WIT (01.30 WIB). Kamu sedang antre. Kalau tidak menyetor, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.30 WIT (01.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Antre sejak putaran 2; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC; Utang ke anggota lain: 100 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 198 MockQUSDC; Piutang dari anggota lain: 100 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 0 MockQUSDC | 200 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 200 MockQUSDC. _Jaminan dan uang yang ditahan pindah ke dompetmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 177 MockQUSDC | 177 MockQUSDC | - | 2 kali | antre sejak putaran 2 | Dapat giliran putaran ini lewat antrean | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 177 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 120 MockQUSDC | 220 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 220 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Bisa ditarik sekarang: 200 MockQUSDC | 197 MockQUSDC sudah kamu tarik."
- Uji 2: "Hadiah 297 MockQUSDC | Pelunasan utang - 100 MockQUSDC | Denda antrean - 20 MockQUSDC | Bisa ditarik sekarang: 177 MockQUSDC" lalu "Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagikan kepada Uji 3, yang menanggung kekurangan setoranmu."
- Uji 3: "Jaminan 100 MockQUSDC | Pelunasan piutang + 100 MockQUSDC | Bagian denda antrean + 20 MockQUSDC | Bisa ditarik sekarang: 220 MockQUSDC | 198 MockQUSDC sudah kamu tarik." lalu "Kamu menerima bagian denda antrean 20 MockQUSDC dari Uji 2, karena kamu menanggung kekurangan setorannya."

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 177 MockQUSDC: hadiah 297 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 200 MockQUSDC: jaminan 100 MockQUSDC dan uang ditahan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 220 MockQUSDC: jaminan 100 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 20 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (denda): "Kocok grup #1: Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagikan kepada 0x90F7...b906, yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (denda): "Kocok grup #1: Kamu menerima bagian denda antrean 20 MockQUSDC dari 0x3C44...93BC, karena kamu menanggung kekurangan setorannya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 200 MockQUSDC (jaminan 100 MockQUSDC dan uang ditahan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 177 MockQUSDC (hadiah 297 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 220 MockQUSDC (jaminan 100 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 20 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 100 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 20 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 177 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 418 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 977 MockQUSDC | -23 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 1.018 MockQUSDC | 18 MockQUSDC |
| keeper | 0 MockQUSDC | 8 MockQUSDC | 8 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

### Uji C1 testnet, kemungkinan pemenang putaran 1: Uji 3

#### Akhir putaran 1

Pemenang: **Uji 3**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = hadiah putaran ini 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 197 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 02.01 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 1" dengan "Uji 3" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.01 WIT, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | Belum setor | Setor 100 MockQUSDC. _Jaminanmu sudah habis. Kalau belum setor sampai Senin 02.01 WIT, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 02.01 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 197 MockQUSDC"

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 2: "! Kamu tidak setor di putaran 1, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop. Saat kocok, setoran 100 MockQUSDC akan diambil dari jaminanmu (sisa 0 MockQUSDC). Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai."

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 00.30 WIT (22 Nov, 22.30 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 23 Nov, 01.00 WIT (22 Nov, 23.00 WIB). Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Jaminanmu sudah habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.01 WIT (00.01 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. Sesudah itu jaminanmu habis. Kalau putaran berikutnya tidak setor, kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda 10% setoran (10 MockQUSDC) saat arisan selesai. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.01 WIT (00.01 WIB). Jaminanmu sudah habis. Kalau tidak menyetor, kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran menjadi utang dan ada denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 02.01 WIT (00.01 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Uang terkumpul 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"), , lalu "Bisa ditarik sekarang: 198 MockQUSDC", lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 03.31 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain judul "Pemenang putaran 2" dengan "Uji Ketua" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 198 MockQUSDC | 198 MockQUSDC | 0 MockQUSDC / 100 MockQUSDC | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.31 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 100 MockQUSDC / 0 MockQUSDC | 2 kali | antre sejak putaran 2 | ! Masuk antrean saat kocok (jaminan tidak cukup) | ! Antre, belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.31 WIT, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 03.31 WIT, setoran diambil dari uangmu yang ditahan._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Bisa ditarik sekarang: 198 MockQUSDC"
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC"
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 197 MockQUSDC sudah kamu tarik."

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- Uji 2: "! Kamu tidak setor di putaran 2 dan jaminanmu sudah habis. Saat kocok, setoran 100 MockQUSDC menjadi utangmu, dan kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean 10 MockQUSDC untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan."

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, dan jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 198 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (antre): "Kocok grup #1: kamu sedang antre sejak putaran 2. Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. Saat arisan selesai, kamu membayar denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (sejauh ini 2 kali, 20 MockQUSDC). Denda itu dibagikan kepada anggota yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.31 WIT (01.31 WIB). Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.31 WIT (01.31 WIB). Kamu sedang antre. Kalau tidak menyetor, utangmu bertambah 100 MockQUSDC dan denda antrean bertambah 10 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 23 Nov, 03.31 WIT (01.31 WIB). Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 21 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 9 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 198 MockQUSDC; Piutang dari anggota lain: 100 MockQUSDC
- Uji 2: Antre sejak putaran 2; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC; Utang ke anggota lain: 100 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Uang terkumpul 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = hadiah putaran ini 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas (baris terakhir "Hadiah putaran ini"),  (Bisa ditarik sekarang tidak tampil di kartu ini karena arisan sudah selesai, cukup di panel Uangku). Untuk anggota lain judul "Pemenang putaran 3" dengan "Uji 2" di baris bawahnya.

| Anggota | Jaminan | Uang ditahan | Hadiah tercatat | Bisa ditarik sekarang | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 120 MockQUSDC | 220 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 220 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 177 MockQUSDC | 177 MockQUSDC | - | 2 kali | antre sejak putaran 2 | Dapat giliran putaran ini lewat antrean | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 177 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 0 MockQUSDC | 200 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 200 MockQUSDC. _Jaminan dan uang yang ditahan pindah ke dompetmu._ |

Panel Uangku di aplikasi:

- Uji Ketua: "Jaminan 100 MockQUSDC | Pelunasan piutang + 100 MockQUSDC | Bagian denda antrean + 20 MockQUSDC | Bisa ditarik sekarang: 220 MockQUSDC | 198 MockQUSDC sudah kamu tarik." lalu "Kamu menerima bagian denda antrean 20 MockQUSDC dari Uji 2, karena kamu menanggung kekurangan setorannya."
- Uji 2: "Hadiah 297 MockQUSDC | Pelunasan utang - 100 MockQUSDC | Denda antrean - 20 MockQUSDC | Bisa ditarik sekarang: 177 MockQUSDC" lalu "Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagikan kepada Uji Ketua, yang menanggung kekurangan setoranmu."
- Uji 3: "Jaminan 100 MockQUSDC | Uang ditahan + 100 MockQUSDC | Bisa ditarik sekarang: 200 MockQUSDC | 197 MockQUSDC sudah kamu tarik."

Peringatan di aplikasi untuk yang tidak setor, sejak awal fase buka sampai kocok (sisa sudah dicocokkan dengan chain sesudah kocok):

- tidak ada

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 177 MockQUSDC: hadiah 297 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 220 MockQUSDC: jaminan 100 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 20 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (selesai): "Kocok grup #1: Arisan sudah selesai. Bisa ditarik sekarang 200 MockQUSDC: jaminan 100 MockQUSDC dan uang ditahan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (denda): "Kocok grup #1: Kamu menerima bagian denda antrean 20 MockQUSDC dari 0x3C44...93BC, karena kamu menanggung kekurangan setorannya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (denda): "Kocok grup #1: Denda antrean 20 MockQUSDC dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan (2 kali). Denda itu dibagikan kepada 0x7099...79C8, yang menanggung kekurangan setoranmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

Pemeriksaan bisa ditarik: 32 angka di teks aplikasi dan Telegram cocok dengan token yang benar-benar masuk kalau ditarik saat itu, termasuk 13 angka di layar aplikasi bahasa Inggris.

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 220 MockQUSDC (jaminan 100 MockQUSDC, pelunasan piutang 100 MockQUSDC, dan bagian denda antrean 20 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 177 MockQUSDC (hadiah 297 MockQUSDC, dikurangi pelunasan utang 100 MockQUSDC dan denda antrean 20 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 200 MockQUSDC (jaminan 100 MockQUSDC dan uang ditahan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 100 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 20 MockQUSDC.

Panel Uangku sesudah semua menarik (jumlah sudah ditarik dicocokkan dengan token yang masuk):

- Uji Ketua: "Bisa ditarik sekarang: 0 MockQUSDC | 418 MockQUSDC sudah kamu tarik."
- Uji 2: "Bisa ditarik sekarang: 0 MockQUSDC | 177 MockQUSDC sudah kamu tarik."
- Uji 3: "Bisa ditarik sekarang: 0 MockQUSDC | 397 MockQUSDC sudah kamu tarik."

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 1.018 MockQUSDC | 18 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 977 MockQUSDC | -23 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 8 MockQUSDC | 8 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

<!-- AKHIR UJI C1 TESTNET -->

## Catatan teks dari prediksi grup 2: status

1. /status grup selesai hanya menyebut hadiah. **Diperbaiki** (5ec8a8a).
2. Tidak ada pemberitahuan saat setoran diambil dari jaminan atau uang ditahan. **Diperbaiki** (52e7f6f, lalu c72fdec
   untuk anggota yang menang di putaran yang sama).
3. Calon satu-satunya mendapat kalimat "sementara anggota lain membuka". **Diperbaiki** (748fcd6).
4. Ancaman antrean di putaran terakhir. **Disimulasikan** di kasus C3: anggota itu memang masuk antrean lalu menang di
   putaran yang sama. Akibat sebenarnya: pot putaran itu berkurang 100 dan denda antrean 2 x 10. "Atau dikeluarkan"
   tidak mungkin terjadi di sini karena antrean masih kosong. Kalimatnya belum diubah, lihat catatan baru D6.
5. Kalimat tombol tarik menyebut komponen yang 0. **Diperbaiki** (e24bccb).
6. Tanda "!" tepat setelah ucapan selamat. **Diperbaiki** (dba28c6).
7. Istilah Tahanan dan Uang ditahan. **Diperbaiki** (9fc6160).

## Temuan dari kasus C: status

- **D1. Denda antrean tidak pernah disebut.** **Diperbaiki** (6c08e32): selama antre disebut jumlahnya sejauh ini,
  alasannya, dan penerimanya; saat arisan selesai pembayar dan penerima menerima pesan dengan angka pastinya.
- **D2. Angka bisa ditarik berbeda dengan sebenarnya** (297/397, 197/397, 297/177). **Diperbaiki di akarnya** (39d4d75):
  satu fungsi bisaDitarik untuk semua teks, dan simulasi menarik betul-betul untuk memeriksa setiap angka.
- **D3. Piutang dan bagian denda disebut hadiah.** **Diperbaiki** (3f809de): rincian dari buku besar event grup.
- **D4. Pesan antre sesudah sudah menang.** **Diperbaiki** (3cba69b).
- **D5. "Ikut undian cadangan" untuk calon yang masuk antrean.** **Diperbaiki** (96f449f), ditambah anggota antre yang
  akan menang lewat antrean tidak lagi bertanda "Tidak ikut undian" (2c2fc2e, ditemukan di simulasi uji C1).
- **D6. Ancaman antrean lebih berat dari akibatnya.** **Diperbaiki** (f1c9a49).

Pemeriksaan otomatis di setiap simulasi (gagal kalau tidak terpenuhi): setiap angka bisa ditarik di teks aplikasi dan
Telegram sama dengan token yang benar-benar masuk kalau ditarik saat itu; buku besar cocok dengan event DebtsSettled dan
keadaan anggota on-chain; saldo kontrak 0 setelah semua menarik.

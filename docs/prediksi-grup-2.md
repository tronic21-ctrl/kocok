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

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.09 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.39 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji Ketua: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.39 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 197 MockQUSDC, uang ditahan 100 MockQUSDC, dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.09 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.39 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.39 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 197 MockQUSDC, uang ditahan 100 MockQUSDC, dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.09 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.39 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.39 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.39 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 197 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.10 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.40 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 197 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.10 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari uangmu yang ditahan._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.40 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari uangmu yang ditahan._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji Ketua: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 197 MockQUSDC, uang ditahan 100 MockQUSDC, dan jaminan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.10 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari uangmu yang ditahan._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.40 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari uangmu yang ditahan._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 2: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 1 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 297 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 197 MockQUSDC, uang ditahan 100 MockQUSDC, dan jaminan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.10 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari uangmu yang ditahan._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.40 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 197 MockQUSDC dan jaminan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.10 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.10 WIT, setoran diambil dari uangmu yang ditahan._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.10 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.10 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.40 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.40 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.40 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari uangmu yang ditahan. Sisa jaminanmu sekarang 100 MockQUSDC, uang ditahan 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.40 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: kamu satu-satunya yang belum dapat giliran, jadi kamu tetap dapat giliran putaran ini walau amplop tidak dibuka, tanpa denda. Membuka amplop tidak wajib. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 297 MockQUSDC (hadiah 197 MockQUSDC dan jaminan 100 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 0 MockQUSDC.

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
- Denda antrean menurut kontrak: jumlah terlewat x setoran x 10%, ditagih saat arisan selesai, dibagi ke anggota yang
  menanggung (sebanding piutangnya).

Cara menjalankan ulang: `source scripts/dev-env.sh && cd frontend && node simulasi/kasus-c.ts`

<!-- MULAI KASUS C: dibuat oleh frontend/simulasi, jangan diubah manual -->

## Ringkasan kasus C (jalur antrean)

Pemenang putaran 1 dan 2 acak di antara anggota yang membuka amplop, jadi nama Uji Ketua dan Uji 2 bisa bertukar kalau dijalankan ulang. Angka untuk Uji 3 tidak berubah.

| Kasus | Pemenang P1 | Pemenang P2 | Pemenang P3 | Tarik akhir Uji Ketua | Tarik akhir Uji 2 | Tarik akhir Uji 3 |
|---|---|---|---|---|---|---|
| C1 | Uji Ketua | Uji 2 | Uji 3 | 397 MockQUSDC | 418 MockQUSDC | 177 MockQUSDC |
| C2 | Uji Ketua | Uji 2 | Uji 3 | 397 MockQUSDC | 428 MockQUSDC | 68 MockQUSDC |
| C3 | Uji 2 | Uji Ketua | Uji 3 | 407 MockQUSDC | 407 MockQUSDC | 178 MockQUSDC |

## Rincian kasus C

### Kasus C1: Uji 3 tidak setor di putaran 1 dan 2 (masuk antrean di putaran 2), lalu setor di putaran 3

#### Akhir putaran 1

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.09 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Pot 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.39 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 198 MockQUSDC | 0 MockQUSDC / 100 MockQUSDC | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 100 MockQUSDC / 0 MockQUSDC | 2 kali | antre sejak putaran 2 | ! Tidak ikut undian | ! Antre, belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, utangmu bertambah 100 MockQUSDC._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, dan jaminan serta uang ditahanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.39 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, dan jaminan serta uang ditahanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 198 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kamu sedang antre. Menyetor membuat utangmu tidak bertambah. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (antre): "Kocok grup #1: jaminanmu habis di putaran 2, jadi kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 198 MockQUSDC; Piutang dari anggota lain: 100 MockQUSDC
- Uji 3: Antre sejak putaran 2; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC; Utang ke anggota lain: 100 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 318 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 418 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 177 MockQUSDC | - | 2 kali | antre sejak putaran 2 | ! Tidak ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 177 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 177 MockQUSDC: hadiah 177 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 197 MockQUSDC, uang ditahan 100 MockQUSDC, dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 418 MockQUSDC (hadiah 318 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 177 MockQUSDC (hadiah 177 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 100 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 20 MockQUSDC.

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

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.09 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 1, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Pot 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.39 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 198 MockQUSDC | 0 MockQUSDC / 100 MockQUSDC | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | 100 MockQUSDC / 0 MockQUSDC | 2 kali | antre sejak putaran 2 | ! Tidak ikut undian | ! Antre, belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, utangmu bertambah 100 MockQUSDC._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, dan jaminan serta uang ditahanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.39 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, dan jaminan serta uang ditahanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 198 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kamu sedang antre. Menyetor membuat utangmu tidak bertambah. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (antre): "Kocok grup #1: jaminanmu habis di putaran 2, jadi kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 198 MockQUSDC; Piutang dari anggota lain: 100 MockQUSDC
- Uji 3: Antre sejak putaran 2; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC; Utang ke anggota lain: 100 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Pot 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 328 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 428 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 68 MockQUSDC | - | 3 kali | antre sejak putaran 2 | ! Tidak ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 68 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 3, dan jaminan serta uang ditahanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi pot yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 3, dan jaminan serta uang ditahanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi pot yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 68 MockQUSDC: hadiah 68 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 397 MockQUSDC (hadiah 197 MockQUSDC, uang ditahan 100 MockQUSDC, dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 428 MockQUSDC (hadiah 328 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 68 MockQUSDC (hadiah 68 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 100 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 30 MockQUSDC.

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

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 2 sebelum Senin 13.09 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 0 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.09 WIT, setoran diambil dari jaminanmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- tidak ada

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 11.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.09 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.09 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, lalu "Langkah berikutnya: setor 100 MockQUSDC untuk putaran 3 sebelum Senin 14.39 WIT. Pemenang tetap setor sampai arisan selesai.". Untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | 0 kali | tidak | Ikut undian | Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | 1 kali | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 14.39 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 13.39 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 2, jadi setoran 100 MockQUSDC diambil dari jaminanmu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 14.39 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Pot 200 MockQUSDC - upah kocok 2 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 198 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas. Untuk anggota lain "Pemenang putaran 3: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Terlewat | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 307 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 407 MockQUSDC. _Jaminan dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 207 MockQUSDC | - | 0 kali | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 407 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 178 MockQUSDC | - | 2 kali | antre sejak putaran 3 | Ikut undian cadangan | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 178 MockQUSDC. _Hadiah yang belum ditarik pindah ke dompetmu._ |

Pemberitahuan potongan di aplikasi (paling atas layar grup):

- Uji 3: "! Kamu belum setor di putaran 3, dan jaminan serta uang ditahanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi pot yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC."

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- sesudah kocok, untuk Uji 3 (potong): "Kocok grup #1: kamu belum setor di putaran 3, dan jaminan serta uang ditahanmu sudah habis. Karena kamu pemenang putaran ini, setoran 100 MockQUSDC tidak menjadi utang, tetapi pot yang kamu terima berkurang sebesar itu. Sisa jaminanmu sekarang 0 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 178 MockQUSDC: hadiah 178 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (antre): "Kocok grup #1: jaminanmu habis di putaran 3, jadi kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 407 MockQUSDC (hadiah 307 MockQUSDC dan jaminan 100 MockQUSDC)
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Uang ditahan: 100 MockQUSDC; Bisa ditarik sekarang: 407 MockQUSDC (hadiah 207 MockQUSDC, uang ditahan 100 MockQUSDC, dan jaminan 100 MockQUSDC)
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Uang ditahan: 0 MockQUSDC; Bisa ditarik sekarang: 178 MockQUSDC (hadiah 178 MockQUSDC)

Pelunasan saat arisan selesai: utang terkumpul 0 MockQUSDC, utang tidak tertutup 0 MockQUSDC, denda antrean 20 MockQUSDC.

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 1.007 MockQUSDC | 7 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 1.007 MockQUSDC | 7 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 978 MockQUSDC | -22 MockQUSDC |
| keeper | 0 MockQUSDC | 8 MockQUSDC | 8 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

<!-- AKHIR KASUS C -->

## Catatan teks dari prediksi grup 2: status

1. /status grup selesai hanya menyebut hadiah. **Diperbaiki** (e30b7fd).
2. Tidak ada pemberitahuan saat setoran diambil dari jaminan atau uang ditahan. **Diperbaiki** (3f0533c, lalu 120dd16
   untuk anggota yang menang di putaran yang sama).
3. Calon satu-satunya mendapat kalimat "sementara anggota lain membuka". **Diperbaiki** (0a954b0).
4. Ancaman antrean di putaran terakhir. **Disimulasikan** di kasus C3: anggota itu memang masuk antrean lalu menang di
   putaran yang sama. Akibat sebenarnya: pot putaran itu berkurang 100 dan denda antrean 2 x 10. "Atau dikeluarkan"
   tidak mungkin terjadi di sini karena antrean masih kosong. Kalimatnya belum diubah, lihat catatan baru D6.
5. Kalimat tombol tarik menyebut komponen yang 0. **Diperbaiki** (4417dad).
6. Tanda "!" tepat setelah ucapan selamat. **Diperbaiki** (0fff36e).
7. Istilah Tahanan dan Uang ditahan. **Diperbaiki** (3ca8863).

## Teks yang mungkin membingungkan dari kasus C (belum diperbaiki)

Dicatat dari hasil simulasi kasus C. Tidak ada yang diubah, menunggu keputusan Riko.

- **D1. Denda antrean tidak pernah disebut.** Pesan antre dan panel Uangku hanya menulis "Setoran yang terlewat
  dipotong dari hadiahmu". Denda 10% setoran per putaran terlewat (C1: 20, C2: 30) tidak disebut di mana pun, jadi
  Uji 3 menarik 177 di C1 tanpa tahu dari mana selisih 20 itu.
- **D2. Rincian pengumuman pemenang berbeda dengan yang bisa ditarik.** Untuk pemenang lewat antrean di putaran
  terakhir, pengumuman menulis "= Bisa ditarik 297" (dari event kocok), tapi tombol dan Telegram menunjukkan 177
  (setelah utang 100 dan denda 20 dilunasi). Pengumuman tidak menyebut pelunasan utang dan denda.
- **D3. Piutang dan bagian denda disebut "hadiah".** Di C1, Uji 2 yang menanggung kekurangan Uji 3 menarik 418, dan
  /status menulis "hadiah 318" (198 hadiah + 100 piutang yang dilunasi + 20 bagian denda). Tidak ada kalimat yang
  menjelaskan piutang lunas dan bagian denda.
- **D4. Pesan antre terkirim sesudah sudah menang.** Di C3, Uji 3 masuk antrean dan menang di kocok yang sama, lalu
  menerima "jaminanmu habis di putaran 3, jadi kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir".
- **D5. "Ikut undian cadangan" untuk calon yang akan masuk antrean.** Di C3, sebelum kocok putaran 3 Uji 3 bertanda
  "Ikut undian cadangan". Kenyataannya kocok lebih dulu memasukkannya ke antrean (tidak setor dan jaminan habis), lalu
  ia menang lewat antrean, bukan undian cadangan. Hasilnya sama, tapi labelnya tidak tepat.
- **D6. Ancaman antrean lebih berat dari akibatnya** (catatan 4 lama). Pengingat setor putaran terakhir menyebut
  "pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)". Di C3 akibat sebenarnya: tetap menang,
  pot berkurang 100, dan denda 20.

# Prediksi uji grup 2 (testnet)

Tabel ini dipakai untuk mencocokkan hasil uji grup 2 di testnet. Setiap angka dan teks di bawah dihasilkan oleh
simulasi di anvil yang memakai fungsi yang sama dengan aplikasi (`frontend/src/chain/aksi.ts`, `statusAnggota`,
`daftarAksi`) dan bot Telegram (`dueReminders`, `memberSummary`). Teks di tabel adalah teks yang akan tampil.

Cara menjalankan ulang (dari root repo, sekitar 1 menit):

```bash
source scripts/dev-env.sh && cd frontend && node simulasi/grup-2.ts
```

Skrip hanya menimpa bagian di antara penanda tabel. Bagian lain di file ini ditulis manual.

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

<!-- MULAI TABEL: dibuat oleh frontend/simulasi/grup-2.ts, jangan diubah manual -->

## Ringkasan semua kasus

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

## Rincian per kasus

### Cabang A, yang tidak setor Uji Ketua. Pemenang putaran 1: Uji 2

#### Akhir putaran 1

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 100 MockQUSDC = bisa ditarik 197 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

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

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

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

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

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

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari uangmu yang ditahan._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 3**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC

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

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari uangmu yang ditahan._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari uangmu yang ditahan._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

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

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari uangmu yang ditahan._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari uangmu yang ditahan._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh). / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 0 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 297 MockQUSDC: hadiah 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 0 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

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

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.15 WIT, setoran diambil dari uangmu yang ditahan._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.15 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.45 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.45 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC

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

Pengumuman di aplikasi: untuk Uji 3 "Selamat, kamu dapat giliran putaran 1!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 1: Uji 3".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | ! Tidak ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.16 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.16 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 100 MockQUSDC | 197 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 12.16 WIT, setoran diambil dari uangmu yang ditahan._ |

Pesan Telegram selama putaran 1 sampai sesudah kocok:

- awal setor, untuk Uji Ketua (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 2 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal setor, untuk Uji 3 (setor): "Kocok grup #1, putaran 1: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 10.45 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 3 (buka): "Kocok grup #1, putaran 1: amplopmu belum dibuka. Buka sebelum 9 Nov, 11.15 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.16 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.16 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 2: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 12.16 WIT. Kalau tidak menyetor, setoran diambil dari uangmu yang ditahan. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 1! Bisa ditarik sekarang 197 MockQUSDC, ditahan 100 MockQUSDC untuk menjamin setoran berikutnya. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Belum dapat giliran; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 2: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 100 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 2

Pemenang: **Uji 2**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji 2 "Selamat, kamu dapat giliran putaran 2!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 2: Uji 2".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 0 MockQUSDC | - | tidak | Ikut undian | ! Belum setor | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.46 WIT, setoran diambil dari jaminanmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | ! Belum setor (giliran putaran 2) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.46 WIT, setoran diambil dari jaminanmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | ! Belum setor (giliran putaran 1) | Setor 100 MockQUSDC. _Kalau belum setor sampai Senin 13.46 WIT, setoran diambil dari jaminanmu._ |

Pesan Telegram selama putaran 2 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.46 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- awal buka amplop, untuk Uji 2 (buka): "Kocok grup #1, putaran 2: amplopmu belum dibuka. Buka sebelum 9 Nov, 12.46 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.46 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.46 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 3 (setor): "Kocok grup #1, putaran 3: setoran 100 MockQUSDC belum masuk. Batas setor 9 Nov, 13.46 WIT. Kalau tidak menyetor, setoran diambil dari jaminanmu. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji 2 (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Bisa ditarik sekarang 297 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Belum dapat giliran; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 0 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Setoran putaran 3: belum masuk; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Akhir putaran 3

Pemenang: **Uji Ketua**. Pot 300 MockQUSDC - upah kocok 3 MockQUSDC - uang ditahan 0 MockQUSDC = bisa ditarik 297 MockQUSDC.

Pengumuman di aplikasi: untuk Uji Ketua "Selamat, kamu dapat giliran putaran 3!" dengan rincian di atas, untuk anggota lain "Pemenang putaran 3: Uji Ketua".

| Anggota | Jaminan | Uang ditahan | Bisa ditarik | Utang / piutang | Antre | Status sebelum kocok | Status sesudah kocok | Tombol utama sesudah kocok |
|---|---|---|---|---|---|---|---|---|
| Uji Ketua | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Ikut undian | Sudah dapat giliran (putaran 3) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 2 | 100 MockQUSDC | 0 MockQUSDC | 297 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 2) | Sudah dapat giliran (putaran 2) | Tarik semua sisa uang 397 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |
| Uji 3 | 100 MockQUSDC | 0 MockQUSDC | 197 MockQUSDC | - | tidak | Sudah dapat giliran (putaran 1) | Sudah dapat giliran (putaran 1) | Tarik semua sisa uang 297 MockQUSDC. _Jaminan, uang yang ditahan, dan hadiah yang belum ditarik pindah ke dompetmu._ |

Pesan Telegram selama putaran 3 sampai sesudah kocok:

- awal buka amplop, untuk Uji Ketua (buka): "Kocok grup #1, putaran 3: amplopmu belum dibuka. Buka sebelum 9 Nov, 14.16 WIT. Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"
- sesudah kocok, untuk Uji Ketua (menang): "Kocok grup #1: selamat, kamu dapat giliran putaran 3! Arisan sudah selesai. Bisa ditarik sekarang 397 MockQUSDC: hadiah 297 MockQUSDC dan jaminan 100 MockQUSDC. / Buka grup: https://kocokarisan.vercel.app/#/grup/1"

/status sesudah kocok:

- Uji Ketua: Sudah dapat giliran di putaran 3; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 2: Sudah dapat giliran di putaran 2; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 297 MockQUSDC
- Uji 3: Sudah dapat giliran di putaran 1; Jaminan: 100 MockQUSDC; Tahanan: 0 MockQUSDC; Bisa ditarik: 197 MockQUSDC

#### Saldo akhir setelah semua menarik

| Wallet | Saldo awal | Saldo akhir | Selisih |
|---|---|---|---|
| Uji Ketua | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 2 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| Uji 3 | 1.000 MockQUSDC | 997 MockQUSDC | -3 MockQUSDC |
| keeper | 0 MockQUSDC | 9 MockQUSDC | 9 MockQUSDC |
| kontrak Kocok | - | 0 MockQUSDC | - |

<!-- AKHIR TABEL -->

## Teks yang mungkin membingungkan di skenario ini (belum diperbaiki)

Dicatat dari hasil simulasi di atas. Tidak ada yang diubah, menunggu keputusan Riko.

1. **/status di grup yang sudah selesai hanya menyebut hadiah.** Uji 2 di kasus A1 membaca "Bisa ditarik: 197"
   di /status, padahal tombol aplikasi menunjukkan "Tarik semua sisa uang 397" (hadiah 197 + uang ditahan 100 +
   jaminan 100). Ini sejenis dengan bug pesan pemenang terakhir yang baru diperbaiki (commit 61a3fbd), tapi di /status.
2. **Tidak ada pemberitahuan saat setoran diambil dari jaminan atau uang ditahan.** Yang tidak setor di putaran 2
   tiba-tiba melihat Jaminan 0 (cabang A) atau Uang ditahan 0 (cabang B), dan di akhir menarik 297 sementara yang lain
   397. Tidak ada pesan di aplikasi atau Telegram yang menjelaskan "setoran putaran 2 diambil dari jaminanmu".
   Pertanyaan yang mungkin muncul: "kenapa saya cuma 297?", padahal semua anggota rugi sama, 3.
3. **Pengingat buka amplop untuk calon satu-satunya.** Di putaran 3 hanya satu anggota yang belum menang. Ia tetap
   menerima "Kalau tidak dibuka sementara anggota lain membuka, kamu tidak ikut undian putaran ini", padahal tidak
   ada anggota lain yang ikut. Kalau ia tidak membuka, kontrak memakai undian cadangan dan ia tetap menang.
   Kalimat yang sama ada di tombol Buka amplop.
4. **Ancaman antrean di putaran terakhir.** Di cabang A, yang jaminannya habis menerima pengingat putaran 3:
   "jaminanmu sudah habis, jadi kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)".
   Di putaran terakhir ia satu-satunya yang belum menang. Menurut kontrak, kalau ia tidak setor ia memang masuk
   antrean, lalu tetap menang di putaran itu juga lewat antrean, dan setoran yang terlewat menjadi utang yang
   dipotong dari hadiahnya. Jadi kalimatnya benar, tapi "antrean terakhir" dan "dikeluarkan" terdengar jauh lebih
   berat daripada akibat sebenarnya. Kemungkinan ini (tidak setor di putaran terakhir) belum disimulasikan.
5. **Tombol Tarik semua sisa uang menyebut bagian yang nol.** Kalimat akibatnya selalu "Jaminan, uang yang ditahan,
   dan hadiah yang belum ditarik pindah ke dompetmu", walau jaminan dan uang ditahan sudah 0 (misalnya Uji Ketua
   di kasus A1, yang menarik 297). Ini bertentangan dengan prinsip prioritas 1 (kalimat mengikuti angka sebenarnya).
6. **Tanda "!" tepat setelah menang.** Begitu kocok selesai, pemenang melihat "Selamat, kamu dapat giliran" di atas,
   tapi di daftar anggota statusnya "! Belum setor (giliran putaran 1)". Benar (putaran berikutnya sudah mulai),
   tapi tanda "!" langsung setelah ucapan selamat bisa terasa seperti ada yang salah.
7. **Istilah berbeda.** Aplikasi menulis "Uang ditahan", sedangkan /status di Telegram menulis "Tahanan".

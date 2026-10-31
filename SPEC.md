# Spesifikasi Kontrak Kocok (MVP)

Arisan on-chain dengan dua mekanisme inti: **jaminan berjalan** dan **kocok bareng**. Uang dipegang kontrak, tidak ada admin, dan agent AI tidak punya kuasa khusus di kontrak.

## Peran

| Peran | Yang bisa dilakukan |
|---|---|
| Ketua | Membuat grup (`createGroup`). Tidak otomatis jadi anggota, harus `join` juga. |
| Anggota | `join`, `leave`, `contribute`, `reveal`, `claim`, `withdraw`. |
| Keeper (biasanya agent) | Memanggil `draw` setelah waktunya, dibayar fee maksimal 2% dari pot. Siapa pun boleh memanggil `draw`, jadi agent tidak punya kuasa yang tidak dimiliki orang lain. |

Kecerdasan agent ada di luar kontrak: menyarankan besar jaminan dari riwayat on-chain, mengingatkan jatuh tempo, menjelaskan kejadian dalam bahasa sehari-hari, dan memanggil `draw` tepat waktu.

## Siklus grup

1. **Open:** grup dibuat, anggota bergabung dan mengunci jaminan `g` (minimal `minCollateral`, yang minimal sama dengan satu setoran `c`). Tiap anggota boleh mengunci lebih dari minimal. Selama grup belum penuh, anggota boleh keluar lewat `leave` dan jaminannya kembali utuh, supaya uang tidak terkunci kalau grup tidak pernah penuh.
2. **Active:** saat anggota penuh, putaran 1 dimulai. Setiap putaran punya dua fase:
   - **Fase setor** sampai `contributeDeadline`: anggota membayar `c`. Yang belum menang wajib menyertakan komitmen angka rahasia.
   - **Fase buka** sampai `revealDeadline`: yang belum menang membuka angka rahasianya.
   - Setelah `revealDeadline`, siapa pun memanggil `draw`.
3. **Completed:** semua anggota aktif sudah menang. Anggota mengambil sisa jaminan dan tahanan lewat `withdraw`.

## Jaminan berjalan dan coverage

Ketua menentukan `coverageBps` saat membuat grup, antara 50% dan 100%. Angka ini terlihat oleh setiap orang sebelum bergabung, jadi semua anggota menyetujui tingkat risikonya.

Saat anggota menang dan setelah itu masih ada `R` putaran yang harus ia bayar:

```
bagian dijamin = coverage x R x c
H = max(0, bagian dijamin - g)
bisa diklaim = pot - fee - H
```

Hadiah tidak dikirim saat `draw`. Kontrak mencatatnya, lalu pemenang menariknya sendiri lewat `claim` kapan saja. Kalau token memblokir alamat pemenang, hanya penarikan dia yang gagal dan grup tetap berjalan. Hadiah yang belum diklaim ikut terbawa saat `withdraw`.

`H` ditahan kontrak dan **dipakai otomatis untuk membayar setoran berikutnya** kalau ia tidak menyetor sendiri. Kalau `H` habis, kekurangannya diambil dari jaminan `g`. Sisa `H` dan `g` dikembalikan di akhir.

Arti coverage, dengan contoh 5 orang, setoran 100, jaminan 100, menang putaran 1 (R = 4):

| Coverage | H | Bisa diklaim | Sudah keluar | Kredit bersih | Risiko anggota lain |
|---|---|---|---|---|---|
| 100% | 300 | 200 | 200 | 0 | 0 |
| 60% | 140 | 360 | 200 | 160 | maksimal 160 |

Catatan: fee diabaikan (fee 0) supaya angkanya mudah dibaca.

- **Coverage 100%** adalah tabungan berkomitmen yang aman. Pemenang awal hanya menerima kembali uangnya sendiri, tanpa kredit. Secara umum, arus kas bersih pemenang saat menang adalah `-fee` di putaran berapa pun.
- **Coverage di bawah 100%** memberi pemenang awal kredit sebesar `(100% - coverage) x R x c`. Kalau ia kabur, kerugian anggota jujur **tidak pernah melebihi kredit yang diberikan**, dan kerugian itu jatuh pada pemenang-pemenang terakhir lewat pot yang mengecil. Ini dibuktikan oleh tes `test_partialCoverage_runawayLossEqualsCreditGiven`.

Batas bawah 50% (`MIN_COVERAGE_BPS`) menjaga agar risiko grup tetap terbatas.

Pembulatan: `bagian dijamin` dihitung dengan mengalikan semuanya dulu, lalu membagi `BPS` di akhir, sehingga hasilnya dibulatkan ke bawah paling banyak 1 satuan terkecil (0,000001 QUSDC) per kemenangan. Arah ini sedikit menguntungkan pemenang dan merupakan keputusan sadar: selisihnya bisa diabaikan, dan hanya terjadi saat coverage di bawah 100%, ketika grup memang sudah menanggung risiko kredit. Dengan coverage 100%, `R x c x 10_000 / 10_000` selalu habis dibagi, jadi janji `H + g >= R x c` tetap berlaku persis.

Roadmap (di luar MVP): coverage per anggota berdasarkan riwayat. Anggota baru mulai dari 100%, lalu agent mengusulkan coverage lebih rendah, artinya kredit lebih besar, setelah ia menyelesaikan siklus tanpa telat.

## Kocok bareng

1. Saat menyetor, anggota yang belum menang mengirim `commitment = keccak256(secret, alamat, groupId, round)`.
2. Di fase buka, ia mengirim `secret`. Kontrak menggabungkan semua rahasia jadi `seed`.
3. Pemenang = `kandidat[seed % jumlahKandidat]`. Kandidat hanya yang sudah membuka angkanya.

Sifat penting: yang tidak membuka angka tidak ikut diundi. Jadi kalau satu orang hanya memegang satu alamat, menahan angka tidak bisa membuat dirinya menang. Paling jauh hanya mengubah siapa orang lain yang menang.

Batas MVP yang diakui: orang yang memegang dua alamat atau lebih di grup yang sama, atau beberapa anggota yang bersekongkol, bisa memilih alamat mana yang membuka angka dan mengarahkan undian ke pihaknya sendiri. Ini dibuktikan oleh tes `test_sybilPair_steersWinnerToItselfByWithholding`.

Komitmen mengikat alamat pemiliknya, jadi tidak bisa disalin orang lain.

Kalau tidak ada satu pun yang membuka angka, kontrak memakai `blockhash` sebagai cadangan. Cadangan ini lemah dan bisa dipengaruhi pemanggil `draw`, jadi hanya dipakai dalam keadaan darurat dan ditandai di event `Drawn` (`fallbackSeed = true`).

## Gagal bayar

Saat `draw`, setiap anggota yang belum membayar putaran ini ditutup dengan urutan:

1. Dari tahanan `H` (normal untuk pemenang, tidak dihitung telat).
2. Dari jaminan `g` (dihitung telat, `missCount` naik).
3. Kalau jaminan tidak cukup dan anggota **belum menang**: ia dikeluarkan (`expelled`), sisa jaminannya masuk pot, dan ia tidak bisa menang lagi.

Batas MVP yang diakui: anggota yang dikeluarkan sebelum menang mengurangi pot putaran-putaran berikutnya sebesar `c` per putaran. Mitigasinya: jaminan minimal satu setoran (satu kali telat tertutup penuh), dan agent menyarankan jaminan lebih besar untuk anggota berisiko.

## Tiga janji yang diuji (test/KocokInvariant.t.sol)

Tes invariant dijalankan dua kali: untuk grup coverage 100% dan grup coverage 60%.

1. Saldo token kontrak selalu sama dengan total kewajibannya (`groupLiabilities`). Kontrak tidak pernah membayar lebih dari kas.
2. Dengan coverage 100%, setiap pemenang selalu punya `H + g` yang cukup untuk semua sisa setorannya. Dengan coverage di bawah 100%, janji ini sengaja tidak berlaku, karena selisihnya adalah kredit.
3. Hitungan anggota yang belum menang selalu konsisten, dan tidak ada yang menang dua kali.

## Di luar MVP

Mode lelang, verifikasi QIE ID (solusi jangka panjang untuk satu orang dengan banyak alamat), nama `.qie`, dan pemutaran dana untuk imbal hasil sengaja tidak dibuat dulu.

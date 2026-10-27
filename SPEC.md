# Spesifikasi Kontrak Kocok (MVP)

Arisan on-chain dengan dua mekanisme inti: **jaminan berjalan** dan **kocok bareng**. Uang dipegang kontrak, tidak ada admin, dan agent AI tidak punya kuasa khusus di kontrak.

## Peran

| Peran | Yang bisa dilakukan |
|---|---|
| Ketua | Membuat grup (`createGroup`). Tidak otomatis jadi anggota, harus `join` juga. |
| Anggota | `join`, `contribute`, `reveal`, `withdraw`. |
| Keeper (biasanya agent) | Memanggil `draw` setelah waktunya, dibayar fee maksimal 2% dari pot. Siapa pun boleh memanggil `draw`, jadi agent tidak punya kuasa yang tidak dimiliki orang lain. |

Kecerdasan agent ada di luar kontrak: menyarankan besar jaminan dari riwayat on-chain, mengingatkan jatuh tempo, menjelaskan kejadian dalam bahasa sehari-hari, dan memanggil `draw` tepat waktu.

## Siklus grup

1. **Open:** grup dibuat, anggota bergabung dan mengunci jaminan `g` (minimal `minCollateral`, yang minimal sama dengan satu setoran `c`). Tiap anggota boleh mengunci lebih dari minimal.
2. **Active:** saat anggota penuh, putaran 1 dimulai. Setiap putaran punya dua fase:
   - **Fase setor** sampai `contributeDeadline`: anggota membayar `c`. Yang belum menang wajib menyertakan komitmen angka rahasia.
   - **Fase buka** sampai `revealDeadline`: yang belum menang membuka angka rahasianya.
   - Setelah `revealDeadline`, siapa pun memanggil `draw`.
3. **Completed:** semua anggota aktif sudah menang. Anggota mengambil sisa jaminan dan tahanan lewat `withdraw`.

## Jaminan berjalan

Saat anggota menang dan setelah itu masih ada `R` putaran yang harus ia bayar:

```
H = max(0, R x c - g)
diterima langsung = pot - fee - H
```

`H` ditahan kontrak dan **dipakai otomatis untuk membayar setoran berikutnya** kalau ia tidak menyetor sendiri. Kalau `H` habis, kekurangannya diambil dari jaminan `g`. Karena `H + g >= R x c`, setoran pemenang selalu tertutup walaupun ia kabur. Sisa `H` dan `g` dikembalikan di akhir.

Catatan desain: dokumen rencana awalnya menyebut "melepas H bertahap tiap menyetor". Implementasi memakai H untuk membayar setoran secara otomatis. Arus uangnya sama, tapi kodenya lebih sederhana.

## Kocok bareng

1. Saat menyetor, anggota yang belum menang mengirim `commitment = keccak256(secret, alamat, groupId, round)`.
2. Di fase buka, ia mengirim `secret`. Kontrak menggabungkan semua rahasia jadi `seed`.
3. Pemenang = `kandidat[seed % jumlahKandidat]`. Kandidat hanya yang sudah membuka angkanya.

Sifat penting: yang tidak membuka angka tidak ikut diundi. Jadi menahan angka tidak pernah bisa membuat diri sendiri menang. Paling jauh hanya mengubah siapa orang lain yang menang.

Komitmen mengikat alamat pemiliknya, jadi tidak bisa disalin orang lain.

Kalau tidak ada satu pun yang membuka angka, kontrak memakai `blockhash` sebagai cadangan. Cadangan ini lemah dan bisa dipengaruhi pemanggil `draw`, jadi hanya dipakai dalam keadaan darurat dan ditandai di event `Drawn` (`fallbackSeed = true`).

## Gagal bayar

Saat `draw`, setiap anggota yang belum membayar putaran ini ditutup dengan urutan:

1. Dari tahanan `H` (normal untuk pemenang, tidak dihitung telat).
2. Dari jaminan `g` (dihitung telat, `missCount` naik).
3. Kalau jaminan tidak cukup dan anggota **belum menang**: ia dikeluarkan (`expelled`), sisa jaminannya masuk pot, dan ia tidak bisa menang lagi.

Batas MVP yang diakui: anggota yang dikeluarkan sebelum menang mengurangi pot putaran-putaran berikutnya sebesar `c` per putaran. Mitigasinya: jaminan minimal satu setoran (satu kali telat tertutup penuh), dan agent menyarankan jaminan lebih besar untuk anggota berisiko.

## Tiga janji yang diuji (test/KocokInvariant.t.sol)

1. Saldo token kontrak selalu sama dengan total kewajibannya (`groupLiabilities`). Kontrak tidak pernah membayar lebih dari kas.
2. Setiap pemenang selalu punya `H + g` yang cukup untuk semua sisa setorannya.
3. Hitungan anggota yang belum menang selalu konsisten, dan tidak ada yang menang dua kali.

## Di luar MVP

Mode lelang, verifikasi QIE ID, nama `.qie`, dan pemutaran dana untuk imbal hasil sengaja tidak dibuat dulu.

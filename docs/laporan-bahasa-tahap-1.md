# Laporan dua bahasa, Tahap 1: fondasi dan aplikasi

Cabang `bahasa` dari `main`. Belum di-push. `Kocok.sol` tidak disentuh.

## Ringkasan

Aplikasi sekarang bisa tampil dalam bahasa Indonesia (bawaan) atau Inggris lewat tombol **ID / EN** di kanan bilah atas. Semua teks layar, tombol, status, peringatan, dan pesan transaksi diambil dari dua kamus: `frontend/src/bahasa/id.ts` dan `en.ts`. Kalau satu kunci hilang di salah satu kamus, `npm run build` gagal. Angka mengikuti bahasa: "1.000" dan "100,5" di ID, "1,000" dan "100.5" di EN, di tampilan maupun di kolom isian. Uang tetap bigint, tidak pernah lewat float.

Bot Telegram tetap berbahasa Indonesia. Bot memakai file logika yang sama, tapi tidak pernah mengganti bahasa, jadi selalu mendapat kalimat Indonesia.

## Daftar commit

| Commit | Isi |
|---|---|
| `898e4d9` | Fondasi: bahasa aktif, kamus bertipe, format dan baca angka per bahasa, jebakan isian, tes |
| `4d11b46` | Teks logika dan transaksi pindah ke kamus (bahasa Indonesia tetap sama persis) |
| `efbafc9` | Layar aplikasi dua bahasa, tombol ID / EN, tes lama yang disesuaikan, tes tampilan EN |
| `27802b3` | Dua perbaikan teks grup selesai |
| (commit ini) | Simulasi uang memeriksa angka layar EN, daftar istilah di `desain-kocok.md`, laporan ini |

## Hasil tes

| Perintah | Hasil |
|---|---|
| `npm test` (frontend), commit terakhir | 256 lulus, 0 gagal (exit 0) |
| `npm run test:tampilan` (ID dan EN), sesudah commit `27802b3` | 24 lulus, 0 gagal |
| `npm run uji:simulasi` | lulus (exit 0): 1.072 angka "bisa ditarik" di 42 akhir putaran cocok dengan token yang benar-benar masuk, termasuk 458 angka di layar bahasa Inggris; jumlah "sudah kamu tarik" / "You have withdrawn" juga dicocokkan di kedua bahasa |
| `npm test` (agent), kode terakhir | 182 lulus, 0 gagal (exit 0) |

Tinggi bilah atas di 360 px: beranda 75,5 px, layar grup 70,7 px, sama di ID dan EN. Semua label tombol yang memuat uang tetap satu baris di kedua bahasa, dan status tetap di bawah nama.

## Tes lama yang diubah (semua dengan izinmu)

Tes-tes ini dulu mencocokkan teks Indonesia harfiah di dalam JSX. Begitu teks pindah ke kamus, mereka pasti gagal walaupun layarnya sama. Maksud tiap tes dipertahankan: teks Indonesianya sekarang dicek di kamus ID (kalimatnya sama persis), dan layarnya dicek memakai kunci kamus yang benar.

| File | Baris lama | Sekarang |
|---|---|---|
| `alur.test.ts` | 81-82: "Kamu sudah gabung. Tunggu ..." dan tombol Ajak anggota di JSX | kalimat dicek di kamus, JSX dicek memakai `t.tungguAnggota(...)` dan `{t.ajakAnggota}` |
| `alur.test.ts` | 89-90: petunjuk jaminan dan "(paling aman)" | `t.samaSetoran(baca.setoran.ok ? angka(...) : undefined)` dan `t.palingAman`; teksnya dicek di kamus |
| `buat-grup-isian.test.ts` | 32-34: placeholder dan bantuan kolom "Lainnya" | `placeholder={t.lainnya}`, `{t.lainnyaBantuan}`; kolom tetap tanpa `inputMode` |
| `istilah-waktu.test.ts` | 21-24: "Paling cepat {durasi...}" | `t.palingCepat(batas ? durasi(...))`; pemeriksaan "Fase/Batas kontrak" ikut membaca kamus ID |
| `kolom-durasi.test.ts` | 40: label tombol Buat grup | `dompet ? t.tombol : t.tombolSambung`; teksnya dicek di kamus |
| `halaman-grup.test.ts` | 61-65, 69-70, 87, 91: kartu Selamat, judul Pemenang, "lewat antrean", Ajak anggota | potongan kartu Selamat dibatasi `<h2>{t.selamat}` dan `<h2>{t.pemenang}`; "putaran N" tetap di span tanpa-patah; teks dicek di kamus |
| `teks-cadangan.test.ts` | 20-21: kalimat amplop dibuka dan `{TEKS_CADANGAN_BELUM_BUKA}` | `{t.sudahAdaBuka}` dan `{teksCadanganBelumBuka()}`; versi ID-nya terbukti sama dengan konstanta lama |
| `atas-layar.test.ts` | 44: grup selesai "... 297 MockQUSDC sudah kamu tarik." | "Putaran 1: kamu dapat giliran." (perbaikan teks dobel) |
| `tampilan/layar-aplikasi-360.tampilan.ts` | mesin tes (bukan assertion) | dipindah ke `tampilan/layar-aplikasi.ts` supaya versi EN memakai mesin yang sama. Badan `test(...)` terbukti identik (dicek dengan `diff`). Yang ditambah ke mesin hanya pilihan bahasa, label kolom, dan daftar label tab untuk EN; bawaannya tetap ID. |

Koreksi dari pertanyaanku waktu itu: aku menyebut "baris 41", padahal teks grup selesai yang aku kutip ada di baris 44. Baris 41 adalah grup yang masih berjalan dan tidak aku ubah.

## Dua perbaikan teks

### "X MockQUSDC sudah kamu tarik" tampil dua kali di grup selesai

Baris riwayat di atas ("Putaran 1: kamu dapat giliran. 297 MockQUSDC sudah kamu tarik.") dan catatan di Uangku menyebut jumlah yang sama. Di grup selesai, baris atas sekarang cukup "Putaran 1: kamu dapat giliran.", dan jumlahnya disebut sekali di Uangku.

**Perlu keputusanmu:** di pertanyaanku dulu aku bilang grup yang masih berjalan tidak dobel. Itu salah. Kalau putaran sudah berganti dan hadiah sudah ditarik, grup berjalan juga menampilkan jumlahnya di baris atas dan di Uangku. Aku tidak mengubahnya karena di luar izinmu (baris 41 mengunci teks itu). Kalau mau dirapikan juga, cukup satu baris di `kartuSelamatRingkas` ditambah perubahan baris 41.

### "Putaran N: tidak ada jaminan yang bisa diambil saat kocok."

Artinya: di putaran N kamu tidak setor, dan saat kocok jaminanmu (dan uang ditahan, kalau pernah menang) sudah habis, jadi tidak ada yang bisa diambil otomatis untuk menutup setoran itu. Akibatnya tidak disebut di kalimat itu: kalau kamu sudah pernah menang, setoran itu menjadi utang yang dipotong dari hadiahmu; kalau belum, kamu masuk antrean dengan utang dan denda antrean.

Di grup yang sudah selesai, kalimat ini membingungkan karena hanya menyebut apa yang *tidak* terjadi, sementara semuanya sudah dilunasi. Akibat lengkapnya sudah ada di Uangku, bagian "Setoran yang diambil otomatis" ("... jaminanmu sudah habis. Setoran 100 MockQUSDC menjadi utangmu, dipotong dari hadiahmu."), dan anggota tidak bisa berbuat apa-apa lagi. Jadi di grup selesai baris ini **dihapus**. Di grup yang masih berjalan, baris ini tetap tampil apa adanya.

Saran (belum dikerjakan): baris saudaranya, "Putaran N: setoranmu diambil otomatis saat kocok.", di grup selesai juga hanya mengulang Uangku. Kalau setuju, bisa disembunyikan dengan cara yang sama.

## Keputusan penting

1. **Bahasa aktif disimpan sebagai satu nilai global** (`aturBahasa`), sama seperti simbol token. Fungsi logika membaca kamus saat kalimat dibuat, jadi tanda tangan fungsi lama tidak berubah, semua tes lama tetap memakai bahasa Indonesia, dan bot yang tidak pernah mengganti bahasa tetap Indonesia.
2. **Isian formulir disimpan bersama bahasanya** (`{ teks, bahasa }`). Saat bahasa diganti, angkanya dibaca dengan aturan bahasa saat diketik lalu ditulis ulang dengan aturan bahasa baru: "1.000,5" menjadi "1,000.5", bukan dibaca ulang sebagai angka lain. Ini diuji di tes unit dan di Chrome sungguhan.
3. **Konstanta lama tetap ada dalam versi Indonesia** (`ATURAN_DENDA_ANTREAN`, `TEKS_CADANGAN_BELUM_BUKA`, `PESAN_UJI_DOMPET`, `TERJEMAHAN_GALAT`, dll.), karena dipakai tes dan bot. Layar memakai fungsi `teks...()` yang mengikuti bahasa aktif.
4. **Teks yang ditandatangani tidak diterjemahkan.** `TUJUAN_AMPLOP` ikut ditandatangani untuk membuat rahasia amplop; kalau berubah, amplop lama tidak bisa dibuka. Pesan tautan Telegram juga diperiksa bot kata per kata.
5. **Pemeriksaan kunci kamus cepat saat build** (`tsc -p tsconfig.kamus.json`, sekitar 17 detik) dan bukan typecheck penuh (3 menit di laptop ini). Tes `bahasa-kamus.test.ts` juga membandingkan kunci kedua kamus saat `npm test`.

## Risiko yang diketahui

- **Jam tetap WIT di kedua bahasa.** Nama hari dan bulan sudah ikut bahasa ("Saturday 14:00 WIT"), tapi zona waktu perangkat baru dikerjakan di Tahap 3.
- **Pesan status transaksi yang sedang tampil tidak ikut berganti bahasa.** Contohnya "Langkah 1 dari 2: ... Berhasil": teksnya dibuat saat transaksi berjalan. Sesudah aksi berikutnya, pesannya sudah dalam bahasa baru.
- **Isian yang salah tidak diubah saat ganti bahasa.** Contohnya "100.5" yang ditolak di ID menjadi sah di EN (seratus koma lima). Isian yang benar selalu tetap bernilai sama.
- **"Memuat Kocok..." di `Cangkang.tsx` masih Indonesia.** Cangkang dipakai bersama landing, jadi aku masukkan ke Tahap 2.
- **Tes agent `layanan-mati.test.ts` bisa gagal karena waktu habis** (`anvil_mine` 600 blok) saat laptop sedang berat. Ini terjadi dua kali sesudah commit `4d11b46`, dan kegagalan yang sama juga muncul di salinan `main` yang bersih, jadi bukan dari cabang ini. Saat beban laptop turun, seluruh tes agent lulus 182/182 di kode terakhir.
- **Tabel `docs/prediksi-grup-2.md` berubah lebih dari sekadar tanggal.** Pemenang di kasus yang diundi dengan cara cadangan (misalnya C3, C4) berbeda dari tabel lama, karena cara cadangan memakai blockhash anvil yang berubah tiap kali simulasi dijalankan. Semua angka uangnya tetap lolos pemeriksaan token.

## Yang perlu kamu coba

1. Buka aplikasi, tekan **EN**, muat ulang halaman: harus tetap EN. Buka di jendela privat: harus ID.
2. Buat grup: isi setoran "1.000,5", tekan EN. Kolom harus "1,000.5" dan "Check once more" menyebut 1,000.5.
3. Kolom "Lainnya" lama waktu: tulis "1,5 jam", tekan EN. Harus "1.5 hours" dan chip tidak tersorot.
4. Tekan Tab sampai tombol ID / EN, lalu Enter atau spasi.
5. Halaman "Pengingat lewat Telegram" versi EN: ada kalimat "The bot replies in Indonesian."
6. Baca teks EN di layar grup dan beri tanda kalimat yang terasa kaku. Ini bagian yang paling perlu mata manusia.

## Tahap berikutnya

Tahap 2 (landing), Tahap 3 (jam zona perangkat), dan Tahap 4 (bot dua zona) belum dimulai, sesuai permintaanmu.

# Laporan dua bahasa, Tahap 2 sampai 4, dan perbaikan sesudah Tahap 1

Cabang `bahasa`. Belum di-push. `Kocok.sol` tidak disentuh. Semua tahap selesai; tidak ada yang tertinggal di tengah.

## Perbaikan sesudah Tahap 1 (jawabanmu 1-3)

Commit `cebfeea`.

1. **"Sudah kamu tarik" sekali saja, juga di grup berjalan.** Baris riwayat kartu Selamat sekarang selalu "Putaran 1: kamu dapat giliran." tanpa jumlah; jumlahnya hanya di Uangku.
2. **"Putaran N: setoranmu diambil otomatis saat kocok." disembunyikan di grup selesai** (yang uangnya sudah ditarik semua), sama seperti baris "tidak ada jaminan". Rinciannya tetap di Uangku, bagian "Setoran yang diambil otomatis".
3. **Mode EN:** di dekat tombol yang meminta tanda tangan amplop (Contribute dan Open envelope, juga di beranda) dan tombol tanda tangan tautan Telegram, tampil "Your wallet will show the message in Indonesian. That is on purpose." Di mode ID kalimat ini tidak ada (kuncinya kosong di kamus ID).

Hasil: `npm test` 257 lulus, `test:tampilan` 24 lulus. Tes lama yang diubah: `atas-layar.test.ts` baris 41 (keputusanmu). Tes milik Tahap 1 `teks-grup-selesai.test.ts` juga disesuaikan dengan keputusan ini, dan tes tampilan EN ditambah pemeriksaan kalimat dompet.

## Tahap 2: landing

Commit `b14aa66`.

- Landing dua bahasa dengan tombol ID / EN di navigasi. Komponen tombolnya sama dengan bilah aplikasi (`src/bahasa/TombolBahasa.tsx`), dan pilihannya disimpan di perangkat yang sama, jadi landing dan aplikasi selalu satu bahasa.
- Kamus landing `src/bahasa/landing-id.ts` dan `landing-en.ts`, bertipe dan ikut diperiksa saat `npm run build`.
- **Teks testnet dan MockQUSDC tidak diubah**, dan dikumpulkan di satu kunci `jaringan` per bahasa: jawaban "Apakah harus paham crypto?" dan catatan di footer. Sesudah mainnet, cukup ganti dua teks itu di setiap kamus. Label bukti uji ("QIE testnet, 11-12 November 2026...") sengaja di luar `jaringan` karena uji itu memang dilakukan di testnet. Tesnya memastikan kata testnet tidak muncul di tempat lain.
- Kartu risiko, FAQ, dan `BUKTI_UJI` ikut diterjemahkan. Angka bukti memakai format bahasa: "Saldo dompet 1.015 jadi 1.043" dan "Wallet balance 1,015 to 1,043". Animasi angka yang menghitung naik juga memakai format bahasa.
- Aturan denda di FAQ EN memakai kalimat yang sama dengan aplikasi (kamus aplikasi), seperti versi ID.
- Ganti bahasa memasang ulang isi landing, karena judul yang sedang dipecah SplitText akan dikembalikan ke teks bahasa lama saat animasinya selesai. Posisi scroll tetap, dan fokus keyboard kembali ke tombol bahasa.
- Navigasi di HP 360 px (logo, ID / EN, Buka aplikasi) dirapatkan sedikit supaya tetap satu baris.
- Judul hero EN: "The arisan where **no one can** run off with the money". Frasa yang digaris bawahi sengaja tanpa huruf berekor (g, j, p, q, y), sama dengan aturan versi ID.
- "Memuat Kocok..." di cangkang sekarang ikut bahasa tersimpan (`src/bahasa/memuat.ts`).

Hasil: `npm test` 264 lulus, `test:tampilan` 25 lulus (tes baru `landing-en.tampilan.ts` memeriksa landing EN di 360 px). **Tidak ada tes landing lama yang diubah**: `isi.ts` tetap mengekspor versi Indonesia dengan nilai yang sama.

## Tahap 3: jam di aplikasi

Commit `deeb216`.

- Jam memakai zona perangkat. Labelnya WIB (Jakarta, Pontianak), WITA (Makassar), atau WIT (Jayapura). Di luar Indonesia labelnya selisih dari UTC pada tanggal itu: "UTC+1" di Amsterdam musim dingin, "UTC+2" di musim panas, "UTC+5:30", "UTC-5", atau "UTC". Zona +7 di luar Indonesia (misalnya Bangkok) ditulis "UTC+7", bukan WIB.
- Nama hari dan bulan ikut bahasa ("Sabtu 14.00 WIT", "Saturday 14:00 WIT"). Hitung mundur tidak berubah.
- `witPendek` dan `witPanjang` diganti nama menjadi `jamPendek` dan `jamPanjang`. Fungsi `wit()` lama yang tidak dipakai dibuang.

Hasil: `npm test` 270 lulus, **juga dengan `TZ=UTC`** (bukti tidak bergantung pada zona mesin), dan `test:tampilan` 25 lulus.

Tes yang diubah (izinmu untuk tes yang mengunci WIT): `ancaman-antrean`, `belum-ada-yang-buka`, `denda-antrean`, `urutan-menang`, dan `tampilan.test.ts`. Masing-masing hanya ditambah satu baris `aturZonaWaktu("Asia/Jayapura")`; `tampilan.test.ts` juga ikut nama fungsi baru. Semua harapan tetap "WIT" seperti sebelumnya. Tes baru `jam-zona.test.ts` menyetel zonanya sendiri: Jayapura, Jakarta, Pontianak, Makassar, Amsterdam, London, New York, Kolkata, Singapura, UTC, dan zona perangkat lewat `TZ`. Simulasi juga memaksa WIT supaya tabel prediksi tetap sama di mesin mana pun.

## Tahap 4: pesan bot dua zona

Commit perbaikan tes `1fc5a98`, lalu commit Tahap 4 (commit terakhir di cabang).

- Semua jam di pesan bot lewat satu fungsi, `jamDuaZona` di `agent/src/format.ts` (dulu `wit`): pengingat setor, pengingat buka amplop, batas berlaku `/tautkan`, dan pesan "Pulih" di chat admin.
- Bentuknya "14 Nov, 12.50 WIT (10.50 WIB)". Kalau tanggal WIB berbeda: "15 Nov, 01.30 WIT (14 Nov, 23.30 WIB)".

Hasil: typecheck agent bersih, `npm test` agent 186 lulus, `npm test` frontend 270 lulus, dan `uji:simulasi` lulus. Ada 182 jam dua zona di tabel prediksi, dan 1.072 angka "bisa ditarik" cocok dengan token yang masuk, termasuk 458 angka di layar bahasa Inggris.

Tes yang diubah (mengunci WIT satu zona): `alarm-wit.test.ts` (harapan sekarang "20.14 WIT (18.14 WIB)" dan nama fungsi baru) dan `bot-tautan.test.ts` (pola "... WIT (... WIB)."). `pengingat.test.ts` tidak diubah karena hanya mencari kata "WIT". Tes baru `jam-dua-zona.test.ts`.

## Tes agent yang kadang gagal

**Nama:** `agent/test/layanan-mati.test.ts`, subtes "layanan mati dua kocok dan lebih dari 500 blok: semua potongan dan ucapan selamat terkirim berurutan".

**Penyebab:** tes ini meminta anvil menambang 600 blok sekaligus (`anvil_mine 0x258`). Client viem di helper tes memakai bawaan viem: batas waktu tetap 10 detik per permintaan, lalu diulang otomatis sampai 3 kali. Di laptop yang sedang berat, satu permintaan itu lewat 10 detik. Ulangan berikutnya mengantre di belakang permintaan pertama, ikut habis waktu, dan masing-masing menambang 600 blok lagi.

Buktinya: durasi saat gagal 75 dan 58 detik, cocok dengan 4 percobaan × 10 detik ditambah langkah sebelumnya. Kegagalan yang sama muncul juga di `main`. Di anvil kosong, 600 blok hanya butuh 0,2 sampai 0,9 detik.

**Pola:** sama dengan tes tampilan kemarin, yaitu waktu tetap yang dipakai untuk sesuatu yang lamanya bergantung pada beban mesin.

**Perbaikan** (commit sendiri `1fc5a98`, hanya di `agent/test/helpers/anvil.ts`): client tes menunggu jawaban anvil dengan batas 120 detik (hanya untuk anvil yang benar-benar macet) dan tanpa pengulangan otomatis. Kode agent tidak berubah. Sesudahnya agent 182 lulus dan frontend 270 lulus (helper ini juga dipakai tes anvil frontend).

## Risiko yang diketahui

- Di Chrome, jam aplikasi mengikuti zona sistem. Tes tampilan tidak memeriksa jam, jadi zona sistem mesin tes tidak berpengaruh.
- Pesan bot memakai dua zona tetap (WIT dan WIB). Pengguna di WITA perlu menghitung sendiri; menambah zona ketiga membuat pesan panjang.
- Tabel `docs/prediksi-grup-2.md` berubah karena teks bot sekarang dua zona, dan pemenang kasus cara cadangan bisa berbeda tiap simulasi (blockhash anvil).

## Yang perlu kamu coba

1. Landing di HP: tekan EN, scroll ke Bukti. Angka harus "1,015 to 1,043". Buka aplikasi: harus langsung EN.
2. Ubah zona waktu laptop atau HP ke WITA (Makassar), lalu buka grup: jam harus berakhiran WITA.
3. Mode EN, layar grup saat waktu setor: di dekat tombol Contribute ada kalimat "Your wallet will show the message in Indonesian."
4. Kirim `/tautkan` ke bot testnet: batas berlaku harus "... WIT (... WIB)".

# Desain Kocok - brief token

Rangkuman arah tampilan Kocok. Diambil dari gaya situs referensi (palet krem dan ungu tua, bayangan keras, huruf judul tegak), tapi memakai nama, aturan, dan motif milik Kocok. Disimpan di `docs/desain/desain-kocok.md`.

## Arah

- **Landing page: hangat dan ramai.** Arisan itu acara kumpul-kumpul. Boleh pakai kartu pastel, stiker, dan tepi bergelombang.
- **Aplikasi: tenang dan jelas.** Ini urusan uang. Pakai palet dan bentuk yang sama, tapi tanpa hiasan, dan setiap warna punya arti.
- **Bukan salinan.** Jangan menyalin tata letak, kode, teks, atau nama situs referensi. Yang dipakai hanya prinsip dan token di bawah.

## Warna

### Dasar

| Token | Hex | Dipakai untuk |
|---|---|---|
| `--kocok-ungu` | `#3c0d25` | teks utama, garis, bayangan |
| `--kocok-ungu-tua` | `#2b0919` | latar gelap (footer landing) |
| `--kocok-krem` | `#fff8e8` | latar utama |
| `--kocok-krem-tua` | `#ffefd2` | latar bagian kedua, kartu di atas krem |
| `--kocok-garis` | `#e6d3bf` | garis pemisah tipis |
| `--kocok-oranye` | `#ff6a4d` | tombol aksi utama (teks ungu, bukan putih) |
| `--kocok-kuning` | `#ffdf6e` | tombol kedua, sorotan |
| `--kocok-kuning-muda` | `#fff0b3` | latar info ringan |

Teks kedua (keterangan) memakai ungu dengan transparansi 75%, bukan abu-abu: `color-mix(in srgb, var(--kocok-ungu) 75%, transparent)`.

### Pastel (hiasan, landing saja)

| Token | Hex |
|---|---|
| `--kocok-mint` | `#bdefc5` |
| `--kocok-lavender` | `#cec8ff` |
| `--kocok-pink` | `#f8b4cb` |
| `--kocok-peach` | `#ffcba4` |
| `--kocok-langit` | `#bee1ff` |

Pastel **tidak boleh** dipakai untuk menandai status di aplikasi. Kartu hijau tidak boleh terbaca sebagai "aman".

### Status (aplikasi)

| Token | Hex | Arti | Kontras di krem |
|---|---|---|---|
| `--kocok-aman` | `#007956` | sudah setor, sudah buka, selesai | 5,1 |
| `--kocok-perhatian` | `#953d00` | belum setor, belum buka, menunggu | 6,7 |
| `--kocok-bahaya` | `#bf000f` | jaminan terpotong, antre, utang, denda | 6,2 |

Teks status **hanya di latar krem atau krem tua**. Di pastel kontrasnya jatuh di bawah 4,5 (contoh: hijau di pink 3,2), jadi tidak lolos WCAG AA.

### Kontras yang sudah dihitung

| Pasangan | Rasio | Status |
|---|---|---|
| ungu di krem | 15,5 | lolos |
| ungu 75% di krem | 7,3 | lolos |
| ungu di semua pastel | 9,7 - 12,8 | lolos |
| ungu di oranye (tombol) | 5,8 | lolos |
| **krem/putih di oranye** | **2,7** | **gagal, dilarang** |
| status di krem | 5,1 - 6,7 | lolos |
| status di pastel | 3,0 - 5,5 | sebagian gagal, dilarang |

## Huruf

| Peran | Font | Aturan |
|---|---|---|
| Judul | **Anton** (400, satu-satunya ketebalan) | `line-height: 1.02`, hanya untuk judul |
| Teks | **DM Sans** | landing 16 px dasar, aplikasi 18 px dasar (angka uang dibaca di HP murah), `line-height: 1.5` |
| **Angka uang** | **DM Sans** | `font-variant-numeric: tabular-nums`. **Jangan pernah pakai Anton untuk angka.** |
| Tombol aplikasi | **DM Sans 700, 17 px** | Satu huruf untuk seluruh label, termasuk jumlah uang. Label yang memuat uang dibuat pendek ("Tarik 207 MockQUSDC", "Gabung, titip 100 MockQUSDC") supaya muat satu baris di 360 px, juga di laptop yang menyisakan 15 px untuk scrollbar. Landing tetap memakai gayanya sendiri. |

Ukuran judul utama landing: `clamp(2rem, 5.4vw, 4.4rem)`. Judul kartu: `clamp(1.6rem, 3.4vw, 2.6rem)`.

Kedua font berlisensi OFL. Sebaiknya di-host sendiri (`@fontsource/anton`, `@fontsource/dm-sans`) supaya tidak bergantung pada CDN Google. Paket baru wajib masuk audit dependensi.

## Bentuk

| Token | Nilai |
|---|---|
| `--kocok-garis-tebal` | `2px solid var(--kocok-ungu)` |
| `--kocok-bayangan` | `0 5px 0 0 var(--kocok-ungu)` (padat, tanpa blur) |
| `--kocok-bayangan-kecil` | `0 3px 0 0 var(--kocok-ungu)` |
| `--kocok-radius-kartu` | `2rem` |
| `--kocok-radius-tombol` | `9999px` (pil) |

Tombol yang ditekan turun 3-5 px dan bayangannya mengecil, sehingga terasa seperti tombol fisik.

**Arti bayangan:** bayangan keras hanya untuk yang bisa ditekan atau kartu utama. Pemberitahuan dan info tidak diberi bayangan, supaya tidak terlihat seperti tombol.

### Pemberitahuan (peringatan, info)

- **Dilarang: garis tebal berwarna di sisi kiri kotak** (`border-left` aksen). Ini pola khas desain buatan AI.
- Yang dipakai: kotak dengan garis 2 px ungu di **keempat sisi**, latar krem tua, tanpa bayangan.
- Tingkatnya ditunjukkan oleh **label kecil di tepi atas kotak** seperti tab sobekan kertas undian ("Perhatian", "Penting"), memakai warna status dan Anton kecil, ditambah ikon bulat berwarna sama.
- Teks di dalam kotak tetap ungu, bukan warna status.
- **Penting** (merah) hanya untuk keamanan (misalnya "Ini bukan situs resmi Kocok"), transaksi yang gagal, atau tindakan yang harus dilakukan sekarang supaya tidak rugi (misalnya saldo kurang saat waktu setor). Hal yang sudah lewat atau tidak bisa diubah lagi (setoran sudah diambil saat kocok, waktu setor sudah lewat, sedang antre) dan angka form yang salah memakai **Perhatian**, dan diletakkan di bawah kartu Selamat atau Pemenang.

### Status dan baris daftar

- Status anggota selalu satu kolom di bawah nama dan alamat, pendek atau panjang.
- Status netral (misalnya "Sudah dapat giliran") memakai lingkaran kosong bergaris tinta, bukan isi pucat.
- `:hover` hanya di dalam `@media (hover: hover)`, supaya warna tidak tertinggal sesudah disentuh di HP. Baris yang bisa ditekan juga punya `:active` dan bisa dibuka lewat keyboard.

## Motif arisan (pengganti stiker generik)

Gunakan benda dari arisan sungguhan, bukan bintang dan gumpalan acak:
- gulungan kertas undian
- gelas kocokan
- amplop (konsep "amplop" sudah ada di kontrak)
- tumpukan uang dan buku catatan arisan

Stiker teks berbahasa Indonesia yang pendek, misalnya "Kocok bareng", "Jaminan di kontrak", "Bukan di ketua".

## Animasi

Situs referensi ternyata **tidak memakai GSAP**. Dari class-nya terlihat CSS biasa (`animate-in fade-in slide-in-from-bottom`, `animate-wiggle`, `animate-float`, jeda bertahap `--reveal-delay`) ditambah sedikit JavaScript untuk stiker yang mengikuti kursor (`--mx`, `--my`).

Kocok memilih jalan lain di landing: **semua animasi landing memakai GSAP** (gratis, termasuk ScrollTrigger dan SplitText), supaya satu tempat (`frontend/src/landing/animasi.ts`) mengatur semua gerak, semuanya mati lewat satu `gsap.matchMedia`, dan SplitText bisa dikembalikan ke teks asli sesudah selesai. **Transisi CSS hanya untuk tombol dan FAQ**, karena itu reaksi langsung terhadap sentuhan, bukan animasi masuk. **Aplikasi tidak memakai GSAP sama sekali**, supaya ringan di HP murah. GSAP ada di bundel landing yang dimuat terpisah, dan tes membaca hasil build untuk memastikan GSAP tidak ikut ke bundel aplikasi.

### Landing

| Elemen | Efek | Alat |
|---|---|---|
| Judul hero | kata per kata naik dari balik garis, bergantian, sesudah font siap | GSAP + SplitText |
| Judul tiap bagian | baris per baris naik saat masuk layar | GSAP + SplitText + ScrollTrigger |
| Label pil | membesar dan berputar sedikit saat masuk layar | GSAP + ScrollTrigger |
| Stiker tiket | melayang pelan naik turun; di perangkat dengan mouse ikut bergeser sedikit mengikuti kursor | GSAP (`yPercent` berulang, `quickTo` untuk kursor) |
| Gelas kocokan | bergoyang saat disentuh atau di-hover | GSAP |
| **Momen khas: "dikocok"** | saat bagian momen kocok masuk layar atau tombol "Kocok lagi" ditekan: gelas bergoyang, satu gulungan melompat keluar, spanduk "Giliranmu!" terbuka | **GSAP timeline + ScrollTrigger** |
| Kartu (masalah, cara kerja, bukti, risiko, FAQ) | muncul bergantian saat di-scroll | GSAP + `ScrollTrigger.batch` |
| Angka bukti (-32, -3, +28) | menghitung naik sekali saat terlihat, berhenti di angka asli | GSAP |
| Tombol | turun saat ditekan, bayangan mengecil | transisi CSS |
| FAQ | buka-tutup halus, tanda + berputar | transisi CSS `grid-template-rows` |

### Aplikasi

Aplikasi **tidak memakai GSAP**. Rencana efek di bawah (setelah Lapisan 4) semuanya transisi CSS.

| Elemen | Efek |
|---|---|
| Tombol | turun saat ditekan |
| Pergantian status (belum setor ke sudah setor) | warna dan titik berganti halus, 150-200 ms |
| Kartu Selamat | gulungan kertas terbuka **sekali** saat pertama kali dilihat |
| Angka uang | **tidak dianimasikan sama sekali**, langsung tampil angka akhir |

### Aturan animasi

- Animasi GSAP hanya menggerakkan `transform` dan `opacity` (termasuk `autoAlpha`), tidak pernah ukuran atau posisi tata letak. Transisi CSS tombol dan FAQ boleh memakai bayangan, warna latar, dan `grid-template-rows`.
- Semua animasi GSAP dibuat di dalam `gsap.matchMedia("(prefers-reduced-motion: no-preference)")`. Saat `prefers-reduced-motion: reduce`, tidak ada animasi, transisi CSS ikut dimatikan, dan konten langsung tampil di posisi akhirnya.
- CSS landing tidak memakai `@keyframes` atau `animation`.
- Animasi tidak boleh menunda tombol. Navigasi dan tombol "Buka aplikasi" tidak pernah disembunyikan, jadi bisa ditekan sejak halaman tampil.
- SplitText dikembalikan ke teks asli (`revert`) begitu animasinya selesai.
- GSAP hanya ada di bundel landing (landing dimuat lewat `import()`), tidak ikut ke aplikasi.
- Paket GSAP masuk audit dependensi seperti paket lain.

## Pembagian landing dan aplikasi

| | Landing | Aplikasi |
|---|---|---|
| Palet krem dan ungu | ya | ya |
| Anton untuk judul | judul besar | judul layar dan kartu, tidak untuk tombol |
| Garis tebal + bayangan keras | ya | tombol dan kartu |
| Kartu pastel | ya | tidak, pakai warna status |
| Stiker, tepi bergelombang, teks berjalan | ya, motif arisan | tidak |
| FAQ akordeon | ya | halaman bantuan saja |

## Batas pekerjaan

- Landing dikerjakan dulu (setelah reset Jumat, 13-16 Nov).
- Aplikasi hanya menerima token (warna, huruf, bentuk) **setelah Lapisan 4 stabil**. Tata letak layar uang tidak dibongkar.
- `frontend/src/logika/` dan `frontend/src/chain/` tidak disentuh untuk pekerjaan tampilan.
- Semua tes dan `npm run uji:simulasi` harus tetap lulus.
- Teks memakai tanda hubung biasa "-", bukan em dash.

## Dua bahasa (ID dan EN)

- **Bahasa Indonesia bawaan.** Tidak ada deteksi dari bahasa browser, karena banyak HP di Indonesia berbahasa Inggris. Pilihan disimpan di `localStorage` (`kocok:bahasa`, dibungkus try/catch); kalau gagal, kembali ke ID.
- **Tombol ID / EN** di kanan bilah atas, selalu terlihat: dua tombol 44 x 44 px dalam satu pil bergaris ungu, yang aktif berlatar ungu (`aria-pressed`). Huruf DM Sans 700, bukan Anton. Pemisahnya celah 2 px, bukan garis kiri. Pil ini masuk 8 px ke padding kanan bilah dan jarak isi bilah 6 px, supaya "Grup 7, putaran 3 dari 3" tetap satu baris di 360 px.
- **Semua teks di kamus** `frontend/src/bahasa/id.ts` dan `en.ts`. Tipe `Kamus` diambil dari kamus Indonesia; `npm run build` gagal kalau satu kunci hilang di salah satu bahasa. Kalimat yang memuat angka, nama, atau jumlah adalah fungsi berparameter.
- **Angka ikut bahasa**, di tampilan dan di isian: ID "1.000" dan "100,5", EN "1,000" dan "100.5". Nilai uang tetap bigint satuan terkecil. Isian yang sudah diketik ditulis ulang dalam format bahasa baru saat bahasa diganti, nilainya tidak berubah.
- **Tidak diterjemahkan:** nama Kocok dan MockQUSDC/QUSDC, teks yang ikut ditandatangani (amplop, pesan tautan Telegram), dan perintah bot (`/tautkan`). Bot Telegram tetap berbahasa Indonesia; halaman "Pengingat lewat Telegram" versi EN menyebutnya.
- **Bahasa Inggris** sederhana, kalimat pendek, untuk orang yang belum pernah memakai kripto. Tanpa em dash, tanpa kata klise pemasaran.

- **Jam di aplikasi** mengikuti zona waktu perangkat: WIB, WITA, atau WIT di Indonesia, "UTC+X" di luar Indonesia (dihitung pada tanggalnya, jadi musim panas ikut). Hitung mundur tidak bergantung zona.
- **Jam di pesan bot** selalu dua zona, karena bot tidak tahu zona penerima: "18 Nov, 12.50 WIT (10.50 WIB)". Kalau tanggal WIB berbeda, tanggalnya ikut disebut: "15 Nov, 01.30 WIT (14 Nov, 23.30 WIB)".
- **Di mode EN**, di dekat tombol yang meminta tanda tangan amplop atau tautan Telegram, ada satu kalimat bahwa dompet menampilkan pesan berbahasa Indonesia dan itu disengaja.

### Daftar istilah

| Indonesia | English |
|---|---|
| arisan | arisan (rotating savings group), dijelaskan di penyebutan pertama |
| putaran | round |
| setor, setoran | contribute, contribution |
| jaminan | collateral |
| uang ditahan | held funds |
| amplop | envelope |
| buka amplop | open envelope |
| kocok (tindakan) | draw |
| tombol Kocok | Draw |
| upah kocok | draw fee |
| antrean | queue |
| denda antrean | queue penalty |
| cara cadangan | fallback method |
| ketua | organizer |
| anggota | member |
| tarik | withdraw |
| hadiah | payout |
| Penting (label kotak) | Important |
| Perhatian (label kotak) | Note |
| Beres (label kotak) | Done |
| dapat giliran | get the turn |
| undian | draw |
| uang terkumpul | collected money |
| utang, piutang | debt, owed to you |

## Cek sebelum selesai

- [ ] Layar 360 px: tidak ada teks yang patah per huruf atau keluar dari kartu.
- [ ] Semua pasangan teks dan latar lolos 4,5 (teks biasa) atau 3 (teks besar).
- [ ] Tidak ada teks putih atau krem di atas oranye.
- [ ] Angka uang memakai DM Sans dengan `tabular-nums`.
- [ ] Fokus keyboard terlihat jelas (cincin ungu).
- [ ] Target sentuh minimal 44 x 44 px.
- [ ] Animasi mati saat `prefers-reduced-motion: reduce`, dan teks berjalan punya tombol jeda.
- [ ] Tidak ada nama, teks, atau aset dari situs referensi.
- [ ] Tidak ada `border-left` aksen di kotak mana pun.
- [ ] Angka uang di aplikasi tidak bergerak atau menghitung.
- [ ] Layar 360 px juga diperiksa dalam bahasa Inggris (`layar-aplikasi-360-en.tampilan.ts`).

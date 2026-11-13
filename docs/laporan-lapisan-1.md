# Laporan Lapisan 1: Kontrak

Status: temuan review kedua A, B, dan D sudah diperbaiki sesuai keputusan Riko, dan temuan C dicatat sebagai risiko terbuka. Kontrak dinilai terhadap model ancaman tertulis di SPEC. Review ketiga atas perubahan itu tidak menemukan temuan tinggi. Dua temuannya (sedang dan rendah) diterima Riko sebagai risiko terbuka. **Lapisan 1 ditutup.** Kontrak **belum siap mainnet**: belum diaudit pihak luar dan belum diuji di testnet. Admin QUSDC adalah satu dompet biasa, jadi mainnet hanya dengan jumlah kecil. Target tutup Lapisan 1: 4 November. Lapisan 2 bekerja di luar kontrak, dan baru dimulai kalau Riko menulis "mulai lapisan 2".

## 1. Ringkasan bahasa awam

Kocok adalah arisan yang uangnya dipegang kontrak, bukan ketua.

- Setiap anggota menitipkan jaminan, seperti deposit kos. Selama grup belum penuh, jaminan bisa diambil lagi.
- Setiap putaran, anggota menyetor sambil menyerahkan amplop tertutup berisi angka rahasia.
- Setelah waktu setor habis, amplop dibuka. Semua angka digabung untuk memilih satu pemenang.
- Pemenang menarik sendiri hadiahnya. Sebagian bisa ditahan untuk menjamin setoran sisanya.
- Kalau anggota yang belum menang kehabisan uang, ia tidak langsung kehilangan semuanya. Ia pindah ke antrean terakhir, menang paling akhir, dan hanya rugi denda kecil.
- Setelah semua dapat giliran, utang antaranggota dilunasi dan setiap orang menarik sisa uangnya.

Tidak ada admin. Ketua dan agent AI tidak punya kuasa atas uang. Default yang direkomendasikan adalah coverage 100%.

Hasil terakhir:

| Yang diukur | Hasil |
|---|---|
| Semua tes, 3 seed, 1.000 runs, depth 50 | 167 dari 167 lulus per seed: 16 fuzz, 18 invariant, sisanya tes biasa (termasuk 30 tes `KocokAuditReview` dan 7 tes `KocokDeploy`) |
| Tes risiko terbuka (`test_openRisk_`) | 4 tes, lulus, mengunci perilaku yang kita terima |
| Coverage `src/Kocok.sol` | baris 93,53%, cabang 85,71% (66 dari 77) |
| Ukuran kontrak | 24.109 byte dari batas 24.576 byte, sisa 467 byte |
| Gas `draw` terbesar, 20 anggota | sekitar 640 ribu, termasuk pelunasan utang (diukur dengan `--isolate`) |
| Demo anvil | selesai, saldo kontrak akhir 0 |
| Deploy testnet resmi | Kocok `0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A`, blok 9542807, fase 3600 dan 1800 detik. Verifikasi explorer ditunda sampai repo publik |

Semua angka di atas untuk commit 0d09950. `forge test` hijau, tidak ada tes yang sengaja gagal.

Revert di invariant lama terjadi karena handler lama mencoba membuka amplop untuk anggota antrean yang menyetor, dan itu memang ditolak. Handler baru di `test/KocokQueueInvariant.t.sol` sudah tahu aturan ini. Di versi coverage 69%, `invariant_winnersAlwaysCovered` dan `invariant_noUncoveredDebt` sengaja kosong, karena kedua janji itu memang tidak berlaku saat ada kredit. Lulusnya dua baris itu tidak membuktikan apa-apa.

## 2. Diagram alur

```mermaid
stateDiagram-v2
    [*] --> Open: createGroup
    Open --> Open: join atau leave
    Open --> Active: anggota terakhir join
    state Active {
        [*] --> Setor
        Setor --> BukaAmplop: tenggat setor lewat
        BukaAmplop --> SiapUndi: tenggat buka lewat
        SiapUndi --> Setor: draw, masih ada yang belum menang
    }
    Active --> Completed: draw, semua sudah menang atau dikeluarkan, utang dilunasi
    Completed --> [*]: withdraw
```

Isi satu kali `draw`:

```mermaid
flowchart TD
    A[draw dipanggil siapa pun] --> B[Tutup setoran yang belum dibayar: tahanan, lalu jaminan]
    B --> C{Masih kurang dan belum menang}
    C -->|Tidak| F[Pilih pemenang]
    C -->|Antrean belum penuh| D[Masuk antrean, kekurangan dicatat]
    C -->|Antrean penuh| E[Dikeluarkan, sisa jaminan masuk pot]
    D --> F
    E --> F
    F --> G{Siapa yang dipilih}
    G -->|Ada yang membuka amplop| H[Pemenang dari angka gabungan]
    G -->|Tidak ada| I[Cadangan blockhash, tanpa anggota antrean]
    G -->|Hanya anggota antrean tersisa| J[Yang paling dulu antre]
    G -->|Tidak ada siapa pun| K[Tutup grup]
    H --> L[Catat piutang pemenang dan denda amplop]
    I --> L
    J --> L
    L --> M[Hitung tahanan dan hadiah yang bisa diklaim]
    M --> N{Semua sudah menang}
    N -->|Belum| O[Putaran berikutnya]
    N -->|Sudah| K
    K --> P[Lunasi utang, tagih denda antrean]
```

## 3. Lima keputusan penting

1. **Antrean terakhir (keputusan Riko, Opsi A).** Anggota yang macet hanya rugi denda, dan panjang siklus tetap. Harganya: pemenang di putaran yang potnya menyusut menunggu sisa uangnya sampai grup selesai.
2. **Utang dilunasi sekaligus saat grup selesai (keputusan saya).** Saya tidak mencatat siapa berutang kepada siapa. Setiap anggota punya satu angka utang dan satu angka piutang, lalu keduanya saling menghapus di akhir. Ini menghilangkan masalah utang berputar antar anggota antrean dan kodenya jauh lebih kecil. Hadiah anggota antrean atau anggota berutang terkunci sampai grup selesai.
3. **Denda antrean hanya untuk yang masuk antrean (keputusan saya).** Anggota yang sekali telat, tertutup jaminan, dan tidak pernah masuk antrean tidak didenda. Tapi begitu ia masuk antrean, putaran yang dulu tertutup jaminan ikut dihitung dalam dendanya, begitu juga putaran gilirannya sendiri kalau tidak ia setor (diperjelas sesudah uji testnet grup 3, 13 November 2026). Kalau didenda, tes lama yang memeriksa anggota jujur tetap impas akan gagal, dan pemenang yang tahanannya habis ikut kena.
4. **Denda amplop tidak diberikan ke pemenang putaran itu (keputusan saya).** Kalau masuk pot, penyerang mendapat kembali denda alamat keduanya saat alamat pertamanya menang, dan hitungan tabel coverage jadi salah. Kekurangan denda menjadi utang, karena tanpa itu penyerang cukup menghabiskan jaminan dulu supaya dendanya gratis.
5. **Pola tarik untuk hadiah (keputusan Riko).** `draw` hanya mencatat hadiah. Fee keeper tetap dikirim langsung, karena kalau pemanggil diblokir, orang lain masih bisa memanggil `draw`.

**Kenapa `owedRounds` bernilai 0 untuk anggota antrean.** Sekarang fungsi ini menjawab "berapa putaran lagi yang setorannya harus dijamin tahanan dan jaminan orang ini". Anggota antrean sudah kehabisan jaminan, jadi tidak ada lagi yang menjamin setorannya di muka. Kewajibannya tidak hilang: setiap setoran yang ia lewatkan dicatat di `debt` miliknya dan di `credit` pemenang yang menanggung, lalu dilunasi dari hadiahnya di `_settleDebts`. Janji "tertutup" tetap utuh untuk anggota lain, sedangkan anggota antrean memakai jaminan yang berbeda: hadiahnya sendiri, yang terkunci sampai utangnya lunas. Lapisan 2 harus membaca `deferredRound` dan `debt`, dan tidak boleh menampilkan `owedRounds = 0` sebagai "tidak punya kewajiban".

## 4. Risiko yang diketahui

### Model ancaman

Mulai review kedua, kontrak dinilai terhadap model ancaman di SPEC.

- **Dilindungi:** satu anggota curang, ketua curang lewat parameter, pemanggil `draw`, dan orang luar. Satu orang dengan dua alamat saya masukkan ke "satu anggota curang", karena menurut model tabel cara itu tidak untung uang.
- **Risiko terbuka:** satu orang dengan tiga alamat atau lebih, admin QUSDC, dan dua catatan review ketiga (R3-1 dan R3-2).
- **Aturan berhenti:** hanya temuan tingkat tinggi di dalam daftar "dilindungi" yang boleh menahan penutupan Lapisan 1. Yang lain cukup dicatat.

### Temuan review kedua: status

Semua angka memakai setoran 100 dan jaminan 100.

| No | Temuan | Keputusan Riko | Status sekarang |
|---|---|---|---|
| A | Fase minimal 1 jam + 30 menit membuat seluruh grup bisa selesai saat korban tidur (5 orang, 4,5 jam, penyerang +200, juga di coverage 100%) | fase minimal jadi parameter constructor. Testnet 1 jam dan 30 menit, mainnet minimal 24 jam dan 12 jam, dijaga skrip deploy | Tertutup untuk mainnet. Dengan batas mainnet, korban yang tidur 12 jam masih sempat bertindak. Di coverage 100% penyerang 0, dan di 64% penyerang +144, sebesar kreditnya. Di testnet serangannya tetap ada, dan itu disengaja |
| B | Alamat lain penyerang bisa memanen denda korban yang lupa massal (dua alamat +344, varian pemenang lama +408) | denda batal kalau yang membuka lebih sedikit dari yang menahan | Tertutup. Ketiga varian sekarang menerima 0 denda. Penyerang hanya membawa kredit: +73,77 dan +252 untuk dua kemenangan, sama dengan kerugian korban |
| C | Tabel tidak cukup untuk tiga alamat (impas 75,76% di 5 orang, tabel 64%) | tabel tidak diubah, risiko terbuka | Dikunci di `test_openRisk_table_threeAddresses_*` dan `test_openRisk_threeAddresses_fineReturnsAsRealCash` |
| D | Bit rendah seed bisa disiapkan lewat percobaan hash (66% jadi 70%) | hash seed sekali lagi sebelum modulo | Tertutup. Peluang dengan penyiapan kembali ke 66,9%. Di grup 3 orang penyerang terbaik menang 33 dari 40, sesuai model tanpa penyiapan (11/12) |
| E | Cek saldo hanya di uang masuk | tidak dibahas, saya catat sebagai risiko terbuka token | Dikunci di `test_openRisk_outboundDebitToken_passesPullThenInsolvent`. QUSDC tidak begini |
| 4 lama | Grup bisa berjalan sekitar 10 tahun | catat saja, frontend memberi peringatan durasi total | Dicatat di SPEC |

Coverage impas untuk tiga alamat menurut model, dengan asumsi penyerang membuka paling akhir dan semua anggota jujur membuka:

| Anggota | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 12 | 16 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tabel sekarang (%) | 58 | 64 | 69 | 73 | 76 | 79 | 81 | 84 | 88 | 91 |
| Impas tiga alamat (%) | 78,58 | 75,76 | 76,57 | 78,19 | 79,89 | 81,47 | 82,89 | 85,23 | 88,49 | 90,61 |

Tabel `minCoverageBps` dihitung ulang dengan aturan denda batal yang baru (`python3 script/simulasi_denda.py --tabel`), dan hasilnya sama untuk semua ukuran 3 sampai 20. Dua alamat masih impas di semua ukuran (`test_review_table_twoAddresses_stillHolds`, juga dengan aturan baru).

**Perubahan di file tes lama.** Ini perlu kamu ketahui karena aturan nomor 2:

- Constructor sekarang butuh 3 argumen, jadi baris `new Kocok(...)` di `KocokBase`, `KocokInvariant`, `KocokQueueInvariant`, `KocokSecurity`, dan `KocokAudit` ditambah `1 hours, 30 minutes`. Tidak ada asersi yang berubah.
- `test_sybilPair_steersWinnerToItselfByWithholding` dan `KocokSybilSimulation` meniru rumus pemilihan pemenang. Rumus tirunya saya ganti supaya sama dengan rumus kontrak sekarang (XOR, lalu hash sebelum modulo). Angka harapan dan asersinya tidak berubah. Riko sudah memberi izin untuk perubahan ini, dan setelah izin itu kedua file dijalankan ulang: `KocokSecurity` 5 dari 5 lulus, `KocokSybilSimulation` 5 dari 5 lulus.
- Di `KocokAuditReview` (file review yang dibuat agent), 11 tes ditangani sesuai keputusanmu. Tujuh tes celah tertutup sekarang lulus, dan empat tes risiko terbuka diganti nama menjadi `test_openRisk_`. Tes pertahanan `test_review_cancelOnlyPossibleInRoundOne` sekarang salah karena aturan baru, jadi saya ganti menjadi `test_review_fineCancelledWhenOpenersAreMinority_anyRound`. Tes pembantu yang meniru rumus juga ikut diganti. Tidak ada tes yang dihapus.

Tes baru di `test/KocokDeploy.t.sol` memeriksa constructor, fase minimal di `createGroup`, default testnet dan mainnet, dan penolakan mainnet di skrip deploy.

### Review ketiga: perubahan 0d09950

Security-reviewer hanya memeriksa diff 0d09950. Tesnya ada di `test/security/KocokChangeReview.t.sol`, 5 tes, semuanya lulus. Saya sudah membaca tes on-chain-nya dan menjalankannya ulang.

| No | Temuan | Tingkat | Model | Status |
|---|---|---|---|---|
| R3-1 | Penyerang dua alamat bisa menahan amplop tanpa denda kalau anggota jujur yang lupa lebih banyak dari anggota jujur yang membuka | sedang | dilindungi (dua alamat) | Diterima Riko sebagai risiko terbuka. Penangkal di Lapisan 2 dan 3 |
| R3-2 | Batas 24 jam dan 12 jam di mainnet hanya dijaga skrip deploy, bukan oleh kode kontrak | rendah | tepi "ketua curang lewat parameter" | Risiko terbuka. Frontend hanya mengenali alamat resmi |

**R3-1 lebih rinci.** Celah ini muncul dari aturan B. Contoh di grup 5 orang, putaran 1:

1. Penyerang punya alamat A dan B. Satu anggota jujur membuka amplop, dua lupa.
2. Penyerang menunggu sampai akhir fase buka, lalu menghitung siapa pemenangnya untuk tiga pilihan: buka keduanya, hanya A, atau hanya B.
3. Kalau ia hanya membuka satu alamat, yang membuka 2 dan yang menahan 3, jadi denda batal.
4. Akibatnya ketiga pilihan itu gratis.

Peluang menangnya naik dari 2/3 ke sekitar 11/12, menurut perhitungan dengan rumus kontrak. Sebelum 0d09950, menahan amplop selalu kena denda 1 setoran.

Saya menilainya sedang, bukan tinggi, karena tiga alasan:

- Penyerang tidak bisa membuat anggota jujur lupa. Ia hanya bisa memanfaatkan kalau itu terjadi.
- Yang ia dapat hanya giliran lebih awal, bukan uang orang lain. Di coverage 100% (default) giliran awal tidak menghasilkan untung.
- Di bawah 100% untungnya dibatasi kredit. Perkiraan reviewer sekitar 36 QUSDC per kejadian di coverage 64%, dan angka ini belum dibuktikan tes.

Tapi kondisi pemicunya cocok dengan pengguna sasaran yang mungkin hanya memeriksa HP sekali sehari, jadi jangan dianggap mustahil. Model `simulasi_denda.py` menganggap semua anggota jujur membuka amplop, jadi tabel coverage belum memperhitungkan kasus ini.

**Keputusan Riko: R3-1 diterima sebagai risiko terbuka.** Kontrak tidak diubah. Penangkalnya ada di luar kontrak, dengan cara membuat anggota jujur jarang lupa membuka amplop:

- **Lapisan 2:** agent mengingatkan anggota untuk membuka amplop selama fase buka.
- **Lapisan 3:** frontend otomatis membuka amplop saat anggota membuka aplikasi. Rahasianya disimpan di perangkat anggota.
- **Lapisan 5:** kasus anggota jujur yang lupa ditambahkan ke `script/simulasi_denda.py`. Ini tidak dikerjakan sekarang.

Dua arah perbaikan di kontrak yang sempat dipertimbangkan, dan tidak dipilih:

- Tambahkan anggota jujur yang lupa ke model, lalu terima risikonya secara tertulis.
- Ubah syarat batal supaya penahan tetap didenda, tapi dendanya tidak dibagikan ke alamat lain. Ini perubahan kontrak, dan sisa ruang hanya 467 byte.

**R3-2 lebih rinci.** Siapa pun bisa men-deploy bytecode yang sama di mainnet dengan fase 1 detik, dan kodenya tetap terverifikasi di explorer. Janji batas 24 jam dan 12 jam berlaku untuk alamat resmi kita, bukan untuk setiap salinan. Penanganan tanpa mengubah kontrak: frontend hanya mengenali alamat resmi dan menampilkan `MIN_PERIOD` dan `MIN_REVEAL_WINDOW` dari kontrak.

Yang diperiksa dan aman:

- Hitungan `opened` dan `withheld` tidak memasukkan pemenang lama, anggota antrean, atau anggota yang dikeluarkan.
- Aturan batal hanya bisa mengurangi denda, tidak menambah.
- Saldo tetap sama dengan kewajiban saat denda batal.
- Rumus seed baru tidak memakai data pemanggil `draw`.
- Constructor menolak 0 dan nilai di atas 90 hari.

Nama tes yang mengunci perilaku ini: `test_openRisk_twoAddr_freeWithholdWhenHonestForget`, `test_openRisk_twoAddr_winProbabilityWithFreeOptions`, dan `test_openRisk_mainnetFloorOnlyInScript`. Nama aslinya dari reviewer berawalan `test_change_finding`. Saya mengganti namanya supaya cocok dengan aturanmu untuk risiko terbuka. File ini baru, jadi ini bukan perubahan tes lama.

Menurut aturan berhenti, tidak ada temuan tinggi di dalam model ancaman. Jadi review ini tidak menahan penutupan Lapisan 1.

### Temuan audit pertama: status

Sembilan tes pembuktian di `test/security/KocokAudit.t.sol` sekarang lulus. **Lulus tidak selalu berarti celahnya tertutup**, jadi perhatikan kolom terakhir.

| No | Temuan | Keputusan | Status sebenarnya |
|---|---|---|---|
| 1 | Fase terlalu pendek | fase minimal per jaringan, lihat temuan A | Tertutup untuk mainnet |
| 2 | Pembuka tunggal mengambil semua denda | denda batal kalau tidak ada penerima, lalu kalau pembuka lebih sedikit | Tertutup. Penyerang tetap bisa membawa kredit, dan tes membatasinya di +144 |
| 3 | Urutan buka mengubah seed | seed XOR, lalu di-hash sebelum modulo | Tertutup |
| 4 | Fase tanpa batas atas | maksimal 90 hari per fase | Tertutup untuk kasus 100 tahun. Grup 20 orang tetap bisa berjalan sekitar 10 tahun |
| 5 | Token memotong biaya | cek saldo di `join` dan `contribute` | Tertutup untuk uang masuk |
| 6 | Orang asing mengisi kursi terakhir | catat di SPEC | **Tidak ditutup.** Tes lulus karena mengunci perilaku yang diterima |
| 7 | Token dikirim langsung | catat di SPEC, janji jadi saldo ≥ kewajiban | **Tidak ditutup.** Tes lulus karena mengunci perilaku yang diterima |

Simulasi Solidity dengan rumus terbaru (XOR lalu hash), peluang menang dari adil ke diserang di grup 5 orang: 2 alamat 38,8% ke 65,9%, 3 alamat 60,6% ke 98,5%. Angka 10 dan 20 orang lulus di toleransi yang sama dengan sebelumnya (sekitar 37% dan 19%). Satu alamat tidak mendapat keuntungan.

### Hasil pemeriksaan QUSDC mainnet (baca saja)

Alamat `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`. Sumber terverifikasi, bukan proxy, 6 desimal, tanpa biaya transfer, tanpa jeda, tanpa daftar hitam. Simulasi fork: transfer 1000 diterima 1000, `transferFrom` 500 diterima 500.

**Risiko terbuka di model ancaman:** pemegang `VAULT_ROLE` bisa mencetak token dan membakar token dari alamat mana pun tanpa izin, termasuk dari kontrak Kocok. Saat ini peran itu hanya dipegang QUSDVault, yang kodenya tidak bisa membakar token orang lain. Tetapi admin QUSDC adalah satu dompet biasa (`0xe1acec6312eb701d4a14de700ccec8dee17a8d28`) yang bisa memberikan peran itu ke siapa pun. Cadangan WUSDC di balik QUSDC belum diperiksa. Total QUSDC beredar saat diperiksa sekitar 12.908, jadi peredarannya masih kecil. Periksa ulang peran ini sebelum deploy mainnet, dan pakai jumlah kecil saja.

Cek saldo di `_pull` tidak dibutuhkan untuk QUSDC saat ini. Tetap dipasang sesuai keputusan, dan muat di batas ukuran.

### Bug tahanan terpotong: sudah diperbaiki

Klaim saya sebelumnya bahwa piutang selalu tertutup di coverage 100% salah. Saat banyak orang berhenti, pot bisa lebih kecil dari tahanan yang seharusnya, jadi tahanan terpotong. Pemenang itu lalu berhenti menyetor, dan setoran yang tidak tertutup tidak tercatat sebagai utang, padahal piutangnya tetap dibayar penuh. Contohnya, di grup 18 orang, anggota yang selalu tertib rugi 9,73 QUSDC walaupun fee 0, dan 300 QUSDC piutang tidak tertagih.

Perbaikannya satu baris di `_settleDues`: kekurangan setoran setiap pemenang sekarang dicatat sebagai utang, tidak hanya anggota antrean. Tiga tes reproduksi kini lulus.

**Janji "anggota tertib di coverage 100% tidak rugi lebih dari fee" sekarang lulus tanpa syarat jumlah macet.** Penjelasannya: setiap kekurangan setoran menjadi piutang pemenang putaran itu, jadi yang ia terima sama dengan setoran semua anggota aktif dikurangi fee, dan itu tidak kurang dari total setorannya sendiri. Orang yang berutang selalu punya cukup dana setelah utang dan piutangnya saling hapus. Ini penalaran dan hasil uji, bukan bukti formal. Batasnya:

- Skenario sudah termasuk jaminan acak, dari minimal sampai 5 kali setoran.
- Janji ini mengandaikan anggota sempat menyetor dan membuka amplop. Dengan batas testnet, grup bisa dibuat terlalu cepat. Batas mainnet 24 jam dan 12 jam mengurangi masalah ini, tapi fase buka 12 jam tetap bisa terlewat oleh anggota yang membuka aplikasi sekali sehari.
- Janji itu soal jumlah uang di akhir. Anggota yang menanggung pot kecil tetap menunggu sisa uangnya sampai grup selesai.
- Tidak berlaku kalau token bermasalah, misalnya penerbit menghentikan transfer.

Hasil per seed untuk kontrak terbaru (0d09950), fuzz 1.000 runs dan invariant 1.000 runs dengan depth 50:

| Seed | Fuzz | Invariant | Semua tes |
|---|---|---|---|
| 1 | 16 dari 16 lulus | 18 dari 18 lulus | 167 dari 167 |
| 20261101 | 16 dari 16 lulus | 18 dari 18 lulus | 167 dari 167 |
| 3735928559 | 16 dari 16 lulus | 18 dari 18 lulus | 167 dari 167 |

Komentar `forge-config` di dalam tes sudah dihapus karena mengalahkan profil, jadi jumlah runs sekarang hanya diatur di `foundry.toml`. Perintah `FOUNDRY_PROFILE=stress` ada di README. Sembilan dari 18 invariant adalah versi coverage 69%. Dua di antaranya sengaja kosong (`invariant_winnersAlwaysCovered` dan `invariant_noUncoveredDebt`), jadi lulusnya tidak membuktikan apa-apa.

Uji mutasi perbaikan utang: kalau baris `_settleDues` dikembalikan, `testFuzz_honestLosesAtMostFee_lateRunners`, `test_repro_honestLosesMoreThanFee_18members`, dan `test_repro_uncoveredDebt_6members` gagal. `test_repro_uncoveredDebt_14members` tidak lagi menangkapnya setelah rumus seed berubah, jadi jangan mengandalkan tes itu sendirian.

### Pemenang kabur tanpa menarik hadiah

`test_queuePartial_unclaimedCreditCoversOwnDebt` menguji cabang ini: hadiah yang belum ditarik menutup utang pemiliknya sendiri, jadi utang tak tertagih 0. Kasus hadiah yang sudah ditarik ada di `test_queuePartial_claimedCreditLeavesDebtUncovered`.

### Cabang yang belum tercakup tes

Cabang `src/Kocok.sol` tercakup 66 dari 77. Sebelas sisanya (nomor baris di commit 0d09950):

| Baris | Kode | Menyangkut uang | Status |
|---|---|---|---|
| 369 | `draw`: tidak ada pemenang | **Ya** | tidak bisa dicapai |
| 761 | `_collectQueueFines`: tidak ada penerima denda | **Ya** | tidak bisa dicapai |
| 830, 833, 835, 841, 843 | `_finish`: membagi pot tanpa pemenang | **Ya** | tidak bisa dicapai |
| 240 | `join`: grup penuh | Tidak | tidak bisa dicapai, grup penuh sudah aktif |
| 453 | `minCoverageBps`: ukuran di luar batas | Tidak | `createGroup` menolak lebih dulu |
| 497, 499 | `owedRounds` | Tidak | dipanggil invariant, tapi tidak dihitung coverage |

Penjaga `reveal` tercakup di `test/KocokRevealGuards.t.sol`, dan penjaga `contribute`, `draw`, dan `withdraw` di `test/KocokGuards.t.sol`.

**Kenapa baris 369, 761, dan `_finish` tidak bisa dicapai.** Kodenya tidak dihapus. Tes `test/security/KocokUnreachable.t.sol` mencoba mencapainya dengan pola acak (1.000 runs per seed) dan dengan kasus semua anggota berhenti di semua ukuran grup, dan tidak pernah berhasil. Alasannya:

1. Orang dikeluarkan hanya kalau antrean penuh, jadi saat itu sudah ada anggota antrean (`size / 2` minimal 1).
2. Anggota antrean baru menang kalau tidak ada lagi anggota biasa yang belum menang. Setelah itu tidak ada lagi orang yang bisa dikeluarkan, karena anggota antrean tidak pernah dikeluarkan.
3. Jadi setiap kali ada yang dikeluarkan, masih ada anggota antrean yang belum menang, dan `draw` selalu punya pemenang. Baris 369 tidak tercapai.
4. Pot selalu dinolkan sebelum `_finish` dipanggil dari `_payWinner`, jadi pembagian pot di `_finish` hanya bisa jalan lewat baris 369.
5. Pemenang putaran 1 tidak pernah antre atau dikeluarkan, karena jaminan minimal menutup setoran pertama. Jadi penerima denda selalu ada, dan baris 761 tidak tercapai.

Ini penalaran ditambah uji, bukan bukti formal.

### Risiko lain

- **Batas kerugian anggota jujur di coverage di bawah 100% hanya hasil uji, dan lebih sempit dari kalimat lama.** Sudah dicek ulang setelah perbaikan, dengan pemenang yang menarik hadiah secepat mungkin, 1.000 runs di 3 seed. Kalimat lama "tidak pernah melebihi kredit yang diberikan" terlalu kuat dan sudah diperbaiki di SPEC. Di luar fee, anggota yang selalu menyetor dan membuka amplop tidak rugi lebih dari **total** kredit semua yang berhenti menyetor. Satu pemenang terakhir bisa menanggung lebih dari kredit satu orang. Anggota jujur yang lupa membuka amplop bisa rugi lebih besar, sebesar dendanya. Ini diperiksa fuzz di `test/security/KocokCreditLoss.t.sol`, bukan bukti matematis.
- **Piutang bisa tidak tertagih penuh di coverage di bawah 100%.** Dengan coverage 70%, pemenang yang menarik kreditnya lalu kabur meninggalkan 120 tidak tertagih di grup 5 orang, persis sebesar kreditnya (`test_queuePartial_claimedCreditLeavesDebtUncovered`). Sumbernya kredit, jadi menurunkan batas antrean tidak memperbaikinya. Kerugian itu dibagi sebanding piutang, misalnya 100 dan 20 di dua anggota pada contoh ini.
- **Denda antrean bisa tidak tertagih penuh.** Denda tidak melebihi sisa dana. Dengan jaminan minimal, anggota yang berhenti sejak awal di grup besar punya denda lebih besar dari uangnya, misalnya 12 putaran x 10 = 120 dari dana 100.
- **Denda 10% adalah asumsi.** Belum divalidasi ke pengguna.
- **Anggota jujur yang lupa membuka amplop kena denda 1 setoran** di grup coverage di bawah 100%. **Agent Lapisan 2 wajib mengingatkan anggota membuka amplop.** Di coverage 100% tidak ada denda.
- **Model tabel coverage punya batas.** Model memakai denda penuh, dan pot yang mengecil tidak dihitung. Untuk tiga alamat tabelnya tidak cukup, lihat temuan C. Angka di tabel menggantikan perkiraan kasar saya sebelumnya (65%, 85%, 93%): sekarang 64%, 81%, 91%.
- **Cara dua alamat tetap ada.** Dengan denda, cara ini tidak menguntungkan secara uang menurut model. Mengarahkan giliran karena alasan bukan uang tetap bisa, dan solusi jangka panjangnya QIE ID.
- **Denda batal kalau yang membuka lebih sedikit dari yang menahan.** Kalau banyak anggota lupa sekaligus, tidak ada yang didenda, termasuk alamat penyerang yang ikut menahan. Menurut model, kelonggaran ini tidak memberi untung tambahan, dan tabel tidak berubah.
- **Jalur keluar token tidak diperiksa.** Cukup untuk QUSDC, tapi kontrak ini tidak aman dipakai dengan sembarang token.
- **Kontrak belum diaudit pihak luar**, dan baru diuji dengan token tiruan. Review security-reviewer bukan pengganti audit.
- **Ukuran kontrak tinggal 467 byte dari batas.** Perbaikan berikutnya mungkin tidak muat.
- **Siapa pun bisa `join` grup mana pun**, termasuk mengisi kursi terakhir sebelum `leave` orang lain masuk. Ini diterima dan dicatat di SPEC.
- **Cadangan `blockhash` lemah**, dan grup menunggu sampai ada yang memanggil `draw`.
- **Regulasi OJK dan Bank Indonesia belum dicek, dan sengaja tidak dikerjakan sekarang.** Denda dan piutang antaranggota, juga kredit di coverage di bawah 100%, bisa dibaca sebagai pinjaman dengan biaya. Dana yang dipegang kontrak dan pemakaian token juga bisa menyentuh aturan lain. Belum ada kesimpulan hukum.
- **RPC QIE testnet menolak koneksi** saat dicek pada 31 Oktober 2026. Validasi lapangan juga belum dilakukan.

### Ditunda ke lapisan berikutnya

| Lapisan | Pekerjaan | Asal |
|---|---|---|
| 2 | Agent mengingatkan anggota membuka amplop selama fase buka | R3-1 |
| 3 | Frontend otomatis membuka amplop saat aplikasi dibuka, rahasia disimpan di perangkat anggota | R3-1 |
| 3 | Frontend hanya mengenali alamat Kocok resmi, dan menampilkan `MIN_PERIOD` dan `MIN_REVEAL_WINDOW` | R3-2 |
| 3 | Default fase beberapa hari, peringatan kalau fase buka kurang dari 24 jam, dan durasi total grup | temuan A, temuan 4 lama |
| 5 | Tambahkan anggota jujur yang lupa membuka amplop ke `script/simulasi_denda.py`, lalu periksa ulang tabel coverage | R3-1 |

### Deploy testnet resmi

Fase minimal 1 jam (3600 detik) dan 30 menit (1800 detik). Skrip memakai nilai ini sebagai default testnet. Di perintah ini nilainya ditulis langsung supaya jelas tercatat. Token yang dipakai `MockQUSDC`, karena QUSDC tidak ada di testnet. Kamu yang menjalankan semua perintah ini, karena perlu password keystore.

```bash
# 1. Pastikan RPC mengarah ke testnet (harus 1983)
cast chain-id --rpc-url qie_testnet

# 2. Simulasi tanpa broadcast
MIN_PERIOD=3600 MIN_REVEAL_WINDOW=1800 \
  forge script script/Deploy.s.sol --rpc-url qie_testnet --account qie-dev

# 3. Deploy sungguhan
MIN_PERIOD=3600 MIN_REVEAL_WINDOW=1800 \
  forge script script/Deploy.s.sol --rpc-url qie_testnet --account qie-dev --broadcast

# 4. Periksa hasilnya (ganti <KOCOK> dengan alamat dari log "Kocok:")
cast call <KOCOK> "MIN_PERIOD()(uint256)" --rpc-url qie_testnet          # 3600
cast call <KOCOK> "MIN_REVEAL_WINDOW()(uint256)" --rpc-url qie_testnet   # 1800
cast call <KOCOK> "token()(address)" --rpc-url qie_testnet               # sama dengan log "MockQUSDC:"
```

Catatan:

- Kalau muncul error soal EIP-1559 atau fee, ulangi langkah 3 dengan tambahan `--legacy`.
- Pastikan `QUSDC_ADDRESS` tidak terisi, baik di shell (`echo $QUSDC_ADDRESS` harus kosong) maupun di `.env`, karena Foundry membaca `.env` otomatis. Kalau terisi, skrip memakai token itu dan tidak membuat `MockQUSDC`. Isi `.env` tidak saya baca, jadi ini kamu yang memeriksa.
- Setelah deploy, catat alamat Kocok dan MockQUSDC di README. Itu alamat resmi testnet yang nanti dipakai Lapisan 2 dan 3.

**Hasil deploy (3 November).** Riko men-deploy di blok 9542807, lalu memeriksa dengan `cast call`: `MIN_PERIOD` 3600, `MIN_REVEAL_WINDOW` 1800, dan `token` sama dengan MockQUSDC. Alamat resmi testnet:

| Kontrak | Alamat |
|---|---|
| Kocok | `0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A` |
| MockQUSDC | `0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4` |
| Deployer | `0x3E484f4F1A82a17f1fa3EaBcE5559E1955a8926F` |

Saya juga membandingkan bytecode pembuatan di explorer dengan hasil `forge build` lokal. Sumber `src/Kocok.sol` dari commit 0d09950, forge 1.7.1, solc 0.8.24. Keduanya sama persis, termasuk hash metadata, untuk Kocok dan MockQUSDC. 96 byte terakhir bytecode Kocok sama dengan constructor args di bawah.

### Verifikasi di explorer (ditunda)

**Jangan dijalankan sekarang.** Verifikasi memublikasikan kode sumber di explorer, jadi langkah ini menunggu repo dibuka ke publik. Kamu yang menjalankan.

Explorer testnet QIE adalah Blockscout (versi backend 7.0.2), jadi verifier-nya `blockscout`, tanpa API key.

```bash
# Kocok: constructor(token, minPeriod, minRevealWindow) = (MockQUSDC, 3600, 1800)
forge verify-contract 0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A src/Kocok.sol:Kocok \
  --rpc-url qie_testnet \
  --verifier blockscout --verifier-url https://testnet.qie.digital/api/ \
  --compiler-version 0.8.24 \
  --constructor-args 0x0000000000000000000000001c39f68bc1d7eef1401d6b2581c683df933814f40000000000000000000000000000000000000000000000000000000000000e100000000000000000000000000000000000000000000000000000000000000708 \
  --watch

# MockQUSDC: constructor tanpa argumen
forge verify-contract 0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4 test/mocks/MockQUSDC.sol:MockQUSDC \
  --rpc-url qie_testnet \
  --verifier blockscout --verifier-url https://testnet.qie.digital/api/ \
  --compiler-version 0.8.24 \
  --watch
```

Constructor args itu bisa dibuat ulang dengan perintah ini. Hasilnya harus sama persis:

```bash
cast abi-encode "constructor(address,uint256,uint256)" 0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4 3600 1800
```

Syarat supaya verifikasi cocok:

- Jalankan dari kode yang sama dengan saat deploy: `src/Kocok.sol` seperti di commit 0d09950, dan `foundry.toml` tidak berubah. Kalau nanti ada perbaikan bug di kontrak, verifikasi dari checkout commit lama, misalnya lewat `git worktree add ../kocok-deploy f2adc10`.
- Versi solc dikunci di `foundry.toml` (0.8.24), jadi versi forge yang berbeda seharusnya tidak masalah.
- Setelah berhasil, halaman `https://testnet.qie.digital/address/0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A` menampilkan tab kode yang terverifikasi.

## 5. Yang harus dicoba Riko

1. Jalankan demo: `bash script/demo-anvil.sh`.
2. Jalankan tes dan baca hasilnya: `forge test --mt "queue|revealFine|minCoverage|preWinDefaulter" -vv`.
3. Baca `_settleDues`, `_pickWinner`, `_settleDebts`, dan `_collectQueueFines` di [src/Kocok.sol](../src/Kocok.sol). Coba jelaskan contoh A dan B macet bersama dengan kata-katamu sendiri.
4. Deploy testnet resmi, dengan fase setor minimal 1 jam dan fase buka minimal 30 menit. Perintah ini memakai keystore, jadi kamu yang menjalankan. Lihat bagian "Deploy testnet resmi" di bawah.
5. Jalankan `forge test --mt "minPhases|openRisk" -vv`. Bandingkan hasil penyerang dengan batas mainnet, lalu baca angka risiko terbuka tiga alamat.
6. Jalankan `forge test --match-path test/security/KocokChangeReview.t.sol -vv`, lalu coba jelaskan kenapa B di R3-1 tidak didenda.
7. Jalankan `forge test --mc KocokDeployTest`, lalu baca `phaseMinimums` di [script/Deploy.s.sol](../script/Deploy.s.sol). Coba jelaskan kenapa batas fase dipasang di constructor, bukan sebagai konstanta.
8. Tanyakan ke calon pengguna: "Terakhir kali ada anggota yang tidak bisa setor, apa yang terjadi pada uang dan gilirannya, dan menurutmu itu adil?"

## 6. 10 pertanyaan juri

**1. Kocok itu apa?**

Arisan di blockchain. Cara mainnya sama seperti arisan biasa: setor bersama, diundi, semua dapat giliran. Bedanya, uangnya dipegang program yang aturannya terbuka, bukan dipegang ketua.

**2. Kalau ketuanya kabur, uang anggota bagaimana?**

Tetap aman. Ketua tidak pernah memegang uang dan tidak bisa mengubah aturan setelah grup dibuat. Tugasnya hanya membuka grup. Ketua juga tidak bisa membuat batas waktu yang terlalu pendek supaya anggota tidak sempat menyetor. Kontrak resmi kami di mainnet dipasang dengan batas minimal 24 jam untuk menyetor dan 12 jam untuk membuka amplop, dan aplikasi kami memberi default beberapa hari. Orang lain bisa memasang salinan kontrak dengan batas lebih pendek, jadi aplikasi kami hanya mengenali alamat resmi.

**3. Kalau pemenang awal kabur setelah menerima uang?**

Di mode aman penuh, anggota lain tidak rugi dalam keadaan normal. Sebagian hadiahnya sudah ditahan, dan setiap setoran yang dia lewatkan dipotong otomatis dari tahanan, lalu dari jaminannya. Tes kami menunjukkan semua anggota lain kembali impas. Kasus ekstrem saat banyak orang berhenti sekaligus juga sudah kami uji dan perbaiki: kekurangan setoran pemenang dicatat sebagai utangnya.

**4. Kalau ada anggota yang macet, tidak bisa setor lagi?**

Setoran pertama yang terlewat ditutup jaminannya. Kalau jaminannya habis, dia pindah ke antrean terakhir: tidak ikut undian, tapi tetap dapat giliran paling akhir. Dari hadiah itu dipotong setoran yang dia lewatkan dan denda 10% per putaran. Contohnya, anggota yang rajin menyetor 3 kali lalu macet di 2 putaran terakhir hanya rugi 20 dari setoran 100, bukan kehilangan semuanya. Angka denda ini masih asumsi yang akan kami tanyakan ke pengguna. Antrean dibatasi setengah grup. Yang melewati batas itu dikeluarkan.

**5. Bagaimana undiannya dijamin adil?**

Seperti amplop tertutup. Semua orang mengunci angka rahasianya dulu, baru amplop dibuka. Jadi tidak ada yang bisa mengganti angka setelah melihat angka orang lain, dan urutan membuka amplop tidak mengubah hasil. Kalau tidak ada yang membuka amplop, undian tetap jalan dengan angka cadangan dari blockchain. Cara ini lebih lemah, jadi hanya untuk darurat, dan kejadiannya tercatat terbuka.

**6. Bagaimana kalau satu orang curang memakai dua akun di grup yang sama?**

Dia bisa memilih akun mana yang membuka amplop setelah melihat angka orang lain. Simulasi kami menunjukkan peluangnya memenangkan satu putaran di grup 5 orang naik dari 40% ke sekitar 66%. Tapi di arisan semua orang tetap dapat giliran, jadi keuntungan uangnya hanya ada kalau pemenang awal mendapat pinjaman lalu kabur. Karena itu default kami jaminan penuh, tanpa pinjaman, sehingga cara ini tidak memberi untung uang. Di grup yang memilih memberi pinjaman, akun yang tidak membuka amplop didenda satu setoran, dan besar pinjaman dibatasi menurut ukuran grup, sehingga menurut hitungan kami cara dua akun ini rugi. Pengecualiannya: kalau anggota yang lupa membuka amplop lebih banyak dari yang membuka, denda dibatalkan supaya tidak dipanen, dan saat itu akun kedua bisa menahan amplop tanpa denda. Kasus ini juga kami catat terbuka. Satu orang dengan tiga akun atau lebih masih bisa untung di grup kecil yang memberi pinjaman. Ini kami catat terbuka sebagai risiko yang belum kami tutup. Solusi jangka panjangnya verifikasi identitas dengan QIE ID.

**7. Kenapa pemenang tidak langsung menerima semua hadiahnya?**

Karena dia masih punya kewajiban setoran. Bagian yang ditahan menjamin kewajiban itu, dan sisanya kembali di akhir kalau dia menyetor sendiri. Grup bisa memilih tingkat jaminan. Di 100%, risikonya nol tapi tidak ada pinjaman untuk pemenang awal. Di bawah 100%, pemenang awal mendapat modal lebih besar, dan grup sadar menanggung sebagian risikonya. Kalau pemenang kabur membawa pinjaman itu, anggota yang selalu tertib menanggung kerugian, paling besar sebesar total pinjaman yang dibawa kabur menurut tes kami.

**8. Apa peran AI di Kocok?**

Membantu dari luar: mengingatkan jatuh tempo dan membuka amplop, menjelaskan kejadian dengan bahasa sehari-hari, menyarankan besar jaminan, dan menjalankan undian tepat waktu. AI tidak punya kuasa khusus atas uang. Apa pun yang dilakukannya di kontrak juga bisa dilakukan orang lain.

**9. Apakah uang bisa terkunci di kontrak?**

Selama grup belum penuh, anggota bisa keluar dan mengambil jaminannya. Setelah berjalan, siapa pun bisa memanggil undian saat waktunya tiba, dan grup pasti selesai, bahkan kalau semua orang berhenti menyetor. Kalau token memblokir alamat seorang pemenang, hanya penarikan dia yang gagal, karena hadiah dicatat dulu lalu ditarik sendiri. Batas waktu tiap tahap paling lama 90 hari, jadi grup tidak bisa ditunda tanpa batas, walaupun grup besar dengan batas waktu terpanjang tetap bisa berjalan sekitar 10 tahun. Kami juga sudah memeriksa QUSDC: tidak ada fitur penghentian transfer atau daftar hitam. Yang tidak bisa kami kendalikan: admin QUSDC bisa memberi seseorang kuasa membakar token di alamat mana pun, termasuk di kontrak kami. Itu risiko dari penerbit token yang tidak bisa ditutup kontrak kami, jadi di mainnet kami hanya memakai jumlah kecil.

**10. Seberapa yakin kontraknya aman?**

Kami menguji dengan tes otomatis, termasuk ribuan urutan acak dengan beberapa seed untuk memastikan uang di kontrak selalu sama dengan yang menjadi kewajibannya, dan tidak ada utang tersisa saat arisan selesai. Tes ini juga pernah menemukan bug uang sungguhan di kontrak kami, yang lalu kami perbaiki, dan membuktikan beberapa kelemahan yang kami catat terbuka. Kami menulis daftar ancaman yang kami lindungi dan yang masih terbuka, jadi jelas mana yang sudah dijamin dan mana yang belum. Tapi kontrak ini belum diaudit pihak luar, jadi di mainnet kami mulai dengan jumlah kecil.

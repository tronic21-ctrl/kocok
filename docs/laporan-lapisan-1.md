# Laporan Lapisan 1: Kontrak

Status: temuan audit 1 sampai 5 sudah diperbaiki, tapi **review atas perbaikan itu menemukan 3 masalah uang baru yang menunggu keputusan Riko** (bagian 4). Kontrak **belum siap mainnet**: belum diaudit pihak luar, belum diuji di testnet, dan pemegang admin QUSDC adalah satu dompet biasa. Lapisan 2 bekerja di luar kontrak, dan baru dimulai kalau Riko menulis "mulai lapisan 2".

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
| Semua tes, 3 seed, 1.000 runs, depth 50 | 130 dari 130 lulus per seed: 14 fuzz, 18 invariant, sisanya tes biasa (termasuk 14 tes `KocokAudit`) |
| Tes review baru (`test/security/KocokAuditReview.t.sol`) | 19 lulus, **11 sengaja gagal** sebagai bukti temuan, tidak ikut 130 di atas |
| Coverage `src/Kocok.sol` | baris 93,37%, cabang 84,93% (62 dari 73) |
| Ukuran kontrak | 23.833 byte dari batas 24.576 byte, sisa 743 byte |
| Gas `draw` terbesar, 20 anggota | sekitar 640 ribu, termasuk pelunasan utang (diukur dengan `--isolate`) |
| Demo anvil | selesai, saldo kontrak akhir 0 |

**`forge test` sekarang merah** karena 11 tes bukti itu, sama seperti commit a55bb7c dulu. Kontrak tidak berubah sejak hasil stress di atas.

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
3. **Denda antrean hanya untuk yang masuk antrean (keputusan saya).** Anggota yang sekali telat dan tertutup jaminan tidak didenda. Kalau didenda, tes lama yang memeriksa anggota jujur tetap impas akan gagal, dan pemenang yang tahanannya habis ikut kena.
4. **Denda amplop tidak diberikan ke pemenang putaran itu (keputusan saya).** Kalau masuk pot, penyerang mendapat kembali denda alamat keduanya saat alamat pertamanya menang, dan hitungan tabel coverage jadi salah. Kekurangan denda menjadi utang, karena tanpa itu penyerang cukup menghabiskan jaminan dulu supaya dendanya gratis.
5. **Pola tarik untuk hadiah (keputusan Riko).** `draw` hanya mencatat hadiah. Fee keeper tetap dikirim langsung, karena kalau pemanggil diblokir, orang lain masih bisa memanggil `draw`.

**Kenapa `owedRounds` bernilai 0 untuk anggota antrean.** Sekarang fungsi ini menjawab "berapa putaran lagi yang setorannya harus dijamin tahanan dan jaminan orang ini". Anggota antrean sudah kehabisan jaminan, jadi tidak ada lagi yang menjamin setorannya di muka. Kewajibannya tidak hilang: setiap setoran yang ia lewatkan dicatat di `debt` miliknya dan di `credit` pemenang yang menanggung, lalu dilunasi dari hadiahnya di `_settleDebts`. Janji "tertutup" tetap utuh untuk anggota lain, sedangkan anggota antrean memakai jaminan yang berbeda: hadiahnya sendiri, yang terkunci sampai utangnya lunas. Lapisan 2 harus membaca `deferredRound` dan `debt`, dan tidak boleh menampilkan `owedRounds = 0` sebagai "tidak punya kewajiban".

## 4. Risiko yang diketahui

### Temuan baru dari review perubahan, belum diperbaiki

Semua angka memakai setoran 100 dan jaminan 100. Di `test/security/KocokAuditReview.t.sol`, tes yang gagal berarti celahnya terbukti. Saya menjalankan ulang filenya, lalu membaca tes temuan A dan B serta skrip model temuan C. Temuan A dan B terjadi di kontrak asli. Di temuan C, pengembalian denda terjadi di kontrak asli, sedangkan untung per siklus dan coverage impas berasal dari model.

| No | Temuan | Tingkat | Uang | Contoh angka |
|---|---|---|---|---|
| A | Fase minimal 1 jam + 30 menit membuat seluruh grup bisa selesai saat korban tidur | Sedang | Ya, **juga di coverage 100%** | 5 orang, 4,5 jam: penyerang +200, dua korban dikeluarkan masing-masing -100, dua korban antre +30 dan -30 |
| B | Denda batal hanya menutup pembuka tunggal murni. Alamat lain penyerang tetap bisa menerima semua denda | Sedang | Ya, coverage di bawah 100%, dan korban harus tidak membuka amplop | 5 orang, 64%: dua alamat +344, korban -144, -100, -100. Varian pemenang lama: dua alamat +408 |
| C | Tabel `minCoverageBps` tidak cukup untuk tiga alamat, karena sebagian denda kembali ke penyerang | Sedang | Ya, coverage di bawah 100% | Pengembalian terbukti di kontrak: 33,33 dari denda 100. Untung tambahan per siklus menurut model: +11,53 di 5 orang, +11,56 di 4 orang |
| D | Bit rendah seed XOR bisa disiapkan lewat percobaan hash sebelum menyetor | Rendah | Tidak langsung | 5 orang, 2 alamat: 66% jadi 70%. 3 orang, 2 alamat: menang 40 dari 40 di kontrak asli |
| E | Cek saldo hanya di uang masuk | Info | Hanya token hipotetis | saldo 99, kewajiban 100. QUSDC tidak begini |

Coverage impas untuk tiga alamat menurut model, dengan asumsi penyerang membuka paling akhir dan semua anggota jujur membuka:

| Anggota | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 12 | 16 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tabel sekarang (%) | 58 | 64 | 69 | 73 | 76 | 79 | 81 | 84 | 88 | 91 |
| Impas tiga alamat (%) | 78,58 | 75,76 | 76,57 | 78,19 | 79,89 | 81,47 | 82,89 | 85,23 | 88,49 | 90,61 |

Dua alamat masih impas di semua ukuran 3 sampai 20 (`test_review_table_twoAddresses_stillHolds`, juga model). Temuan C sudah ada sebelum perbaikan audit, bukan akibatnya. Dulu saya menyebutnya "sedikit optimistis". Itu terlalu lunak.

Opsi perbaikan yang saya sarankan, belum dicoba dan menunggu keputusan Riko:

- **A:** kontrak tetap, frontend menolak grup dengan fase di bawah 24 jam, kecuali mode demo yang jelas tertulis. Menaikkan `MIN_PERIOD` ke 24 jam lebih aman untuk orang yang memakai kontrak langsung, tapi demo mainnet jadi lambat, sekitar 2 hari per putaran.
- **B:** denda batal kalau yang membuka lebih sedikit dari yang menahan. Korban lupa massal jadi tidak bisa dipanen, sedangkan penyerang dua alamat di grup yang normal tetap kena denda. Perlu dicek ukurannya, dan tabelnya perlu dihitung ulang.
- **C:** ubah klaim menjadi dua alamat, atau naikkan tabel. Menaikkan tabel mengurangi pinjaman di semua grup kecil. Saran saya: klaim dua alamat, karena default tetap coverage 100%, dan tiga alamat ditulis sebagai risiko terbuka.
- **D:** hash seed gabungan satu kali lagi sebelum modulo. Satu baris, dan urutan buka tetap tidak berpengaruh.

Dugaan yang belum dibuktikan: penyiapan seed menambah untung tiga alamat sekitar 2 sampai 5 per siklus, dan alamat tanpa amplop bisa menaikkan angka temuan C. Fase setor panjang dengan fase buka 30 menit tetap mudah terlewat. Setoran di bawah 10 satuan terkecil membuat denda antrean 0 karena pembulatan. Rahasia yang dipakai ulang bisa dicocokkan orang lain, jadi frontend harus membuat rahasia acak baru tiap putaran.

Yang diperiksa dan aman: refactor denda tidak mengubah akuntansi selain pembatalan, pembatalan denda tidak memberi untung tambahan, seed direset tiap putaran, seed nol tidak memicu cadangan `blockhash`, rahasia sama tidak saling menghapus, `_pull` tidak membuka reentrancy, dan token tanpa nilai balik berjalan normal. Pembatalan denda tidak memancarkan event `RevealFined`, jadi indexer perlu tahu ini.

### Temuan audit pertama: status

Sembilan tes pembuktian di `test/security/KocokAudit.t.sol` sekarang lulus. **Lulus tidak selalu berarti celahnya tertutup**, jadi perhatikan kolom terakhir.

| No | Temuan | Keputusan | Status sebenarnya |
|---|---|---|---|
| 1 | Fase terlalu pendek | setor minimal 1 jam, buka minimal 30 menit | Fase 1 detik tertutup. Fase minimal masih bisa diserang, lihat temuan A |
| 2 | Pembuka tunggal mengambil semua denda | denda batal kalau tidak ada penerima | Kasus murni tertutup, dan penyerang tetap bisa membawa kredit, tes membatasinya di +144. Varian lain terbuka, lihat temuan B |
| 3 | Urutan buka mengubah seed | seed XOR | Efek urutan tertutup. XOR membawa temuan D |
| 4 | Fase tanpa batas atas | maksimal 90 hari per fase | Tertutup untuk kasus 100 tahun. Grup 20 orang tetap bisa berjalan sekitar 10 tahun |
| 5 | Token memotong biaya | cek saldo di `join` dan `contribute` | Tertutup untuk uang masuk |
| 6 | Orang asing mengisi kursi terakhir | catat di SPEC | **Tidak ditutup.** Tes lulus karena mengunci perilaku yang diterima |
| 7 | Token dikirim langsung | catat di SPEC, janji jadi saldo ≥ kewajiban | **Tidak ditutup.** Tes lulus karena mengunci perilaku yang diterima |

Tabel coverage dihitung ulang setelah XOR dan tidak berubah (`script/simulasi_denda.py --xor`). Simulasi Solidity sesudah XOR, peluang menang dari adil ke diserang: 5 orang 2 alamat 40,3% ke 66,5%, 5 orang 3 alamat 59,3% ke 98,4%, 10 orang 2 alamat 20,2% ke 36,9%, 20 orang 2 alamat 9,7% ke 18,4%. Satu alamat di grup 5 orang tidak mendapat keuntungan.

### Hasil pemeriksaan QUSDC mainnet (baca saja)

Alamat `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`. Sumber terverifikasi, bukan proxy, 6 desimal, tanpa biaya transfer, tanpa jeda, tanpa daftar hitam. Simulasi fork: transfer 1000 diterima 1000, `transferFrom` 500 diterima 500.

**Risiko yang tidak bisa ditutup dari kontrak Kocok:** pemegang `VAULT_ROLE` bisa mencetak token dan membakar token dari alamat mana pun tanpa izin, termasuk dari kontrak Kocok. Saat ini peran itu hanya dipegang QUSDVault, yang kodenya tidak bisa membakar token orang lain. Tetapi admin QUSDC adalah satu dompet biasa (`0xe1acec6312eb701d4a14de700ccec8dee17a8d28`) yang bisa memberikan peran itu ke siapa pun. Cadangan WUSDC di balik QUSDC belum diperiksa. Total QUSDC beredar saat diperiksa sekitar 12.908, jadi peredarannya masih kecil. Periksa ulang peran ini sebelum deploy mainnet.

Cek saldo di `_pull` tidak dibutuhkan untuk QUSDC saat ini. Tetap dipasang sesuai keputusan, dan muat di batas ukuran.

### Bug tahanan terpotong: sudah diperbaiki

Klaim saya sebelumnya bahwa piutang selalu tertutup di coverage 100% salah. Saat banyak orang berhenti, pot bisa lebih kecil dari tahanan yang seharusnya, jadi tahanan terpotong. Pemenang itu lalu berhenti menyetor, dan setoran yang tidak tertutup tidak tercatat sebagai utang, padahal piutangnya tetap dibayar penuh. Contohnya, di grup 18 orang, anggota yang selalu tertib rugi 9,73 QUSDC walaupun fee 0, dan 300 QUSDC piutang tidak tertagih.

Perbaikannya satu baris di `_settleDues`: kekurangan setoran setiap pemenang sekarang dicatat sebagai utang, tidak hanya anggota antrean. Tiga tes reproduksi kini lulus.

**Janji "anggota tertib di coverage 100% tidak rugi lebih dari fee" sekarang lulus tanpa syarat jumlah macet.** Penjelasannya: setiap kekurangan setoran menjadi piutang pemenang putaran itu, jadi yang ia terima sama dengan setoran semua anggota aktif dikurangi fee, dan itu tidak kurang dari total setorannya sendiri. Orang yang berutang selalu punya cukup dana setelah utang dan piutangnya saling hapus. Ini penalaran dan hasil uji, bukan bukti formal. Batasnya:

- Skenario sudah termasuk jaminan acak, dari minimal sampai 5 kali setoran.
- Janji ini mengandaikan anggota sempat menyetor dan membuka amplop. Temuan A menunjukkan grup dengan fase minimal bisa membuatnya tidak sempat.
- Janji itu soal jumlah uang di akhir. Anggota yang menanggung pot kecil tetap menunggu sisa uangnya sampai grup selesai.
- Tidak berlaku kalau token bermasalah, misalnya penerbit menghentikan transfer.

Hasil per seed untuk kontrak terbaru (82fbbee), fuzz 1.000 runs dan invariant 1.000 runs dengan depth 50:

| Seed | Fuzz | Invariant | Semua tes |
|---|---|---|---|
| 1 | 14 dari 14 lulus | 18 dari 18 lulus | 130 dari 130 |
| 20261101 | 14 dari 14 lulus | 18 dari 18 lulus | 130 dari 130 |
| 3735928559 | 14 dari 14 lulus | 18 dari 18 lulus | 130 dari 130 |

Komentar `forge-config` di dalam tes sudah dihapus karena mengalahkan profil, jadi jumlah runs sekarang hanya diatur di `foundry.toml`. Perintah `FOUNDRY_PROFILE=stress` ada di README. Sembilan dari 18 invariant adalah versi coverage 69%. Dua di antaranya sengaja kosong (`invariant_winnersAlwaysCovered` dan `invariant_noUncoveredDebt`), jadi lulusnya tidak membuktikan apa-apa.

Uji mutasi perbaikan utang: kalau baris `_settleDues` dikembalikan, `testFuzz_honestLosesAtMostFee_lateRunners`, `test_repro_honestLosesMoreThanFee_18members`, dan `test_repro_uncoveredDebt_6members` gagal. `test_repro_uncoveredDebt_14members` tidak lagi menangkapnya setelah rumus seed berubah, jadi jangan mengandalkan tes itu sendirian.

### Pemenang kabur tanpa menarik hadiah

`test_queuePartial_unclaimedCreditCoversOwnDebt` menguji cabang ini: hadiah yang belum ditarik menutup utang pemiliknya sendiri, jadi utang tak tertagih 0. Kasus hadiah yang sudah ditarik ada di `test_queuePartial_claimedCreditLeavesDebtUncovered`.

### Cabang yang belum tercakup tes

Cabang `src/Kocok.sol` tercakup 62 dari 73. Sebelas sisanya:

| Baris | Kode | Menyangkut uang | Status |
|---|---|---|---|
| 361 | `draw`: tidak ada pemenang | **Ya** | tidak bisa dicapai |
| 747 | `_collectQueueFines`: tidak ada penerima denda | **Ya** | tidak bisa dicapai |
| 816, 819, 821, 827, 829 | `_finish`: membagi pot tanpa pemenang | **Ya** | tidak bisa dicapai |
| 233 | `join`: grup penuh | Tidak | tidak bisa dicapai, grup penuh sudah aktif |
| 445 | `minCoverageBps`: ukuran di luar batas | Tidak | `createGroup` menolak lebih dulu |
| 489, 491 | `owedRounds` | Tidak | dipanggil invariant, tapi tidak dihitung coverage |

Penjaga `reveal` tercakup di `test/KocokRevealGuards.t.sol`, dan penjaga `contribute`, `draw`, dan `withdraw` di `test/KocokGuards.t.sol`.

**Kenapa baris 361, 747, dan `_finish` tidak bisa dicapai.** Kodenya tidak dihapus. Tes `test/security/KocokUnreachable.t.sol` mencoba mencapainya dengan pola acak (1.000 runs per seed) dan dengan kasus semua anggota berhenti di semua ukuran grup, dan tidak pernah berhasil. Alasannya:

1. Orang dikeluarkan hanya kalau antrean penuh, jadi saat itu sudah ada anggota antrean (`size / 2` minimal 1).
2. Anggota antrean baru menang kalau tidak ada lagi anggota biasa yang belum menang. Setelah itu tidak ada lagi orang yang bisa dikeluarkan, karena anggota antrean tidak pernah dikeluarkan.
3. Jadi setiap kali ada yang dikeluarkan, masih ada anggota antrean yang belum menang, dan `draw` selalu punya pemenang. Baris 361 tidak tercapai.
4. Pot selalu dinolkan sebelum `_finish` dipanggil dari `_payWinner`, jadi pembagian pot di `_finish` hanya bisa jalan lewat baris 361.
5. Pemenang putaran 1 tidak pernah antre atau dikeluarkan, karena jaminan minimal menutup setoran pertama. Jadi penerima denda selalu ada, dan baris 747 tidak tercapai.

Ini penalaran ditambah uji, bukan bukti formal.

### Risiko lain

- **Batas kerugian anggota jujur di coverage di bawah 100% hanya hasil uji, dan lebih sempit dari kalimat lama.** Sudah dicek ulang setelah perbaikan, dengan pemenang yang menarik hadiah secepat mungkin, 1.000 runs di 3 seed. Kalimat lama "tidak pernah melebihi kredit yang diberikan" terlalu kuat dan sudah diperbaiki di SPEC. Di luar fee, anggota yang selalu menyetor dan membuka amplop tidak rugi lebih dari **total** kredit semua yang berhenti menyetor. Satu pemenang terakhir bisa menanggung lebih dari kredit satu orang. Anggota jujur yang lupa membuka amplop bisa rugi lebih besar, sebesar dendanya. Ini diperiksa fuzz di `test/security/KocokCreditLoss.t.sol`, bukan bukti matematis.
- **Piutang bisa tidak tertagih penuh di coverage di bawah 100%.** Dengan coverage 70%, pemenang yang menarik kreditnya lalu kabur meninggalkan 120 tidak tertagih di grup 5 orang, persis sebesar kreditnya (`test_queuePartial_claimedCreditLeavesDebtUncovered`). Sumbernya kredit, jadi menurunkan batas antrean tidak memperbaikinya. Kerugian itu dibagi sebanding piutang, misalnya 100 dan 20 di dua anggota pada contoh ini.
- **Denda antrean bisa tidak tertagih penuh.** Denda tidak melebihi sisa dana. Dengan jaminan minimal, anggota yang berhenti sejak awal di grup besar punya denda lebih besar dari uangnya, misalnya 12 putaran x 10 = 120 dari dana 100.
- **Denda 10% adalah asumsi.** Belum divalidasi ke pengguna.
- **Anggota jujur yang lupa membuka amplop kena denda 1 setoran** di grup coverage di bawah 100%. **Agent Lapisan 2 wajib mengingatkan anggota membuka amplop.** Di coverage 100% tidak ada denda.
- **Model tabel coverage punya batas.** Model memakai denda penuh, dan pot yang mengecil tidak dihitung. Untuk tiga alamat tabelnya tidak cukup, lihat temuan C. Angka di tabel menggantikan perkiraan kasar saya sebelumnya (65%, 85%, 93%): sekarang 64%, 81%, 91%.
- **Cara dua alamat tetap ada.** Dengan denda, cara ini tidak menguntungkan secara uang menurut model. Mengarahkan giliran karena alasan bukan uang tetap bisa, dan solusi jangka panjangnya QIE ID.
- **Denda batal kalau tidak ada penerima.** Kalau semua anggota selain pemenang lupa membuka amplop di putaran 1, tidak ada yang didenda. Kelonggaran ini tidak memberi untung tambahan menurut tes dan model.
- **Jalur keluar token tidak diperiksa.** Cukup untuk QUSDC, tapi kontrak ini tidak aman dipakai dengan sembarang token.
- **Kontrak belum diaudit pihak luar**, dan baru diuji dengan token tiruan. Review security-reviewer bukan pengganti audit.
- **Ukuran kontrak tinggal 743 byte dari batas.** Perbaikan temuan B harus diukur dulu.
- **Siapa pun bisa `join` grup mana pun**, termasuk mengisi kursi terakhir sebelum `leave` orang lain masuk. Ini diterima dan dicatat di SPEC.
- **Cadangan `blockhash` lemah**, dan grup menunggu sampai ada yang memanggil `draw`.
- **Regulasi OJK dan Bank Indonesia belum dicek, dan sengaja tidak dikerjakan sekarang.** Denda dan piutang antaranggota, juga kredit di coverage di bawah 100%, bisa dibaca sebagai pinjaman dengan biaya. Dana yang dipegang kontrak dan pemakaian token juga bisa menyentuh aturan lain. Belum ada kesimpulan hukum.
- **RPC QIE testnet menolak koneksi** saat dicek pada 31 Oktober 2026. Validasi lapangan juga belum dilakukan.

## 5. Yang harus dicoba Riko

1. Jalankan demo: `bash script/demo-anvil.sh`.
2. Jalankan tes dan baca hasilnya: `forge test --mt "queue|revealFine|minCoverage|preWinDefaulter" -vv`.
3. Baca `_settleDues`, `_pickWinner`, `_settleDebts`, dan `_collectQueueFines` di [src/Kocok.sol](../src/Kocok.sol). Coba jelaskan contoh A dan B macet bersama dengan kata-katamu sendiri.
4. Deploy ke testnet. Perintah ini memakai keystore, jadi kamu yang menjalankan:

   ```bash
   forge script script/Deploy.s.sol --rpc-url qie_testnet --account qie-dev --broadcast
   ```

   Kalau muncul error soal EIP-1559 atau fee, ulangi dengan tambahan `--legacy`.
5. Baca `test/security/KocokAuditReview.t.sol`, lalu jalankan `forge test --mt test_review_minPhases_wholeCycleDuringSleep_fullCoverage -vv`. Lihat kenapa penyerang bisa untung 200 di coverage 100%.
6. Putuskan opsi temuan A, B, C, dan D di bagian 4.
7. Tanyakan ke calon pengguna: "Terakhir kali ada anggota yang tidak bisa setor, apa yang terjadi pada uang dan gilirannya, dan menurutmu itu adil?"

## 6. 10 pertanyaan juri

**1. Kocok itu apa?**

Arisan di blockchain. Cara mainnya sama seperti arisan biasa: setor bersama, diundi, semua dapat giliran. Bedanya, uangnya dipegang program yang aturannya terbuka, bukan dipegang ketua.

**2. Kalau ketuanya kabur, uang anggota bagaimana?**

Tetap aman. Ketua tidak pernah memegang uang dan tidak bisa mengubah aturan setelah grup dibuat. Tugasnya hanya membuka grup. Yang tetap perlu diwaspadai: ketua yang menetapkan batas waktu sangat pendek. Kalau anggota tidak sempat menyetor, jaminannya terpotong, dan kontrak hanya menolak batas waktu di bawah 1 jam. Karena itu aplikasi kami harus memberi default beberapa hari.

**3. Kalau pemenang awal kabur setelah menerima uang?**

Di mode aman penuh, anggota lain tidak rugi dalam keadaan normal. Sebagian hadiahnya sudah ditahan, dan setiap setoran yang dia lewatkan dipotong otomatis dari tahanan, lalu dari jaminannya. Tes kami menunjukkan semua anggota lain kembali impas. Kasus ekstrem saat banyak orang berhenti sekaligus juga sudah kami uji dan perbaiki: kekurangan setoran pemenang dicatat sebagai utangnya.

**4. Kalau ada anggota yang macet, tidak bisa setor lagi?**

Setoran pertama yang terlewat ditutup jaminannya. Kalau jaminannya habis, dia pindah ke antrean terakhir: tidak ikut undian, tapi tetap dapat giliran paling akhir. Dari hadiah itu dipotong setoran yang dia lewatkan dan denda 10% per putaran. Contohnya, anggota yang rajin menyetor 3 kali lalu macet di 2 putaran terakhir hanya rugi 20 dari setoran 100, bukan kehilangan semuanya. Angka denda ini masih asumsi yang akan kami tanyakan ke pengguna. Antrean dibatasi setengah grup. Yang melewati batas itu dikeluarkan.

**5. Bagaimana undiannya dijamin adil?**

Seperti amplop tertutup. Semua orang mengunci angka rahasianya dulu, baru amplop dibuka. Jadi tidak ada yang bisa mengganti angka setelah melihat angka orang lain, dan urutan membuka amplop tidak mengubah hasil. Kalau tidak ada yang membuka amplop, undian tetap jalan dengan angka cadangan dari blockchain. Cara ini lebih lemah, jadi hanya untuk darurat, dan kejadiannya tercatat terbuka.

**6. Bagaimana kalau satu orang curang memakai dua akun di grup yang sama?**

Dia bisa memilih akun mana yang membuka amplop setelah melihat angka orang lain. Simulasi kami menunjukkan peluangnya memenangkan satu putaran di grup 5 orang naik dari 40% ke sekitar 66%, dan sekitar 70% kalau angka rahasianya disiapkan lebih dulu. Celah 70% ini belum kami tutup. Tapi di arisan semua orang tetap dapat giliran, jadi keuntungan uangnya hanya ada kalau pemenang awal mendapat pinjaman lalu kabur. Karena itu default kami jaminan penuh, tanpa pinjaman, sehingga cara ini tidak memberi untung uang. Di grup yang memilih memberi pinjaman, akun yang tidak membuka amplop didenda satu setoran, dan besar pinjaman dibatasi menurut ukuran grup, sehingga menurut hitungan kami cara dua akun ini rugi. Dengan tiga akun, hitungan terbaru kami menunjukkan masih bisa untung di grup kecil, dan ini belum kami tutup. Solusi jangka panjangnya verifikasi identitas dengan QIE ID.

**7. Kenapa pemenang tidak langsung menerima semua hadiahnya?**

Karena dia masih punya kewajiban setoran. Bagian yang ditahan menjamin kewajiban itu, dan sisanya kembali di akhir kalau dia menyetor sendiri. Grup bisa memilih tingkat jaminan. Di 100%, risikonya nol tapi tidak ada pinjaman untuk pemenang awal. Di bawah 100%, pemenang awal mendapat modal lebih besar, dan grup sadar menanggung sebagian risikonya. Kalau pemenang kabur membawa pinjaman itu, anggota yang selalu tertib menanggung kerugian, paling besar sebesar total pinjaman yang dibawa kabur menurut tes kami.

**8. Apa peran AI di Kocok?**

Membantu dari luar: mengingatkan jatuh tempo dan membuka amplop, menjelaskan kejadian dengan bahasa sehari-hari, menyarankan besar jaminan, dan menjalankan undian tepat waktu. AI tidak punya kuasa khusus atas uang. Apa pun yang dilakukannya di kontrak juga bisa dilakukan orang lain.

**9. Apakah uang bisa terkunci di kontrak?**

Selama grup belum penuh, anggota bisa keluar dan mengambil jaminannya. Setelah berjalan, siapa pun bisa memanggil undian saat waktunya tiba, dan grup pasti selesai, bahkan kalau semua orang berhenti menyetor. Kalau token memblokir alamat seorang pemenang, hanya penarikan dia yang gagal, karena hadiah dicatat dulu lalu ditarik sendiri. Batas waktu tiap tahap paling lama 90 hari, jadi grup tidak bisa ditunda tanpa batas, walaupun grup besar dengan batas waktu terpanjang tetap bisa berjalan sekitar 10 tahun. Kami juga sudah memeriksa QUSDC: tidak ada fitur penghentian transfer atau daftar hitam. Yang tidak bisa kami kendalikan: admin QUSDC bisa memberi seseorang kuasa membakar token di alamat mana pun, termasuk di kontrak kami. Itu risiko dari penerbit token, dan kami periksa ulang sebelum mainnet.

**10. Seberapa yakin kontraknya aman?**

Kami menguji dengan tes otomatis, termasuk ribuan urutan acak dengan beberapa seed untuk memastikan uang di kontrak selalu sama dengan yang menjadi kewajibannya, dan tidak ada utang tersisa saat arisan selesai. Tes ini juga pernah menemukan bug uang sungguhan di kontrak kami, yang lalu kami perbaiki, dan membuktikan beberapa kelemahan yang kami catat terbuka. Sebagian masih terbuka, misalnya di grup dengan pinjaman. Tapi kontrak ini belum diaudit pihak luar, jadi di mainnet kami mulai dengan jumlah kecil.

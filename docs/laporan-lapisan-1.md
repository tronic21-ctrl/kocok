# Laporan Lapisan 1: Kontrak

Status: kontrak dibekukan, tapi **audit security-reviewer menemukan masalah uang yang belum diperbaiki dan menunggu keputusan Riko** (bagian 4). Kontrak **belum siap mainnet**: belum diaudit pihak luar, belum diuji di testnet, dan kontrak QUSDC asli belum diperiksa. Lapisan 2 bekerja di luar kontrak, dan baru dimulai kalau Riko menulis "mulai lapisan 2".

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
| Semua tes sebelum audit | 116 lulus, 0 gagal |
| Tes pembukti audit (`KocokAuditFindingsTest`) | 9 gagal, artinya celahnya terbukti |
| Tes pertahanan dan fuzz audit | 5 lulus |
| Semua fuzz, 3 seed, 1.000 runs | 12 tes, semua lulus |
| Semua invariant, 3 seed, 1.000 runs, depth 50 | 18 pemeriksaan per seed, semua lulus (sebelum tes jaminan acak dan penjaga ditambahkan, kontrak sama) |
| Coverage `src/Kocok.sol` | baris 93,28%, cabang 84,93% (62 dari 73) |
| Ukuran kontrak | 23.227 byte dari batas 24.576 byte |
| Gas `draw` terbesar, 20 anggota | sekitar 640 ribu, termasuk pelunasan utang (diukur dengan `--isolate`) |
| Demo anvil | 5 putaran selesai, saldo kontrak akhir 0 |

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

### Temuan audit security-reviewer, belum diperbaiki

Semua angka dari `test/security/KocokAudit.t.sol`. Di file itu, tes yang gagal berarti celahnya terbukti.

| No | Temuan | Tingkat | Uang | Contoh angka |
|---|---|---|---|---|
| 1 | `createGroup` tidak membatasi lama minimal fase setor dan buka, jadi ketua bisa membuat korban tidak sempat | Tinggi | Ya, juga di coverage 100% | 3 orang, coverage 100%: ketua +122, korban -22 dan -100 |
| 2 | Pembuka tunggal menerima semua denda, padahal SPEC mengecualikan pemenang | Tinggi | Ya, coverage di bawah 100% | 5 orang, coverage 64%: jaminan pemenang 100 jadi 500 |
| 3 | Urutan buka amplop mengubah seed, jadi satu alamat bisa mengarahkan undian tanpa kena denda | Sedang | Ya di bawah 100%, di 100% hanya giliran | 5 orang: dari 19% ke 38% kalau melihat 1 transaksi terakhir |
| 4 | Tidak ada batas lama maksimal fase, jadi uang bisa terkunci | Sedang | Terkunci, bukan dicuri | 500 QUSDC masih terkunci setelah 100 tahun |
| 5 | Token yang memotong biaya transfer membuat satu grup memakai uang grup lain | Rendah, kritis kalau QUSDC begitu | Ya | potongan 1%: saldo 396, kewajiban 400, penarik terakhir gagal |
| 6 | Orang asing bisa mengisi kursi terakhir sebelum `leave` korban masuk | Rendah | Tidak langsung | korban terbawa satu siklus |
| 7 | Token yang dikirim langsung membuat saldo lebih besar dari kewajiban | Info | Hanya uang pengirim | saldo 501, kewajiban 500 |

Batas bukti:

- Temuan 1 di tes memakai fase 1 detik dan satu timestamp. Blok QIE mainnet sekitar 3,6 detik, jadi serangan nyata butuh fase puluhan detik atau kontrak pembantu.
- Temuan 3 terbukti untuk efek urutan, tapi apakah mempool QIE bisa dilihat penyerang belum terbukti. Kalimat SPEC "paling jauh hanya mengubah siapa orang lain yang menang" tidak benar kalau mempool terlihat, dan asumsi tabel coverage perlu ditinjau.
- Temuan 5 baru dengan token tiruan. Kontrak QUSDC asli belum diperiksa.
- Temuan 2 sebelumnya saya sebut "kasus langka". Itu terlalu lunak, karena penyerang cukup menunggu sampai detik terakhir.

Dugaan yang belum dibuktikan: cadangan `blockhash` bisa sering terpakai kalau jendela buka tidak berisi blok, penahanan transaksi buka amplop saat tenggat, urutan pelunasan yang sedikit berbeda dari kalimat SPEC saat ada utang tak tertagih, dan perebutan fee keeper.

Pertahanan yang lulus: pemanggil `draw` tidak bisa mengubah pemenang kalau ada yang membuka amplop, komitmen tidak bisa disalin atau dipakai ulang, antar-grup terisolasi, dan fuzz kekacauan saldo lulus 1.000 runs pada satu seed.

### Bug tahanan terpotong: sudah diperbaiki

Klaim saya sebelumnya bahwa piutang selalu tertutup di coverage 100% salah. Saat banyak orang berhenti, pot bisa lebih kecil dari tahanan yang seharusnya, jadi tahanan terpotong. Pemenang itu lalu berhenti menyetor, dan setoran yang tidak tertutup tidak tercatat sebagai utang, padahal piutangnya tetap dibayar penuh. Contohnya, di grup 18 orang, anggota yang selalu tertib rugi 9,73 QUSDC walaupun fee 0, dan 300 QUSDC piutang tidak tertagih.

Perbaikannya satu baris di `_settleDues`: kekurangan setoran setiap pemenang sekarang dicatat sebagai utang, tidak hanya anggota antrean. Tiga tes reproduksi kini lulus.

**Janji "anggota tertib di coverage 100% tidak rugi lebih dari fee" sekarang lulus tanpa syarat jumlah macet.** Penjelasannya: setiap kekurangan setoran menjadi piutang pemenang putaran itu, jadi yang ia terima sama dengan setoran semua anggota aktif dikurangi fee, dan itu tidak kurang dari total setorannya sendiri. Orang yang berutang selalu punya cukup dana setelah utang dan piutangnya saling hapus. Ini penalaran dan hasil uji, bukan bukti formal. Batasnya:

- Skenario sudah termasuk jaminan acak, dari minimal sampai 5 kali setoran.
- Janji ini mengandaikan anggota sempat menyetor dan membuka amplop. Temuan audit 1 menunjukkan ketua bisa membuatnya tidak sempat.
- Janji itu soal jumlah uang di akhir. Anggota yang menanggung pot kecil tetap menunggu sisa uangnya sampai grup selesai.
- Tidak berlaku kalau token bermasalah, misalnya penerbit menghentikan transfer.

Hasil per seed, fuzz 1.000 runs dan invariant 1.000 runs dengan depth 50:

| Seed | Fuzz | Invariant |
|---|---|---|
| 1 | 12 dari 12 lulus | 18 dari 18 lulus |
| 20261101 | 12 dari 12 lulus | 18 dari 18 lulus |
| 3735928559 | 12 dari 12 lulus | 18 dari 18 lulus |

Komentar `forge-config` di dalam tes sudah dihapus karena mengalahkan profil, jadi jumlah runs sekarang hanya diatur di `foundry.toml`. Perintah `FOUNDRY_PROFILE=stress` ada di README. Sembilan dari 18 invariant adalah versi coverage 69%. Dua di antaranya sengaja kosong (`invariant_winnersAlwaysCovered` dan `invariant_noUncoveredDebt`), jadi lulusnya tidak membuktikan apa-apa.

### Pemenang kabur tanpa menarik hadiah

`test_queuePartial_unclaimedCreditCoversOwnDebt` menguji cabang ini: hadiah yang belum ditarik menutup utang pemiliknya sendiri, jadi utang tak tertagih 0. Kasus hadiah yang sudah ditarik ada di `test_queuePartial_claimedCreditLeavesDebtUncovered`.

### Cabang yang belum tercakup tes

Cabang `src/Kocok.sol` tercakup 62 dari 73. Sebelas sisanya:

| Baris | Kode | Menyangkut uang | Status |
|---|---|---|---|
| 354 | `draw`: tidak ada pemenang | **Ya** | tidak bisa dicapai |
| 730 | `_collectQueueFines`: tidak ada penerima denda | **Ya** | tidak bisa dicapai |
| 799, 802, 804, 810, 812 | `_finish`: membagi pot tanpa pemenang | **Ya** | tidak bisa dicapai |
| 227 | `join`: grup penuh | Tidak | tidak bisa dicapai, grup penuh sudah aktif |
| 438 | `minCoverageBps`: ukuran di luar batas | Tidak | `createGroup` menolak lebih dulu |
| 482, 484 | `owedRounds` | Tidak | dipanggil invariant, tapi tidak dihitung coverage |

Penjaga `reveal` tercakup di `test/KocokRevealGuards.t.sol`, dan penjaga `contribute`, `draw`, dan `withdraw` di `test/KocokGuards.t.sol`.

**Kenapa baris 354, 730, dan `_finish` tidak bisa dicapai.** Kodenya tidak dihapus. Tes `test/security/KocokUnreachable.t.sol` mencoba mencapainya dengan pola acak (1.000 runs per seed) dan dengan kasus semua anggota berhenti di semua ukuran grup, dan tidak pernah berhasil. Alasannya:

1. Orang dikeluarkan hanya kalau antrean penuh, jadi saat itu sudah ada anggota antrean (`size / 2` minimal 1).
2. Anggota antrean baru menang kalau tidak ada lagi anggota biasa yang belum menang. Setelah itu tidak ada lagi orang yang bisa dikeluarkan, karena anggota antrean tidak pernah dikeluarkan.
3. Jadi setiap kali ada yang dikeluarkan, masih ada anggota antrean yang belum menang, dan `draw` selalu punya pemenang. Baris 354 tidak tercapai.
4. Pot selalu dinolkan sebelum `_finish` dipanggil dari `_payWinner`, jadi pembagian pot di `_finish` hanya bisa jalan lewat baris 354.
5. Pemenang putaran 1 tidak pernah antre atau dikeluarkan, karena jaminan minimal menutup setoran pertama. Jadi penerima denda selalu ada, dan baris 730 tidak tercapai.

Ini penalaran ditambah uji, bukan bukti formal.

### Risiko lain

- **Batas kerugian anggota jujur di coverage di bawah 100% hanya hasil uji, dan lebih sempit dari kalimat lama.** Sudah dicek ulang setelah perbaikan, dengan pemenang yang menarik hadiah secepat mungkin, 1.000 runs di 3 seed. Kalimat lama "tidak pernah melebihi kredit yang diberikan" terlalu kuat dan sudah diperbaiki di SPEC. Di luar fee, anggota yang selalu menyetor dan membuka amplop tidak rugi lebih dari **total** kredit semua yang berhenti menyetor. Satu pemenang terakhir bisa menanggung lebih dari kredit satu orang. Anggota jujur yang lupa membuka amplop bisa rugi lebih besar, sebesar dendanya. Ini diperiksa fuzz di `test/security/KocokCreditLoss.t.sol`, bukan bukti matematis.
- **Piutang bisa tidak tertagih penuh di coverage di bawah 100%.** Dengan coverage 70%, pemenang yang menarik kreditnya lalu kabur meninggalkan 120 tidak tertagih di grup 5 orang, persis sebesar kreditnya (`test_queuePartial_claimedCreditLeavesDebtUncovered`). Sumbernya kredit, jadi menurunkan batas antrean tidak memperbaikinya. Kerugian itu dibagi sebanding piutang, misalnya 100 dan 20 di dua anggota pada contoh ini.
- **Denda antrean bisa tidak tertagih penuh.** Denda tidak melebihi sisa dana. Dengan jaminan minimal, anggota yang berhenti sejak awal di grup besar punya denda lebih besar dari uangnya, misalnya 12 putaran x 10 = 120 dari dana 100.
- **Denda 10% adalah asumsi.** Belum divalidasi ke pengguna.
- **Anggota jujur yang lupa membuka amplop kena denda 1 setoran** di grup coverage di bawah 100%. **Agent Lapisan 2 wajib mengingatkan anggota membuka amplop.** Di coverage 100% tidak ada denda.
- **Model tabel coverage punya batas.** Model memakai 2 dan 3 alamat, dan pot yang mengecil tidak dihitung. Dengan 3 alamat, alamat ketiga bisa menerima bagian denda, jadi hitungannya sedikit optimistis untuk penyerang 3 alamat. Angka di tabel menggantikan perkiraan kasar saya sebelumnya (65%, 85%, 93%): sekarang 64%, 81%, 91%.
- **Cara dua alamat tetap ada.** Dengan denda, cara ini tidak menguntungkan secara uang menurut model. Mengarahkan giliran karena alasan bukan uang tetap bisa, dan solusi jangka panjangnya QIE ID.
- **Penerima denda amplop saat semua didenda.** Kalau semua anggota lain ikut didenda, dendanya jatuh ke pemenang. Ini kasus langka, tapi di grup kecil yang banyak lupa nilainya bisa besar.
- **Kontrak QUSDC asli belum diperiksa.** Kalau penerbit menghentikan semua transfer, kontrak ikut berhenti. Pola tarik hanya menolong untuk blokir per alamat.
- **Kontrak belum diaudit pihak luar**, dan baru diuji dengan token tiruan. Review security-reviewer bukan pengganti audit.
- **Ukuran kontrak tinggal sekitar 1,3 KB dari batas.** Penambahan fitur di kontrak berikutnya harus hati-hati.
- **Siapa pun bisa `join` grup mana pun.**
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
5. Tanyakan ke calon pengguna: "Terakhir kali ada anggota yang tidak bisa setor, apa yang terjadi pada uang dan gilirannya, dan menurutmu itu adil?"

## 6. 10 pertanyaan juri

**1. Kocok itu apa?**

Arisan di blockchain. Cara mainnya sama seperti arisan biasa: setor bersama, diundi, semua dapat giliran. Bedanya, uangnya dipegang program yang aturannya terbuka, bukan dipegang ketua.

**2. Kalau ketuanya kabur, uang anggota bagaimana?**

Tetap aman. Ketua tidak pernah memegang uang dan tidak bisa mengubah aturan setelah grup dibuat. Tugasnya hanya membuka grup.

**3. Kalau pemenang awal kabur setelah menerima uang?**

Di mode aman penuh, anggota lain tidak rugi dalam keadaan normal. Sebagian hadiahnya sudah ditahan, dan setiap setoran yang dia lewatkan dipotong otomatis dari tahanan, lalu dari jaminannya. Tes kami menunjukkan semua anggota lain kembali impas. Kasus ekstrem saat banyak orang berhenti sekaligus juga sudah kami uji dan perbaiki: kekurangan setoran pemenang dicatat sebagai utangnya.

**4. Kalau ada anggota yang macet, tidak bisa setor lagi?**

Setoran pertama yang terlewat ditutup jaminannya. Kalau jaminannya habis, dia pindah ke antrean terakhir: tidak ikut undian, tapi tetap dapat giliran paling akhir. Dari hadiah itu dipotong setoran yang dia lewatkan dan denda 10% per putaran. Contohnya, anggota yang rajin menyetor 3 kali lalu macet di 2 putaran terakhir hanya rugi 20 dari setoran 100, bukan kehilangan semuanya. Angka denda ini masih asumsi yang akan kami tanyakan ke pengguna. Antrean dibatasi setengah grup. Yang melewati batas itu dikeluarkan.

**5. Bagaimana undiannya dijamin adil?**

Seperti amplop tertutup. Semua orang mengunci angka rahasianya dulu, baru amplop dibuka. Jadi tidak ada yang bisa memilih angka setelah melihat angka orang lain. Kalau tidak ada yang membuka amplop, undian tetap jalan dengan angka cadangan dari blockchain. Cara ini lebih lemah, jadi hanya untuk darurat, dan kejadiannya tercatat terbuka.

**6. Bagaimana kalau satu orang curang memakai dua akun di grup yang sama?**

Dia bisa memilih akun mana yang membuka amplop setelah melihat angka orang lain. Simulasi kami menunjukkan peluangnya memenangkan satu putaran di grup 5 orang naik dari 40% ke sekitar 66%. Tapi di arisan semua orang tetap dapat giliran, jadi keuntungan uangnya hanya ada kalau pemenang awal mendapat pinjaman lalu kabur. Karena itu default kami jaminan penuh, tanpa pinjaman, sehingga cara ini tidak memberi untung uang. Di grup yang memilih memberi pinjaman, akun yang tidak membuka amplop didenda satu setoran, dan besar pinjaman dibatasi menurut ukuran grup, sehingga menurut hitungan kami cara ini rugi. Solusi jangka panjangnya verifikasi identitas dengan QIE ID.

**7. Kenapa pemenang tidak langsung menerima semua hadiahnya?**

Karena dia masih punya kewajiban setoran. Bagian yang ditahan menjamin kewajiban itu, dan sisanya kembali di akhir kalau dia menyetor sendiri. Grup bisa memilih tingkat jaminan. Di 100%, risikonya nol tapi tidak ada pinjaman untuk pemenang awal. Di bawah 100%, pemenang awal mendapat modal lebih besar, dan grup sadar menanggung sebagian risikonya. Kalau pemenang kabur membawa pinjaman itu, anggota yang selalu tertib menanggung kerugian, paling besar sebesar total pinjaman yang dibawa kabur menurut tes kami.

**8. Apa peran AI di Kocok?**

Membantu dari luar: mengingatkan jatuh tempo dan membuka amplop, menjelaskan kejadian dengan bahasa sehari-hari, menyarankan besar jaminan, dan menjalankan undian tepat waktu. AI tidak punya kuasa khusus atas uang. Apa pun yang dilakukannya di kontrak juga bisa dilakukan orang lain.

**9. Apakah uang bisa terkunci di kontrak?**

Selama grup belum penuh, anggota bisa keluar dan mengambil jaminannya. Setelah berjalan, siapa pun bisa memanggil undian saat waktunya tiba, dan grup pasti selesai, bahkan kalau semua orang berhenti menyetor. Kalau token memblokir alamat seorang pemenang, hanya penarikan dia yang gagal, karena hadiah dicatat dulu lalu ditarik sendiri. Yang belum kami periksa: kalau penerbit token menghentikan semua transfer, kontrak ikut berhenti sampai token jalan lagi.

**10. Seberapa yakin kontraknya aman?**

Kami menguji dengan tes otomatis, termasuk ribuan urutan acak dengan beberapa seed untuk memastikan uang di kontrak selalu sama dengan yang menjadi kewajibannya, dan tidak ada utang tersisa saat arisan selesai. Tes ini juga pernah menemukan bug uang sungguhan di kontrak kami, yang lalu kami perbaiki, dan membuktikan beberapa kelemahan yang kami catat terbuka. Tapi kontrak ini belum diaudit pihak luar, jadi di mainnet kami mulai dengan jumlah kecil.

# Laporan Lapisan 1: Kontrak

Status: kontrak dibekukan, tapi **ada bug uang yang terbuka dan belum diperbaiki**. Lima tes sengaja dibiarkan merah sampai Riko memutuskan (bagian 4). Kontrak **belum siap mainnet**: belum diaudit, belum diuji di testnet, dan kontrak QUSDC asli belum diperiksa. Lapisan 2 bekerja di luar kontrak, dan baru dimulai kalau Riko menulis "mulai lapisan 2".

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
| Semua tes | 93 lulus, 5 gagal (bug terbuka, bagian 4) |
| Invariant antrean, coverage 100% dan 69% | 256 runs, lulus kecuali `invariant_noUncoveredDebt` di coverage 100% |
| Invariant lama, coverage 100% dan 69% | 256 runs, lulus, 93-135 revert dari 7.680 panggilan |
| Batas kerugian anggota jujur | lulus 3.000 skenario acak saat diuji khusus, 256 skenario di tes biasa |
| Coverage `src/Kocok.sol` | baris 93,00%, cabang 75,68% |
| Ukuran kontrak | 23.254 byte dari batas 24.576 byte |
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

### Bug terbuka: tahanan terpotong saat pot kecil

Klaim saya sebelumnya bahwa piutang selalu tertutup di coverage 100% **salah**. Tes lama hanya memeriksa orang yang berhenti sejak putaran 2, tanpa pemenang yang kabur belakangan.

Contoh: `test_repro_honestLosesMoreThanFee_18members`, 18 anggota, setoran 100, jaminan 100, fee 0, coverage 100%. Dua belas orang berhenti setelah putaran 1, lima orang kabur setelah menang, dan satu orang selalu tertib.

| Putaran | Pemenang | Sisa putaran | Seharusnya ditahan | Ditahan | Bisa diklaim | Piutang |
|---|---|---|---|---|---|---|
| 1 | kabur | 17 | 1.600 | 1.600 | 200 | 0 |
| 2 | kabur | 16 | 1.500 | 1.500 | 300 | 0 |
| 3 | kabur | 12 | 1.100 | **600** | 0 | 900 |
| 4 | kabur | 11 | 1.000 | **600** | 0 | 900 |
| 5 | kabur | 10 | 900 | **600** | 0 | 900 |
| 6 | selalu tertib | 9 | 800 | **600** | 0 | 900 |

Hasilnya: **300 QUSDC piutang tidak tertagih, dan anggota yang selalu tertib rugi 9,73 QUSDC walaupun fee 0.** Contoh lain: `test_repro_uncoveredDebt_14members` (14 anggota, 100 QUSDC tidak tertagih, fee 0) dan `test_repro_uncoveredDebt_6members` (6 anggota, 3 QUSDC tidak tertagih, fee 1%).

Lima tes yang merah:

- `test_repro_honestLosesMoreThanFee_18members`
- `test_repro_uncoveredDebt_14members`
- `test_repro_uncoveredDebt_6members`
- `testFuzz_honestLosesAtMostFee_lateRunners`
- `invariant_noUncoveredDebt` di `KocokQueueInvariantTest`. Run 256 sebelumnya lulus hanya karena urutan acaknya tidak menyentuh kasus ini.

Penyebabnya: pemenang di putaran 3-5 tahanannya terpotong, lalu berhenti menyetor. Setoran yang tidak tertutup tidak dicatat sebagai utang karena mereka tidak antre, padahal piutang mereka (900) tetap dibayar penuh saat grup selesai.

Batasnya, menurut pencarian saya: piutang tidak tertutup sudah muncul di 6 anggota. Anggota tertib rugi lebih dari fee baru saya temukan di 18 anggota ke atas, tapi pencariannya tidak menyeluruh, jadi grup yang lebih kecil **belum terbukti aman**. Semua contoh ini butuh banyak anggota berhenti sekaligus.

Kandidat perbaikan, belum dicoba: mencatat setoran yang tidak tertutup milik pemenang biasa sebagai utang juga, supaya menghapus piutangnya sendiri. Ini perbaikan bug menurut aturan 8, tapi menunggu izin Riko.

### Cabang yang belum tercakup tes

Cabang `src/Kocok.sol` tercakup 56 dari 74. Delapan belas sisanya:

| Baris | Kode | Menyangkut uang |
|---|---|---|
| 354 | `draw`: tidak ada pemenang, langsung tutup grup | **Ya** |
| 729 | `_collectQueueFines`: tidak ada penerima denda | **Ya** |
| 798, 801, 803, 809, 811 | `_finish`: membagi pot tanpa pemenang | **Ya** |
| 283, 285 | `contribute`: grup tidak aktif, anggota dikeluarkan | Penjaga |
| 347 | `draw`: grup tidak aktif | Penjaga |
| 388 | `withdraw`: bukan anggota | Penjaga |
| 315, 317, 319 | `reveal`: grup tidak aktif, terlambat, sudah membuka | Tidak, tapi memengaruhi undian |
| 227 | `join`: grup penuh | Tidak |
| 438 | `minCoverageBps`: ukuran di luar batas | Tidak |
| 482, 484 | `owedRounds` | Tidak |

Catatan: baris 354 dan `_finish` kemungkinan sudah tidak bisa dicapai sejak ada antrean, karena orang pertama yang macet selalu antre, bukan dikeluarkan, sehingga selalu ada pemenang. Ini penalaran saya, belum dibuktikan. Baris 227 juga tidak bisa dicapai, karena grup penuh sudah berstatus aktif. `owedRounds` sebenarnya dipanggil tes invariant, tapi `forge coverage` tidak menghitung panggilan itu.

### Risiko lain

- **Batas kerugian anggota jujur hanya hasil uji, dan lebih sempit dari kalimat lama.** Bug terbuka di atas juga berpengaruh di sini, karena pemenang yang tahanannya terpotong tidak tercatat punya kredit besar dalam hitungan kredit yang dibawa kabur. Kalimat lama "tidak pernah melebihi kredit yang diberikan" terlalu kuat dan sudah diperbaiki di SPEC. Di luar fee, anggota yang selalu menyetor dan membuka amplop tidak rugi lebih dari **total** kredit semua yang berhenti menyetor. Satu pemenang terakhir bisa menanggung lebih dari kredit satu orang. Anggota jujur yang lupa membuka amplop bisa rugi lebih besar, sebesar dendanya. Ini diperiksa fuzz di `test/security/KocokCreditLoss.t.sol`, bukan bukti matematis.
- **Piutang bisa tidak tertagih penuh di coverage di bawah 100%, walaupun tahanan tidak terpotong.** Dengan coverage 64%, `test_queuePartial_runawayCreditCanLeaveDebtUncovered` menunjukkan 72 tidak tertagih, padahal hanya satu orang antre. Sumbernya kredit pemenang yang kabur, jadi **menurunkan batas antrean tidak memperbaikinya**. Karena itu batasnya tetap `size / 2`, dan sisa yang tidak tertagih dicatat di `getUncoveredDebt`.
- **Denda antrean bisa tidak tertagih penuh.** Denda tidak melebihi sisa dana. Dengan jaminan minimal, anggota yang berhenti sejak awal di grup besar punya denda lebih besar dari uangnya, misalnya 12 putaran x 10 = 120 dari dana 100.
- **Denda 10% adalah asumsi.** Belum divalidasi ke pengguna.
- **Anggota jujur yang lupa membuka amplop kena denda 1 setoran** di grup coverage di bawah 100%. **Agent Lapisan 2 wajib mengingatkan anggota membuka amplop.** Di coverage 100% tidak ada denda.
- **Model tabel coverage punya batas.** Model memakai 2 dan 3 alamat, dan pot yang mengecil tidak dihitung. Dengan 3 alamat, alamat ketiga bisa menerima bagian denda, jadi hitungannya sedikit optimistis untuk penyerang 3 alamat. Angka di tabel menggantikan perkiraan kasar saya sebelumnya (65%, 85%, 93%): sekarang 64%, 81%, 91%.
- **Cara dua alamat tetap ada.** Dengan denda, cara ini tidak menguntungkan secara uang menurut model. Mengarahkan giliran karena alasan bukan uang tetap bisa, dan solusi jangka panjangnya QIE ID.
- **Penerima denda amplop saat semua didenda.** Kalau semua anggota lain ikut didenda, dendanya jatuh ke pemenang. Ini kasus langka, tapi di grup kecil yang banyak lupa nilainya bisa besar.
- **Kontrak QUSDC asli belum diperiksa.** Kalau penerbit menghentikan semua transfer, kontrak ikut berhenti. Pola tarik hanya menolong untuk blokir per alamat.
- **Kontrak belum diaudit**, dan baru diuji dengan token tiruan.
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

Di mode aman penuh, anggota lain tidak rugi dalam keadaan normal. Sebagian hadiahnya sudah ditahan, dan setiap setoran yang dia lewatkan dipotong otomatis dari tahanan, lalu dari jaminannya. Tes kami menunjukkan semua anggota lain kembali impas. Kami juga menemukan satu kasus ekstrem di grup besar: kalau lebih dari separuh grup berhenti sekaligus lalu pemenang berikutnya kabur, jaminannya bisa kurang. Ini kami catat terbuka sampai diperbaiki.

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

Kami menguji dengan tes otomatis, termasuk ribuan urutan acak untuk memastikan uang di kontrak selalu sama dengan yang menjadi kewajibannya, dan tidak ada utang tersisa saat arisan selesai. Tes juga membuktikan beberapa kelemahan yang kami catat terbuka. Tapi kontrak ini belum diaudit pihak luar, jadi di mainnet kami mulai dengan jumlah kecil.

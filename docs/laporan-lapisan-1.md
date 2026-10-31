# Laporan Lapisan 1: Kontrak

Status: kontrak selesai, tapi **belum siap mainnet**. Sembilan tes lama masih merah dan menunggu keputusan Riko (bagian 5), dan belum ada audit dari pihak luar. Lapisan 2 baru dimulai kalau Riko menulis "mulai lapisan 2".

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
| Semua tes | 77 lulus, 9 gagal (8 tes dan 1 setUp, semuanya tes lama, lihat bagian 5) |
| Invariant antrean, coverage 100% dan 69% | 256 runs, 0 revert, semua lulus |
| Invariant lama, coverage 100% | 256 runs, lulus, 117-122 revert dari 7.680 panggilan |
| Invariant lama, coverage 60% | tidak jalan, karena 60% ditolak tabel coverage |
| Coverage `src/Kocok.sol` | baris 92,44%, cabang 75,68% |
| Ukuran kontrak | 23.254 byte dari batas 24.576 byte |
| Gas `draw` terbesar, 20 anggota | sekitar 640 ribu, termasuk pelunasan utang (diukur dengan `--isolate`) |
| Demo anvil | 5 putaran selesai, saldo kontrak akhir 0 |

Revert di invariant lama terjadi karena handler lama mencoba membuka amplop untuk anggota antrean yang menyetor, dan itu memang ditolak. Handler baru di `test/KocokQueueInvariant.t.sol` sudah tahu aturan ini.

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

Saya juga mengubah `owedRounds` supaya mengembalikan 0 untuk anggota antrean. Invariant lama "pemenang selalu tertutup" memakai fungsi ini, dan setoran anggota antrean sekarang dicatat sebagai utang, bukan dijamin tahanan. Ini perubahan kontrak yang ikut membuat tes lama itu lulus, jadi tolong ditinjau. Janjinya tetap utuh untuk anggota yang tidak antre.

## 4. Risiko yang diketahui

- **Piutang bisa tidak tertagih penuh di coverage di bawah 100%.** Dengan coverage 100%, piutang selalu tertutup di semua ukuran grup 3-20, dibuktikan oleh `test_queueLimit_debtsCoveredForEverySize` dan fuzz. Dengan coverage 64%, `test_queuePartial_runawayCreditCanLeaveDebtUncovered` menunjukkan 72 tidak tertagih, padahal hanya satu orang antre. Sumbernya kredit pemenang yang kabur, jadi **menurunkan batas antrean tidak memperbaikinya**. Karena itu batasnya tetap `size / 2`, dan sisa yang tidak tertagih dicatat di `getUncoveredDebt`.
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
- **Perlu dicek, bukan kesimpulan hukum:** denda dan piutang antaranggota bisa dibaca sebagai pinjaman dengan biaya. Cek ke aturan OJK dan Bank Indonesia sebelum klaim bisnis dibuat.
- **RPC QIE testnet menolak koneksi** saat dicek pada 31 Oktober 2026. Validasi lapangan juga belum dilakukan.

## 5. Yang harus dicoba dan diputuskan Riko

**Keputusan: tes lama yang merah.** Semuanya tidak saya ubah.

| Tes | Sebab |
|---|---|
| `test_createGroup_storesParams`, `test_createGroup_emitsEventInDeclaredOrder`, `test_draw_partialCoverageGivesCredit`, `test_partialCoverage_runawayLossEqualsCreditGiven`, `test_claim_partialCoverageGivesCredit`, `test_claim_partialCoverageRunawayLossEqualsCredit` | memakai `PARTIAL` 60% di grup 5 orang, minimalnya 64% |
| `test_createGroup_acceptsBoundaryValues` | memakai coverage 50% di grup 5 orang |
| `setUp` di `KocokInvariantPartialTest` | memakai 60% di grup 6 orang, minimalnya 69% |
| `test_preWinDefaulter_isExpelled` | anggota ini sekarang masuk antrean, bukan dikeluarkan |

Usulan: ubah `PARTIAL` menjadi 70% dengan angkanya (tahanan 180, klaim 320, kredit 120), pakai 64% di tes batas, pakai 69% di invariant lama, dan ubah tes `preWinDefaulter` supaya mengunci perilaku antrean. Ini mengubah angka di assertion, jadi perlu izin Riko.

**Yang dicoba:**

1. Jalankan demo: `bash script/demo-anvil.sh`.
2. Jalankan tes dan baca hasilnya: `forge test --mt "queue|revealFine|minCoverage" -vv`.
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

Di mode aman penuh, anggota lain tidak rugi. Sebagian hadiahnya sudah ditahan, dan setiap setoran yang dia lewatkan dipotong otomatis dari tahanan, lalu dari jaminannya. Tes kami menunjukkan semua anggota lain kembali impas.

**4. Kalau ada anggota yang macet, tidak bisa setor lagi?**

Setoran pertama yang terlewat ditutup jaminannya. Kalau jaminannya habis, dia pindah ke antrean terakhir: tidak ikut undian, tapi tetap dapat giliran paling akhir. Dari hadiah itu dipotong setoran yang dia lewatkan dan denda 10% per putaran. Contohnya, anggota yang rajin menyetor 3 kali lalu macet di 2 putaran terakhir hanya rugi 20 dari setoran 100, bukan kehilangan semuanya. Angka denda ini masih asumsi yang akan kami tanyakan ke pengguna. Antrean dibatasi setengah grup. Yang melewati batas itu dikeluarkan.

**5. Bagaimana undiannya dijamin adil?**

Seperti amplop tertutup. Semua orang mengunci angka rahasianya dulu, baru amplop dibuka. Jadi tidak ada yang bisa memilih angka setelah melihat angka orang lain. Kalau tidak ada yang membuka amplop, undian tetap jalan dengan angka cadangan dari blockchain. Cara ini lebih lemah, jadi hanya untuk darurat, dan kejadiannya tercatat terbuka.

**6. Bagaimana kalau satu orang curang memakai dua akun di grup yang sama?**

Dia bisa memilih akun mana yang membuka amplop setelah melihat angka orang lain. Simulasi kami menunjukkan peluangnya memenangkan satu putaran di grup 5 orang naik dari 40% ke sekitar 66%. Tapi di arisan semua orang tetap dapat giliran, jadi keuntungan uangnya hanya ada kalau pemenang awal mendapat pinjaman lalu kabur. Karena itu default kami jaminan penuh, tanpa pinjaman, sehingga cara ini tidak memberi untung uang. Di grup yang memilih memberi pinjaman, akun yang tidak membuka amplop didenda satu setoran, dan besar pinjaman dibatasi menurut ukuran grup, sehingga menurut hitungan kami cara ini rugi. Solusi jangka panjangnya verifikasi identitas dengan QIE ID.

**7. Kenapa pemenang tidak langsung menerima semua hadiahnya?**

Karena dia masih punya kewajiban setoran. Bagian yang ditahan menjamin kewajiban itu, dan sisanya kembali di akhir kalau dia menyetor sendiri. Grup bisa memilih tingkat jaminan. Di 100%, risikonya nol tapi tidak ada pinjaman untuk pemenang awal. Di bawah 100%, pemenang awal mendapat modal lebih besar, dan grup sadar menanggung sebagian risikonya.

**8. Apa peran AI di Kocok?**

Membantu dari luar: mengingatkan jatuh tempo dan membuka amplop, menjelaskan kejadian dengan bahasa sehari-hari, menyarankan besar jaminan, dan menjalankan undian tepat waktu. AI tidak punya kuasa khusus atas uang. Apa pun yang dilakukannya di kontrak juga bisa dilakukan orang lain.

**9. Apakah uang bisa terkunci di kontrak?**

Selama grup belum penuh, anggota bisa keluar dan mengambil jaminannya. Setelah berjalan, siapa pun bisa memanggil undian saat waktunya tiba, dan grup pasti selesai, bahkan kalau semua orang berhenti menyetor. Kalau token memblokir alamat seorang pemenang, hanya penarikan dia yang gagal, karena hadiah dicatat dulu lalu ditarik sendiri. Yang belum kami periksa: kalau penerbit token menghentikan semua transfer, kontrak ikut berhenti sampai token jalan lagi.

**10. Seberapa yakin kontraknya aman?**

Kami menguji dengan tes otomatis, termasuk ribuan urutan acak untuk memastikan uang di kontrak selalu sama dengan yang menjadi kewajibannya, dan tidak ada utang tersisa saat arisan selesai. Tes juga membuktikan beberapa kelemahan yang kami catat terbuka. Tapi kontrak ini belum diaudit pihak luar, jadi di mainnet kami mulai dengan jumlah kecil.

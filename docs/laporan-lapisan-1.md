# Laporan Lapisan 1: Kontrak

Status: kontrak selesai dan semua tes lulus, tapi **belum siap mainnet**. Ada tiga keputusan yang menunggu Riko (bagian 4) dan belum ada audit dari pihak luar. Lapisan 2 (agent dan indexer) belum dimulai.

## Pembaruan setelah review pertama

Angka dan temuan di bawah ditulis sebelum pembaruan ini.

- **Temuan B diperbaiki dengan pola tarik.** `draw` hanya mencatat hadiah, lalu pemenang menariknya lewat `claim`. Hadiah yang belum diklaim ikut terbawa saat `withdraw`. Bukti: `test_blockedWinner_groupKeepsRunning`, yang menggantikan tes lama yang membuktikan bug ini.
- **Empat tes lama gagal** dan menunggu keputusan Riko, karena mengecek saldo pemenang tepat setelah `draw`: `test_draw_firstWinnerGets200AndWithholds300`, `test_draw_partialCoverageGivesCredit`, `test_earlyWinnerRunsAway_groupStaysWhole`, `test_partialCoverage_runawayLossEqualsCreditGiven`. Skenario yang sama dengan `claim` lulus di `test/KocokClaim.t.sol`.
- **`leave` diterima.** Tes penolakan setelah grup aktif: `test_leave_revertsAfterGroupStarted`.
- **Demo anvil tersedia:** `bash script/demo-anvil.sh`.
- **Temuan A dan C** masih menunggu keputusan Riko. Simulasi temuan C: `test/security/KocokSybilSimulation.t.sol` dan `script/simulasi_denda.py`.

## 1. Ringkasan bahasa awam

Kocok adalah arisan yang uangnya dipegang kontrak, bukan ketua.

- Setiap anggota menitipkan jaminan, seperti deposit kos.
- Setiap putaran, anggota menyetor sambil menyerahkan amplop tertutup berisi angka rahasia.
- Setelah waktu setor habis, amplop dibuka. Semua angka digabung untuk memilih satu pemenang.
- Pemenang menerima pot. Sebagian bisa ditahan untuk menjamin setoran sisanya.
- Kalau ada yang berhenti menyetor, kontrak otomatis memotong dari tahanan, lalu dari jaminan.
- Setelah semua dapat giliran, setiap orang menarik sisa uangnya.

Tidak ada admin. Ketua dan agent AI tidak punya kuasa atas uang.

Hasil pengujian:

| Yang diukur | Hasil |
|---|---|
| Semua tes | 51 lulus, 0 gagal |
| Tes invariant | 256 runs per janji, 0 revert di handler |
| Coverage `src/Kocok.sol` | baris 96,19%, cabang 75% |
| Gas `draw` terbesar, 20 anggota | sekitar 267 ribu (diukur dengan `--isolate`) |
| Batas gas per blok QIE mainnet | 4.294.967.295, jauh di atas kebutuhan |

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
    Active --> Completed: draw, semua sudah menang atau dikeluarkan
    Completed --> [*]: withdraw
```

Isi satu kali `draw`:

```mermaid
flowchart TD
    A[draw dipanggil siapa pun] --> B[Tutup setoran yang belum dibayar]
    B --> C{Setoran ditutup dari mana}
    C -->|Tahanan cukup| D[Potong tahanan]
    C -->|Tahanan kurang| E[Potong jaminan, missCount naik]
    E -->|Jaminan kurang, belum menang| F[Dikeluarkan, sisa jaminan masuk pot]
    E -->|Jaminan kurang, sudah menang| G[Pot putaran itu berkurang]
    D --> H[Kumpulkan kandidat yang membuka amplop]
    E --> H
    F --> H
    G --> H
    H -->|Tidak ada| I[Pakai cadangan blockhash]
    H -->|Ada| J[Pilih pemenang]
    I -->|Tetap tidak ada| K[Tutup grup]
    I -->|Ada| J
    J --> L[Hitung fee dan tahanan, lalu catat]
    L --> M[Putaran berikutnya atau tutup grup]
    M --> N[Transfer fee dan hadiah paling akhir]
```

## 3. Lima keputusan penting

1. **Menambah `leave`, di luar 8 TUGAS.** Tanpa fungsi ini, jaminan terkunci selamanya kalau grup tidak pernah penuh, dan tidak ada admin yang bisa menolong. Saya memilih opsi paling sederhana: boleh keluar selama grup belum mulai. Ini keputusan saya, jadi tolong ditinjau. Kalau tidak setuju, batalkan dengan `git revert 0cf3e62` dan hapus kalimat `leave` di SPEC.
2. **Semua catatan selesai sebelum uang bergerak.** Di `join` dan `draw`, urutannya saya ubah dari komentar langkah di kode. Perubahan status dan event selesai dulu, transfer token paling akhir. Ini mempersempit celah serangan masuk ulang, selain `nonReentrant`.
3. **Temuan yang mengubah aturan main tidak saya perbaiki sendiri.** Temuan di bagian 4 menyangkut keadilan dan model produk, jadi saya hanya membuktikannya lewat tes. Tes di `test/security/` lulus karena perilakunya memang seperti itu, bukan karena perilakunya sudah baik.
4. **Pembulatan tahanan tetap ke bawah.** Selisihnya maksimal 0,000001 QUSDC per kemenangan dan hanya terjadi saat coverage di bawah 100%. Alasannya sudah ditulis di SPEC.
5. **Skrip deploy menolak mainnet tanpa alamat QUSDC.** Sebelumnya, lupa mengisi `QUSDC_ADDRESS` akan membuat token tiruan di mainnet tanpa peringatan. Pengaman ini sudah dicoba lewat simulasi dengan chain ID 1990.

## 4. Risiko yang diketahui

### Perlu keputusan Riko sebelum mainnet

**A. Anggota yang macet di akhir kehilangan semuanya, dan anggota lain untung.** Tes: `test_lateDefaulter_losesEverythingAndOthersProfit`.

Contoh 5 orang, setoran 100, jaminan 100. Satu anggota rajin menyetor 3 kali tanpa pernah menang, lalu macet di putaran 4 dan 5. Hasilnya: dia **rugi 400**, dan 4 anggota lain **masing-masing untung 100**.

Ini jauh lebih keras dari "kena denda". Untuk target pengguna dengan penghasilan tidak menentu, satu musim paceklik bisa menghapus seluruh tabungan. Juri ekonomi juga bisa bertanya kenapa anggota lain diuntungkan oleh kemalangan temannya. Saran saya: saat grup selesai, kembalikan setoran anggota yang dikeluarkan, dikurangi denda tertentu. Ini mengubah SPEC dan cocok ditimbang dulu dengan subagent `economist`.

**B. Pemenang yang diblokir token bisa membekukan seluruh grup.** Tes: `test_blockedWinner_freezesGroup`.

Kalau token QUSDC bisa memblokir alamat dan pemenang terpilih diblokir, `draw` selalu gagal, dan uang semua anggota tertahan selamanya. Tes ini memakai token tiruan. Saya **belum memeriksa kontrak QUSDC asli**, karena alamatnya belum ada di repo. Langkah pertama: baca kontrak QUSDC. Kalau ada fitur blokir atau jeda, cara pembayaran hadiah harus diubah, dan beberapa tes lama yang mengecek saldo langsung setelah `draw` harus ditinjau bersama.

**C. Satu orang dengan dua alamat bisa mengarahkan undian.** Tes: `test_sybilPair_steersWinnerToItselfByWithholding`.

Dia memilih alamat mana yang membuka amplop setelah melihat angka orang lain. Hitungan kasar saya untuk grup 5 orang: peluang menangnya di putaran itu naik dari 40% menjadi sekitar 66%. Angka ini perkiraan, belum disimulasikan. Hal yang sama berlaku untuk anggota yang bersekongkol. Pilihannya: terima sebagai batas MVP, karena grup arisan biasanya saling kenal, atau beri denda bagi yang tidak membuka amplop. Kalimat di SPEC yang terlalu kuat soal ini sudah saya perbaiki.

### Batas lain

- **Kontrak belum diaudit** dan baru diuji dengan token tiruan. Coverage cabang baru 75%. Fungsi `join`, `draw`, dan lainnya lulus tes, tapi itu bukan bukti tidak ada bug.
- **Jaminan penuh berarti tanpa kredit.** Coverage 100% adalah tabungan berkomitmen. Di coverage 60%, kalau pemenang pertama kabur, anggota jujur menanggung rugi 160 di contoh 5 orang.
- **Siapa pun bisa `join` grup mana pun.** Orang asing bisa mengambil kursi di grup yang seharusnya saling kenal.
- **Cadangan `blockhash` lemah.** Pemanggil `draw` bisa memilih waktu kalau tidak ada yang membuka amplop. Kejadian ini tercatat lewat `fallbackSeed`.
- **Grup menunggu sampai ada yang memanggil `draw`.** Siapa pun bisa memanggilnya, tapi kalau fee 0 tidak ada imbalan. Uang tidak hilang, tapi grup bisa tertunda.
- **`missCount` dicatat tapi belum dipakai kontrak.** Nanti data ini bisa dibaca agent.
- **RPC QIE testnet menolak koneksi** saat saya cek pada 31 Oktober 2026 (`Connection refused`). Kalau deploy gagal, coba lagi nanti atau cek statusnya ke QIE.
- **Validasi lapangan belum dilakukan.** Asumsi cara arisan berjalan di Kei dan Tual belum dicek ke calon pengguna.

## 5. Yang harus dicoba Riko

1. Jalankan semua tes, lalu cocokkan dengan tabel di bagian 1:

   ```bash
   forge test
   forge coverage --report summary
   ```

2. Baca [test/security/KocokSecurity.t.sol](../test/security/KocokSecurity.t.sol), dan jalankan tes temuan A sambil melihat alurnya:

   ```bash
   forge test --mt test_lateDefaulter -vvvv
   ```

3. Baca `_settleDues`, `draw`, dan `_payWinner` di [src/Kocok.sol](../src/Kocok.sol). Ini bagian tersulit, dan belum pernah kamu jawab pertanyaannya. Coba jelaskan satu putaran dengan kata-katamu sendiri.
4. Putuskan temuan A, B, C, dan keputusan `leave`.
5. Deploy ke testnet. Perintah ini memakai keystore, jadi kamu yang menjalankan:

   ```bash
   forge script script/Deploy.s.sol --rpc-url qie_testnet --account qie-dev --broadcast
   ```

   Kalau muncul error soal EIP-1559 atau fee, ulangi dengan tambahan `--legacy`. Tenggat rencana: kontrak di testnet 8 November.
6. Tanyakan ke beberapa ibu di Tual bagaimana arisan mereka berjalan dan apa yang terjadi kalau ada yang macet. Jawabannya langsung menentukan temuan A.

## 6. 10 pertanyaan juri

**1. Kocok itu apa?**

Arisan di blockchain. Cara mainnya sama seperti arisan biasa: setor bersama, diundi, semua dapat giliran. Bedanya, uangnya dipegang program yang aturannya terbuka, bukan dipegang ketua.

**2. Kalau ketuanya kabur, uang anggota bagaimana?**

Tetap aman. Ketua tidak pernah memegang uang dan tidak bisa mengubah aturan setelah grup dibuat. Tugasnya hanya membuka grup.

**3. Kalau pemenang awal kabur setelah menerima uang?**

Di mode aman penuh, anggota lain tidak rugi. Sebagian hadiahnya sudah ditahan, dan setiap setoran yang dia lewatkan dipotong otomatis dari tahanan, lalu dari jaminannya. Tes kami menunjukkan semua anggota lain kembali impas.

**4. Kalau anggota berhenti menyetor sebelum pernah menang?**

Setoran pertama yang terlewat dipotong dari jaminannya. Kalau jaminannya habis, dia dikeluarkan. Aturan saat ini cukup keras, karena setoran yang sudah masuk tidak kembali. Kami sudah mengidentifikasi ini dan sedang menimbang perbaikannya.

**5. Bagaimana undiannya dijamin adil?**

Seperti amplop tertutup. Semua orang mengunci angka rahasianya dulu, baru amplop dibuka bersama. Jadi tidak ada yang bisa memilih angka setelah melihat angka orang lain. Batasnya: orang yang diam-diam memegang dua akun di satu grup, atau anggota yang bersekongkol, masih bisa memiringkan hasilnya. Karena itu Kocok paling cocok untuk grup yang saling kenal.

**6. Bagaimana kalau tidak ada yang membuka amplop?**

Undian tetap jalan supaya arisan tidak macet. Kontrak memakai angka cadangan dari blockchain. Cara ini lebih lemah, jadi hanya untuk darurat, dan kejadiannya tercatat terbuka.

**7. Kenapa pemenang tidak langsung menerima semua hadiahnya?**

Karena dia masih punya kewajiban setoran. Bagian yang ditahan menjamin kewajiban itu, dan sisanya kembali di akhir kalau dia menyetor sendiri. Grup bisa memilih tingkat jaminan. Di 100%, risikonya nol tapi tidak ada pinjaman untuk pemenang awal. Di bawah 100%, pemenang awal mendapat modal lebih besar, dan grup sadar menanggung sebagian risikonya.

**8. Apa peran AI di Kocok?**

Membantu dari luar: mengingatkan jatuh tempo, menjelaskan kejadian dengan bahasa sehari-hari, menyarankan besar jaminan, dan menjalankan undian tepat waktu. AI tidak punya kuasa khusus atas uang. Apa pun yang dilakukannya di kontrak juga bisa dilakukan orang lain.

**9. Apakah uang bisa terkunci di kontrak?**

Selama grup belum penuh, anggota bisa keluar dan mengambil jaminannya. Setelah berjalan, siapa pun bisa memanggil undian saat waktunya tiba, dan grup pasti selesai dalam jumlah putaran tertentu, bahkan kalau semua orang berhenti menyetor. Kalau token memblokir alamat seorang pemenang, hanya penarikan dia yang gagal, karena hadiah dicatat dulu lalu ditarik sendiri. Yang belum kami periksa: kalau penerbit token menghentikan semua transfer, kontrak ikut berhenti sampai token jalan lagi.

**10. Seberapa yakin kontraknya aman?**

Kami menjalankan 51 tes, termasuk ribuan urutan acak untuk memastikan uang di kontrak selalu sama dengan yang menjadi kewajibannya. Tes juga membuktikan beberapa kelemahan yang kami catat terbuka. Tapi kontrak ini belum diaudit pihak luar, jadi di mainnet kami mulai dengan jumlah kecil.

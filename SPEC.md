# Spesifikasi Kontrak Kocok (MVP)

Arisan on-chain dengan dua mekanisme inti: **jaminan berjalan** dan **kocok bareng**. Uang dipegang kontrak, tidak ada admin, dan agent AI tidak punya kuasa khusus di kontrak.

## Peran

| Peran | Yang bisa dilakukan |
|---|---|
| Ketua | Membuat grup (`createGroup`). Tidak otomatis jadi anggota, harus `join` juga. |
| Anggota | `join`, `leave`, `contribute`, `reveal`, `claim`, `withdraw`. |
| Keeper (biasanya agent) | Memanggil `draw` setelah waktunya, dibayar fee maksimal 2% dari pot. Siapa pun boleh memanggil `draw`, jadi agent tidak punya kuasa yang tidak dimiliki orang lain. |

Kecerdasan agent ada di luar kontrak: menyarankan besar jaminan dari riwayat on-chain, mengingatkan jatuh tempo, menjelaskan kejadian dalam bahasa sehari-hari, dan memanggil `draw` tepat waktu.

## Model ancaman MVP

Kontrak dinilai terhadap daftar ini. Temuan di luar daftar "dilindungi" dicatat, tapi tidak menahan rilis.

**Dilindungi:**

| Pelaku | Artinya |
|---|---|
| Satu anggota curang | Berhenti menyetor, kabur setelah menang, menahan amplop, atau memilih waktu transaksi. Di coverage 100% anggota tertib tidak rugi lebih dari fee. Di bawah 100% kerugian dibatasi kredit yang dipilih grup sendiri. |
| Ketua curang lewat parameter | Ketua hanya bisa memilih parameter dalam batas kontrak: fase minimal dari deploy, coverage minimal dari tabel, dan fee maksimal 2%. Semua parameter terlihat sebelum orang bergabung. |
| Pemanggil `draw` | Tidak bisa mengubah pemenang selama ada yang membuka amplop, dan hanya menerima fee. |
| Orang luar | Tidak bisa mengambil uang grup, tidak bisa menyalin komitmen, dan tidak bisa menyentuh grup lain. |

Satu orang dengan **dua alamat** diperlakukan sebagai satu anggota curang. Ia masih bisa mengarahkan giliran, tapi menurut model tidak untung uang di coverage minimal tabel.

**Risiko terbuka:**

- **Satu orang dengan tiga alamat atau lebih**, termasuk beberapa anggota yang bersekongkol. Di grup kecil dengan coverage di bawah 100%, cara ini masih bisa untung (lihat tabel coverage). Solusi jangka panjangnya verifikasi QIE ID.
- **Admin QUSDC** bisa memberi seseorang kuasa mencetak token dan membakar token dari alamat mana pun, termasuk saldo Kocok (lihat bagian Token). Karena itu mainnet hanya dipakai dengan jumlah kecil.

- **Dua alamat saat anggota jujur banyak yang lupa membuka.** Kalau anggota jujur yang lupa lebih banyak dari anggota jujur yang membuka, penyerang dua alamat bisa memilih membuka satu atau dua alamatnya tanpa denda, karena denda batal. Peluangnya mengarahkan giliran naik (contoh 5 orang: dari 2/3 ke sekitar 11/12). Yang didapat hanya giliran awal, dan untung uangnya dibatasi kredit. Model tabel coverage menganggap semua anggota jujur membuka, jadi kasus ini belum masuk tabel.
- **Anggota terakhir memilih membuka amplop atau tidak.** Rahasia yang sudah dibuka terlihat publik (calldata `reveal`
  dan `g.seed`), jadi calon yang membuka paling akhir bisa menghitung dua hasil sebelum memutuskan: kalau ia membuka,
  pemenang diundi di antara semua yang membuka termasuk dirinya; kalau tidak, di antara yang lain saja. Di coverage
  100% menahan amplop tidak didenda (`_fineNonRevealers` langsung kembali), jadi pilihan ini gratis. **Uang tidak bisa
  diambil**, dan **ia tidak bisa memenangkan dirinya sendiri**: kalau menahan, ia tidak ikut undian; kalau membuka,
  peluangnya tetap 1/n. Yang bisa ia lakukan hanya memilih siapa orang lain yang menang. Dampak per putaran, kalau n calon
  semuanya menyetor dan ia yang terakhir membuka (dengan 2 calon tidak ada pilihan):

  | Calon (n) | Peluang ia bisa memindahkan pemenang, (n-2)/n | Peluang teman menang: normal ke dibantu | Peluang lawan menang: normal ke dihalangi |
  |---|---|---|---|
  | 3 | 1/3 | 33% ke 50% | 33% ke 17% |
  | 5 | 3/5 | 20% ke 35% | 20% ke 5% |
  | 10 | 4/5 | 10% ke 19% | 10% ke 1% |

  Penanganan tanpa mengubah kontrak: sesudah kocok, aplikasi dan bot menyebut siapa yang menyerahkan amplop tapi tidak
  membukanya di putaran itu (dari event `Contributed` dan `Revealed`), dan pengingat mendorong semua anggota membuka lebih
  awal. Coverage di bawah 100% membuat menahan amplop didenda, tapi membawa risiko kredit, jadi tidak disarankan untuk
  pengguna sasaran.
- **Batas fase mainnet hanya di skrip deploy.** Bytecode yang sama bisa di-deploy dengan fase 1 detik. Batas 24 jam dan 12 jam hanya berlaku untuk alamat resmi Kocok, jadi frontend hanya mengenali alamat resmi dan menampilkan `MIN_PERIOD` dan `MIN_REVEAL_WINDOW`.

Hal lain yang diterima apa adanya ada di bagian "Hal yang diterima apa adanya".

## Siklus grup

1. **Open:** grup dibuat, anggota bergabung dan mengunci jaminan `g` (minimal `minCollateral`, yang minimal sama dengan satu setoran `c`). Tiap anggota boleh mengunci lebih dari minimal. Selama grup belum penuh, anggota boleh keluar lewat `leave` dan jaminannya kembali utuh, supaya uang tidak terkunci kalau grup tidak pernah penuh.
2. **Active:** saat anggota penuh, putaran 1 dimulai. Setiap putaran punya dua fase:
   - **Fase setor** sampai `contributeDeadline`: anggota membayar `c`. Yang belum menang wajib menyertakan komitmen angka rahasia.
   - **Fase buka** sampai `revealDeadline`: yang belum menang membuka angka rahasianya.
   - Setelah `revealDeadline`, siapa pun memanggil `draw`.

   Batas lama fase, diperiksa di `createGroup`: fase setor minimal `MIN_PERIOD` dan fase buka minimal `MIN_REVEAL_WINDOW`, keduanya ditetapkan sekali saat deploy dan tidak bisa diubah. Batas atas tiap fase 90 hari.

   | Jaringan | Fase setor minimal | Fase buka minimal |
   |---|---|---|
   | anvil dan testnet | 1 jam | 30 menit |
   | mainnet | 24 jam | 12 jam |

   `script/Deploy.s.sol` menolak deploy mainnet dengan nilai lebih kecil. Dengan batas mainnet, tidak ada undian selama anggota tidur satu malam (`test_review_minPhases_wholeCycleDuringSleep_fullCoverage`). Dengan batas testnet, seluruh grup 5 orang bisa selesai dalam 4,5 jam, jadi batas testnet hanya untuk uji dan demo.

   Fase buka 12 jam berarti anggota yang hanya membuka aplikasi sekali sehari bisa terlewat. **Frontend wajib memakai default beberapa hari, memberi peringatan kalau fase di bawah 24 jam, dan menampilkan durasi total grup.** Durasi total bisa sangat panjang: grup 20 orang dengan fase terpanjang berjalan sekitar 10 tahun (20 putaran x 180 hari). `getGroup` tidak mengembalikan lama fase, jadi frontend membacanya dari event `GroupCreated`.
3. **Completed:** semua anggota aktif sudah menang. Utang antaranggota dilunasi, lalu anggota mengambil sisa jaminan, tahanan, dan hadiah lewat `withdraw`.

## Jaminan berjalan dan coverage

Ketua menentukan `coverageBps` saat membuat grup, antara batas minimal untuk ukuran grup itu (`minCoverageBps`) dan 100%. Angka ini terlihat oleh setiap orang sebelum bergabung, jadi semua anggota menyetujui tingkat risikonya.

**Default yang direkomendasikan: coverage 100%.** Di coverage ini pemenang tidak mendapat kredit dalam keadaan normal, jadi memegang banyak alamat tidak memberi untung uang, dan tidak ada denda membuka amplop.

Saat anggota menang dan setelah itu masih ada `R` putaran yang harus ia bayar:

```
bagian dijamin = coverage x R x c
H = max(0, bagian dijamin - g)
bisa diklaim = pot - fee - H
```

Hadiah tidak dikirim saat `draw`. Kontrak mencatatnya, lalu pemenang menariknya sendiri lewat `claim` kapan saja. Kalau token memblokir alamat pemenang, hanya penarikan dia yang gagal dan grup tetap berjalan. Hadiah yang belum diklaim ikut terbawa saat `withdraw`.

`H` ditahan kontrak dan **dipakai otomatis untuk membayar setoran berikutnya** kalau ia tidak menyetor sendiri. Kalau `H` habis, kekurangannya diambil dari jaminan `g`. Sisa `H` dan `g` dikembalikan di akhir.

Arti coverage, dengan contoh 5 orang, setoran 100, jaminan 100, menang putaran 1 (R = 4):

| Coverage | H | Bisa diklaim | Sudah keluar | Kredit bersih | Risiko anggota lain |
|---|---|---|---|---|---|
| 100% | 300 | 200 | 200 | 0 | 0 |
| 70% | 180 | 320 | 200 | 120 | maksimal 120 |

Catatan: fee diabaikan (fee 0) supaya angkanya mudah dibaca.

- **Coverage 100%** adalah tabungan berkomitmen yang aman. Pemenang awal hanya menerima kembali uangnya sendiri, tanpa kredit. Secara umum, arus kas bersih pemenang saat menang adalah `-fee` di putaran berapa pun.
- **Coverage di bawah 100%** memberi pemenang awal kredit sebesar `(100% - coverage) x R x c`. Kalau ia kabur, kerugian itu jatuh pada pemenang-pemenang terakhir lewat pot yang mengecil. Tes `test_partialCoverage_runawayLossEqualsCreditGiven` menunjukkan kerugiannya persis sebesar kredit kalau satu pemenang kabur.

**Batas kerugian, di luar fee.** Anggota yang selalu menyetor dan selalu membuka amplop tidak rugi lebih dari total kredit semua anggota yang berhenti menyetor, dengan kredit = `R x c - H - g` saat menang. Batas ini memakai total, jadi kalau beberapa orang kabur, satu pemenang terakhir bisa menanggung lebih dari kredit satu orang. Anggota jujur yang lupa membuka amplop bisa rugi lebih besar, tapi tidak lebih dari batas tadi ditambah dendanya sendiri. Batas ini diperiksa dengan tes fuzz di `test/security/KocokCreditLoss.t.sol` (1.000 skenario per tes di 3 seed, dengan pemenang yang menarik hadiahnya secepat mungkin), jadi ini hasil uji, bukan bukti matematis. Karena utang yang tidak tertagih dibagi sebanding piutang, kerugian bisa jatuh pada anggota yang menanggung pot kecil, bukan hanya pemenang terakhir.

Batas coverage minimal per ukuran grup dihitung oleh `script/simulasi_denda.py --tabel`, supaya memegang dua alamat tidak menguntungkan pada denda membuka amplop sebesar 1 setoran. Tabel ini dihitung ulang setelah seed berganti ke XOR (`--xor`), dan sekali lagi setelah aturan denda batal untuk pembuka yang lebih sedikit masuk ke model. Hasilnya tidak berubah. **Untuk tiga alamat tabel ini sengaja tidak cukup, dan dicatat sebagai risiko terbuka:** model tabel menghitung denda penuh, padahal sebagian denda kembali ke alamat penyerang yang belum menang. Di grup 5 orang coverage impasnya sekitar 75,76%, bukan 64% (hasil model, dikunci di tes `test_openRisk_table_threeAddresses_*`):

| Anggota | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Minimal (%) | 50 | 58 | 64 | 69 | 73 | 76 | 79 | 81 | 83 | 84 | 85 | 86 | 87 | 88 | 89 | 89 | 90 | 91 |

Pembulatan: `bagian dijamin` dihitung dengan mengalikan semuanya dulu, lalu membagi `BPS` di akhir, sehingga hasilnya dibulatkan ke bawah paling banyak 1 satuan terkecil (0,000001 QUSDC) per kemenangan. Arah ini sedikit menguntungkan pemenang dan merupakan keputusan sadar: selisihnya bisa diabaikan, dan hanya terjadi saat coverage di bawah 100%, ketika grup memang sudah menanggung risiko kredit. Dengan coverage 100%, `R x c x 10_000 / 10_000` selalu habis dibagi, jadi janji `H + g >= R x c` tetap berlaku persis.

Roadmap (di luar MVP): coverage per anggota berdasarkan riwayat. Anggota baru mulai dari 100%, lalu agent mengusulkan coverage lebih rendah, artinya kredit lebih besar, setelah ia menyelesaikan siklus tanpa telat.

## Kocok bareng

1. Saat menyetor, anggota yang belum menang mengirim `commitment = keccak256(secret, alamat, groupId, round)`.
2. Di fase buka, ia mengirim `secret`. Kontrak menggabungkan semua rahasia jadi `seed` dengan XOR: `seed ^= keccak256(secret, alamat)`. Hasilnya tidak bergantung pada urutan buka, dan alamat di dalam hash mencegah dua rahasia yang sama saling menghapus.
3. Pemenang = `kandidat[keccak256(seed) % jumlahKandidat]`. Seed di-hash sekali lagi supaya bit rendahnya tidak bisa disiapkan lewat percobaan hash sebelum menyetor. Kandidat hanya yang sudah membuka angkanya.

Sifat penting: yang tidak membuka angka tidak ikut diundi, dan urutan buka tidak mengubah hasil. Jadi kalau satu orang hanya memegang satu alamat, menahan angka atau menunggu transaksi orang lain tidak bisa menaikkan peluang dirinya menang. Paling jauh hanya mengubah siapa orang lain yang menang.

Batas MVP yang diakui: orang yang memegang dua alamat atau lebih di grup yang sama, atau beberapa anggota yang bersekongkol, bisa memilih alamat mana yang membuka angka dan mengarahkan undian ke pihaknya sendiri. Ini dibuktikan oleh tes `test_sybilPair_steersWinnerToItselfByWithholding`. Peluang menang dua alamat di grup 5 orang naik dari 40% ke sekitar 66% (`test/security/KocokSybilSimulation.t.sol`, angka sesudah XOR). Sebelum seed di-hash sekali lagi, penyiapan rahasia lewat percobaan hash menaikkan peluang itu ke sekitar 70%. Sekarang tidak lagi (`test_review_xorGrinding_raisesWinRate_5members`: 66,9%). Solusi jangka panjangnya verifikasi QIE ID.

**Denda tidak membuka amplop.** Hanya di grup dengan coverage di bawah 100%, anggota yang menyerahkan amplop tapi tidak membukanya didenda 1 setoran. Denda diambil dari jaminan, dan kekurangannya menjadi utang yang ditagih saat grup selesai, supaya menghabiskan jaminan lebih dulu tidak membuat denda gratis. Denda dibagi ke anggota lain yang tidak didenda, kecuali pemenang putaran itu, supaya penyerang tidak mendapat kembali denda alamat keduanya. **Denda batal untuk semua orang kalau jumlah yang membuka lebih sedikit dari jumlah yang menahan**, di putaran berapa pun. Jadi kalau banyak anggota lupa sekaligus, dendanya tidak bisa dipanen satu orang lewat alamat lain. Ini diuji di `test_review_twoOpeners_collectAllFinesInRoundOne`, `test_review_nonCommitterAddress_collectsAllFines`, dan `test_review_soleOpener_afterRoundOne_priorWinnerTakesAllFines`. Denda juga batal kalau tidak ada penerima. Kalau yang membuka sama banyak atau lebih banyak, denda tetap ditagih, dan alamat lain milik penyerang yang tidak didenda ikut menerima bagiannya. Itu bagian dari risiko tiga alamat. Pembatalan tidak memancarkan event `RevealFined`. Karena anggota jujur yang lupa juga kena, agent wajib mengingatkan anggota untuk membuka amplop.

Komitmen mengikat alamat pemiliknya, jadi tidak bisa disalin orang lain.

Kalau tidak ada satu pun yang membuka angka, kontrak memakai `blockhash` sebagai cadangan. Cadangan ini lemah dan bisa dipengaruhi pemanggil `draw`, jadi hanya dipakai dalam keadaan darurat dan ditandai di event `Drawn` (`fallbackSeed = true`).

## Gagal bayar

Saat `draw`, setiap anggota yang belum membayar putaran ini ditutup dengan urutan:

1. Dari tahanan `H` (normal untuk pemenang, tidak dihitung telat).
2. Dari jaminan `g` (dihitung telat, `missCount` naik).
3. Kalau jaminan tidak cukup dan anggota **belum menang**: ia masuk **antrean terakhir**, selama antrean belum penuh.
4. Kalau antrean sudah penuh, ia dikeluarkan (`expelled`), sisa jaminannya masuk pot, dan ia tidak bisa menang lagi.

### Antrean terakhir

Batas antrean adalah `size / 2` anggota, dibulatkan ke bawah. Anggota yang antre:

- tidak dikeluarkan, tapi tidak ikut undian, tidak ikut cadangan `blockhash`, dan tidak ikut mengocok,
- menang otomatis setelah semua anggota lain menang, yang lebih dulu antre menang lebih dulu,
- boleh menyetor lagi supaya utangnya tidak bertambah, tapi tetap di antrean,
- hadiahnya baru bisa ditarik setelah grup selesai.

Setoran yang ia lewatkan membuat pot pemenang putaran itu menyusut, jadi dicatat sebagai utangnya kepada pemenang tersebut. Saat grup selesai, utang dan piutang orang yang sama saling menghapus, lalu pemilik piutang dibayar dari dana yang berutang.

**Denda antrean: 10% setoran per putaran yang tidak disetor (`MISS_FINE_BPS`).** Angka ini **asumsi yang akan divalidasi ke pengguna**, bukan hasil data lapangan. Denda hanya ditagih dari anggota yang pernah masuk antrean, tetapi yang dihitung adalah **semua** putaran yang tidak ia setor sejak awal (`missCount`), termasuk putaran yang ditutup jaminan sebelum ia masuk antrean dan putaran gilirannya sendiri, karena `_settleDues` berjalan sebelum `_pickWinner`. Contoh grup 3 di testnet: anggota yang tidak pernah setor di 3 putaran membayar 3 x 10% = 30% setoran. Denda ditagih paling akhir, tidak melebihi sisa dananya, dan dibagi sebanding piutang ke anggota yang menanggung. Kalau tidak ada yang menanggung, denda dibagi rata ke anggota yang tidak antre dan tidak dikeluarkan. Anggota yang tidak pernah masuk antrean tidak didenda, walau pernah ditutup jaminan.

Contoh 5 orang, setoran 100, jaminan 100, coverage 100%, fee 0:

| Kejadian | Yang macet | Anggota lain |
|---|---|---|
| A menyetor 3 kali, macet di putaran 4 dan 5 | A rugi 20 | masing-masing untung 5 |
| A menyetor 1 kali, lalu macet | A rugi 40 | dua pemenang yang menanggung masing-masing untung 20 |
| A dan B menyetor 1 kali, lalu macet | A rugi sekitar 6,67, B rugi 40 | E yang menanggung paling banyak untung sekitar 46,67 |

Batas yang diakui:

- **Dengan coverage 100%, piutang tertutup dan anggota yang selalu tertib tidak rugi lebih dari fee saat ia menang**, berapa pun yang macet. Tidak ada syarat jumlah macet yang ditemukan. Ini hasil uji di `test/security/KocokHonestLoss.t.sol` (1.000 skenario per tes di 3 seed), bukan bukti matematis, dan skenarionya memakai jaminan minimal.
- **Dengan coverage di bawah 100%, piutang bisa tidak tertagih penuh** kalau pemenang menarik kreditnya lalu kabur. Tes `test_queuePartial_claimedCreditLeavesDebtUncovered` menunjukkan 120 tidak tertagih di grup 5 orang dengan coverage 70%, persis sebesar kredit yang dibawa kabur. Batas antrean tidak memperbaikinya. Sisa yang tidak tertagih dihapus dan dicatat di `getUncoveredDebt`.
- **Tahanan bisa terpotong saat pot kecil** (`if (h > payout)`), yaitu kalau banyak orang berhenti. Setoran pemenang yang tidak tertutup tahanan dan jaminan dicatat sebagai utang, dipotong dari piutangnya sendiri saat grup selesai, dan hadiahnya terkunci selama ia berutang.
- **Pemenang menunggu.** Pemenang di putaran yang potnya menyusut baru menerima sisanya saat grup selesai.
- Anggota yang melewati batas antrean tetap kehilangan uangnya menurut aturan lama, dan pot putaran berikutnya mengecil sebesar `c` per putaran. Mitigasinya: agent menyarankan jaminan lebih besar untuk anggota berisiko.

## Token

Kontrak hanya memakai satu token, yang ditetapkan saat deploy. `join` dan `contribute` memeriksa saldo sebelum dan sesudah transfer, dan menolak dengan `TransferShortfall` kalau yang masuk kurang dari jumlah yang dicatat. Jadi token yang memotong biaya transfer tidak bisa membuat satu grup memakai uang grup lain. Cek ini hanya di uang masuk, jadi token yang memotong saldo Kocok saat uang keluar tidak tertangkap. QUSDC tidak begitu.

Hasil pemeriksaan baca saja QUSDC mainnet `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`: sumber terverifikasi, bukan proxy, 6 desimal, tanpa biaya transfer, tanpa jeda, tanpa daftar hitam.

**Risiko terbuka: admin QUSDC.** Pemegang `VAULT_ROLE` QUSDC bisa mencetak token dan membakar token dari alamat mana pun tanpa izin, termasuk dari kontrak Kocok. Saat diperiksa, peran itu hanya dipegang QUSDVault (`0xdc20f1fee9e03184ddabcce96f01e3c570e43d45`), yang kodenya tidak bisa membakar token orang lain. Tetapi admin QUSDC adalah satu dompet biasa (`0xe1acec6312eb701d4a14de700ccec8dee17a8d28`) yang bisa memberikan peran itu ke siapa pun. Kalau saldo Kocok dibakar, saldo jadi lebih kecil dari kewajiban dan sebagian penarikan gagal. Kontrak Kocok tidak bisa menutup risiko ini, jadi mainnet hanya dipakai dengan jumlah kecil, dan perannya diperiksa ulang sebelum deploy. Cadangan WUSDC di balik QUSDC belum diperiksa.

Karena cek saldo hanya di uang masuk, kontrak ini hanya cocok untuk token seperti QUSDC. Perilaku token yang memotong saat uang keluar dikunci di `test_openRisk_outboundDebitToken_passesPullThenInsolvent`.

## Hal yang diterima apa adanya

- **`join` terbuka untuk siapa pun.** Orang asing bisa mengisi kursi terakhir sebelum transaksi `leave` seorang anggota masuk. Grup langsung aktif, `leave` ditolak, dan anggota itu terbawa satu siklus. Uangnya tidak hilang karena ini, tapi terkunci sampai grup selesai. Ditutup di tes `test_audit_strangerFillsLastSeat_blocksVictimLeave` sebagai perilaku yang disadari, bukan sebagai perbaikan.
- **Token yang dikirim langsung ke kontrak tidak bisa diambil kembali.** Tidak ada fungsi untuk menariknya, dan tidak ada yang berhak atasnya. Rugi hanya untuk pengirim, tidak untuk anggota. Karena itu janji kontrak adalah saldo paling sedikit sebesar kewajiban, bukan selalu sama persis.

## Janji yang diuji (test/KocokInvariant.t.sol)

Tes invariant dijalankan dua kali: untuk grup coverage 100% dan grup coverage 69%.

1. Saldo token kontrak selalu lebih besar atau sama dengan total kewajibannya (`groupLiabilities`), jadi saldo ≥ kewajiban. Kontrak tidak pernah membayar lebih dari kas. Skenario invariant tidak mengirim token langsung, jadi di sana keduanya sama persis.
2. Dengan coverage 100%, setiap pemenang yang tidak antre punya `H + g` yang cukup untuk semua sisa setorannya, kecuali saat tahanannya terpotong karena pot kecil. Kekurangan itu dan setoran pemenang yang antre dicatat sebagai utang (`owedRounds` mengembalikan 0 untuk yang antre). Dengan coverage di bawah 100%, janji ini sengaja tidak berlaku, karena selisihnya adalah kredit.
3. Hitungan anggota yang belum menang selalu konsisten, dan tidak ada yang menang dua kali.
4. Saat grup Completed, tidak ada utang atau piutang tersisa (`test/KocokQueueInvariant.t.sol`).

## Di luar MVP

Mode lelang, verifikasi QIE ID (solusi jangka panjang untuk satu orang dengan banyak alamat), nama `.qie`, dan pemutaran dana untuk imbal hasil sengaja tidak dibuat dulu.

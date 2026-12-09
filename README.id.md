# Kocok

README utama (bahasa Inggris): [README.md](README.md). File ini panduan kerja berbahasa Indonesia.

Arisan on-chain dengan jaminan berjalan dan kocok bareng. Uang dipegang kontrak, bukan ketua.

Aturan lengkapnya ada di [SPEC.md](SPEC.md).

## Sumber keacakan undian

Tanpa oracle: anggota yang belum menang membuat angka acaknya bersama (`src/Kocok.sol`).

1. **Segel.** Bersama setoran, tiap anggota mengirim `keccak256(rahasia, alamatnya, groupId, round)` (`contribute`).
   Aplikasi membuat rahasia dari hash tanda tangan EIP-712 dompet anggota atas grup, putaran, dan batas setor
   (`frontend/src/logika/amplop.ts`), jadi dompet yang sama bisa membuatnya ulang dan orang lain tidak tahu lebih dulu.
2. **Buka.** Sesudah batas setor, anggota mengirim rahasianya (`reveal`). Kontrak menolak kalau hash-nya tidak sama
   dengan komitmen yang disegel, lalu mencampurnya: `seed ^= keccak256(rahasia, alamat)`. Urutan buka tidak berpengaruh.
3. **Pilih.** `draw` hanya mendaftar anggota yang membuka di putaran ini, lalu memilih `kandidat[keccak256(seed) % jumlah]`.
4. **Cadangan.** Hanya kalau tidak ada calon yang membuka, seed = `keccak256(blockhash(block.number - 1), groupId, round)`.
   Di QIE `blockhash` bernilai 0 di dalam transaksi (diukur dengan kontrak uji `UjiBlockhash` yang terverifikasi, lihat
   tabel alamat resmi di bawah dan [docs/bukti-blockhash.md](docs/bukti-blockhash.md)), jadi hasilnya bisa dihitung
   siapa pun sebelumnya. Event `Drawn` menandainya dengan `fallbackSeed = true`.

**Batasan.** Rahasia yang sudah dibuka terlihat publik, jadi anggota terakhir yang membuka bisa menghitung dua hasil lalu
memilih tidak membuka. Itu hanya mengubah siapa orang *lain* yang menang; ia tidak bisa memenangkan dirinya atau
mengambil uang. Satu orang dengan dua dompet bisa memakai pilihan yang sama untuk mengarahkan giliran ke dompet lainnya.
Pembatasnya: di coverage 100% (disarankan) giliran awal tidak memberi uang lebih; di bawah 100%, amplop yang tidak dibuka
didenda 1 setoran dan coverage minimal per ukuran grup diatur supaya dua dompet tidak untung. Tiga dompet atau lebih
masih bisa, dan itu risiko terbuka. Rinciannya di [SPEC.md](SPEC.md#kocok-bareng).

## Keadaan sekarang

Dibaca dari chain 9 Desember 2026 (blok QIE Mainnet 12472278).

- **Hasil hackathon:** Kocok tidak mendapat hadiah di QIE Mainnet Hackathon 3.0 (diumumkan 8 Desember 2026).
- **Grup 1 mainnet selesai satu siklus penuh.** Putaran 3 dikocok 2 Desember 2026 pukul 19.11.36 WIB
  ([draw](https://mainnet.qie.digital/tx/0x7427ba60bfa40309e29f80538f315d540bb1a6dee5edaaf840b282d831ae4c18), blok
  12314574), dan ketiga anggota menarik semua uangnya malam itu juga. Saldo QUSDC kontrak Kocok 0. Rinciannya di
  [docs/mainnet.md](docs/mainnet.md#bukti-grup-dari-chain).
- **Semua dompet anggota milik pengembang**, dan dompet deploy mengirim QIE untuk gas ke dompet-dompet itu. Ini uji,
  bukan pilot dengan pengguna nyata.
- **Dua kocok terlambat, penyebabnya sama.** Putaran 2 terlambat 3 jam 28 menit, putaran 3 terlambat 34 jam 14 menit
  (batas buka 1 Desember 08.57.41 WIB, kocok 2 Desember 19.11.36 WIB). Keeper berjalan di laptop pengembang, laptopnya
  mati saat batas buka lewat, dan `draw` baru dipanggil saat keeper menyala lagi. Siapa pun boleh memanggil `draw`, tapi
  tidak ada yang melakukannya. Uang tidak hilang, tapi ini contoh nyata keterbatasan keeper yang tidak menyala 24 jam.
- Kontrak belum diaudit pihak independen.

Feedback juri dan tindak lanjutnya:

| Feedback | Status |
|---|---|
| "The second contract is not source-verified. Verify it." | Sudah, 9 Desember 2026. Kontrak lain yang dibuat dompet deploy di mainnet hanya `UjiBlockhash` ([`0x062435F387d5F238d243fc9d990FdeeF4e987E6B`](https://mainnet.qie.digital/address/0x062435F387d5F238d243fc9d990FdeeF4e987E6B)), kontrak uji `blockhash`, sekarang terverifikasi dari [script/UjiBlockhash.sol](script/UjiBlockhash.sol). Dua kontrak testnet yang belum terverifikasi (MockQUSDC dan UjiBlockhash) juga sudah. |
| "Activity came from wallets funded by the deployer. Run a real group through a full cycle." | Belum. Grup 1 sudah satu siklus penuh, tapi hanya dengan dompet pengembang. |
| "Explain the source of randomness for the draw." | Sudah: bagian [Sumber keacakan undian](#sumber-keacakan-undian) di atas. |

## 1. Setup (Git Bash di Windows)

Kamu sudah punya Foundry dari proyek sebelumnya. Kalau versinya lama, perbarui dulu:

```bash
foundryup
```

Buat repo baru, lalu salin isi folder ini ke dalamnya:

```bash
mkdir kocok && cd kocok
git init
# salin semua file dari zip ke folder ini
forge install foundry-rs/forge-std OpenZeppelin/openzeppelin-contracts@v5.1.0
forge build
```

Commit pertama:

```bash
git add .
git commit -m "chore: kerangka kontrak, tes, dan spesifikasi"
```

## 2. Cara kerja tugas

Buka `src/Kocok.sol`. Fungsi bertanda **TUGAS** masih kosong dan berisi langkah-langkah di komentarnya. Kerjakan berurutan:

| Tugas | Fungsi | Tingkat | Perintah tes |
|---|---|---|---|
| 1 (revisi) | `computeWithholding` | mudah | `forge test --mt computeWithholding` |
| 2 | `createGroup` | mudah | `forge test --mt createGroup` |
| 3 | `join` | sedang | `forge test --mt join` |
| 4 | `contribute` | sedang | `forge test --mt contribute` |
| 5 | `reveal` | sedang | `forge test --mt reveal` |
| 6 | `_settleDues` | sulit | belum bisa dites sendiri, dites bersama tugas 7 |
| 7 | `draw` | paling sulit | `forge test --mt "draw\|earlyWinner\|preWinDefaulter\|fullCycle"` |
| 8 | `withdraw` | mudah | `forge test --mt withdraw` |

Setelah semua tugas selesai:

```bash
forge test            # semua tes, termasuk invariant
forge coverage        # cek baris yang belum tercakup tes
```

Aturan main:

- **Satu tugas, satu commit.** Contoh: `git commit -m "feat: computeWithholding"`.
- **Jangan ubah file tes** supaya tesnya lulus. Kalau menurutmu tesnya salah, tanya dulu.
- **Jangan salin kode** dari BanSOSChain, Papan Sayembara, atau TronicLens. Aturan QIE melarang kode daur ulang dari hackathon lain.
- Tes untuk tugas yang belum dikerjakan akan gagal dengan pesan `TUGAS n belum diisi`. Itu normal.

Uji berat dengan 1.000 runs dan depth 50, sekitar 20 menit per seed di laptop 4 GB. Jalankan dengan beberapa seed berbeda, dan jangan buka banyak aplikasi lain:

```bash
FOUNDRY_PROFILE=stress forge test --fuzz-seed 1
FOUNDRY_PROFILE=stress forge test --fuzz-seed 20261101
FOUNDRY_PROFILE=stress forge test --fuzz-seed 3735928559
```

Foundry menyimpan urutan yang pernah gagal di `cache/invariant/failures`, lalu mengulangnya di run berikutnya. Jumlah runs diatur hanya di `foundry.toml`. Jangan menambah komentar `forge-config` di tes, karena komentar itu mengalahkan profil.

Setelah satu tugas hijau, coba jelaskan dengan kata-katamu sendiri kenapa kodenya benar. Itu latihan untuk sesi tanya jawab juri.

## 3. Tahap 0: tes deploy ke QIE testnet

Langkah ini bisa dilakukan **sekarang**, sebelum tugas apa pun selesai. Tujuannya hanya memastikan Foundry bisa deploy ke QIE.

1. Buat wallet baru khusus developer. **Jangan pakai wallet utamamu.**
2. Ambil QIE testnet dari faucet: https://www.qie.digital/faucet
3. Simpan private key ke keystore terenkripsi Foundry, jangan ke file `.env`:

   ```bash
   cast wallet import qie-dev --interactive
   ```

4. Deploy token tiruan dan Kocok:

   ```bash
   forge script script/Deploy.s.sol --rpc-url qie_testnet --account qie-dev --broadcast
   ```

   Kalau muncul error soal EIP-1559 atau fee, ulangi dengan tambahan `--legacy`.

5. Catat alamat `MockQUSDC` dan `Kocok` yang tercetak, lalu cek di explorer testnet: https://testnet.qie.digital

   Di testnet, fase setor minimal 1 jam dan fase buka minimal 30 menit, supaya demo cepat. Nilainya bisa diganti dengan variabel `MIN_PERIOD` dan `MIN_REVEAL_WINDOW` (dalam detik).

Info jaringan:

| Jaringan | RPC | Chain ID |
|---|---|---|
| QIE testnet | https://rpc1testnet.qie.digital | 1983 |
| QIE mainnet | https://rpc1mainnet.qie.digital (juga rpc2, rpc4, rpc5) | 1990 |

Alamat resmi testnet, dideploy di blok 9542807 dengan fase setor minimal 1 jam (3600 detik) dan fase buka minimal 30 menit (1800 detik):

| Kontrak | Alamat |
|---|---|
| Kocok | `0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A` |
| MockQUSDC (terverifikasi) | `0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4` |
| UjiBlockhash (terverifikasi): kontrak uji untuk membuktikan `blockhash` = 0 di QIE, bukan bagian dari aplikasi | [`0x5318C69DEEd11B5b518CaC5c6d8b6237136A0754`](https://testnet.qie.digital/address/0x5318C69DEEd11B5b518CaC5c6d8b6237136A0754) |
| Deployer | `0x3E484f4F1A82a17f1fa3EaBcE5559E1955a8926F` |
| Keeper (wallet khusus, keystore `kocok-keeper`) | `0x1dF1322324d355F8AeFE588ffB659EcD57b57134` |
| Frontend resmi (Vercel) | https://kocokarisan.vercel.app |

Bot Telegram testnet: @kocok_arisan_bot

Explorer: https://testnet.qie.digital/address/0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A

Alamat resmi mainnet (chain ID 1990), dideploy di blok 12139367 dari commit `e86d93b` dengan fase setor minimal 24 jam (86400 detik) dan fase buka minimal 12 jam (43200 detik), terverifikasi penuh di explorer:

| Kontrak | Alamat |
|---|---|
| Kocok (mainnet) | `0x1De5501321A6AE82Dc24cd7Aa9F34d2bC2d8bdCe` |
| QUSDC (mainnet) | `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5` |
| Deployer (mainnet) | `0x01BB06c83bff03357d5C40c767d75Fb44F7747D0` |
| Keeper (mainnet) | `0xD809C004Dbf70Ac94daA6Ecb913eB1d7BD96Cf80` |
| UjiBlockhash (mainnet, terverifikasi): kontrak uji untuk membuktikan `blockhash` = 0 di QIE, bukan bagian dari aplikasi | [`0x062435F387d5F238d243fc9d990FdeeF4e987E6B`](https://mainnet.qie.digital/address/0x062435F387d5F238d243fc9d990FdeeF4e987E6B) |
| Frontend resmi mainnet (Vercel) | https://kocokarisan-mainnet.vercel.app |

Explorer: https://mainnet.qie.digital/address/0x1De5501321A6AE82Dc24cd7Aa9F34d2bC2d8bdCe

Mainnet memakai skrip terpisah, `script/DeployMainnet.s.sol`: QUSDC asli, fase setor minimal 24 jam dan fase buka
minimal 12 jam, dan cek chain ID, QUSDC, peran QUSDC, serta saldo deployer sebelum ada transaksi yang dikirim. Urutan
lengkapnya (dana, deploy, uji blockhash, config, keeper, grup uji, cek saldo) ada di [docs/mainnet.md](docs/mainnet.md),
dan hasil cek token QUSDC di [docs/cek-qusdc-mainnet.md](docs/cek-qusdc-mainnet.md).

## 4. Agent dan indexer (Lapisan 2)

Folder `agent/` berisi dua proses yang sengaja dipisah:

| Proses | Isi | Memegang kunci? |
|---|---|---|
| Keeper (`src/keeper/main.ts`) | Memanggil `draw` tepat setelah `revealDeadline`. Deterministik, tanpa LLM | Ya, wallet khusus keeper lewat keystore Foundry |
| Layanan (`src/layanan.ts`) | Indexer, API baca saja di 127.0.0.1, pengingat Telegram, penjelas AI | Tidak |

Semua perintah Node dan Foundry diawali `source scripts/dev-env.sh &&`, supaya Node dari nvm yang dipakai, bukan Node Windows.

### Tes

```bash
source scripts/dev-env.sh && cd agent && npm ci && npm test && npm run typecheck
cd .. && AGENT=1 bash script/demo-anvil.sh   # satu siklus penuh, draw oleh keeper agent
```

Peringatan `ExperimentalWarning: SQLite` dari Node itu normal.

### Pengiriman pesan Telegram

- **Paling sedikit sekali (at-least-once).** Pengingat baru ditandai terkirim sesudah Telegram menjawab berhasil.
  Kiriman yang gagal (jaringan putus, Telegram tidak terjangkau) dicoba lagi di siklus berikutnya, sekitar 4 detik
  kemudian. Kalau Telegram sudah menerima pesan tapi jawabannya tidak sampai (timeout), pesan itu dikirim lagi, jadi
  anggota bisa menerima pesan yang sama dua kali. Itu sengaja: lebih baik dobel daripada hilang.
- **Urutan per chat dijaga.** Kalau satu pesan ke sebuah chat gagal, pesan berikutnya ke chat itu ditahan sampai siklus
  berikutnya, supaya urutannya tetap potongan, ucapan selamat, antre, selesai, denda, lalu pengingat. Chat lain tetap jalan.
- **Pengingat yang lewat waktu tidak dikirim.** Pengingat setor dan buka amplop hanya dikirim selama jendela waktunya.
  Potongan, ucapan selamat, antre, selesai, dan denda tidak punya batas waktu.
- **Risiko terbuka: balasan bot bisa hilang.** Balasan perintah (misalnya "Tertaut" sesudah `/bukti`) dicoba ulang dua
  kali (jeda 2 dan 5 detik). Kalau Telegram tetap tidak terjangkau, balasan itu hilang, karena pesan pengguna sudah
  dianggap diproses. Tautan dari `/bukti` tetap tersimpan, jadi pengingat berikutnya tetap sampai, dan pengguna bisa
  mengecek dengan `/status`. Menyimpan balasan untuk dikirim ulang nanti butuh tabel antrean baru; belum sepadan untuk MVP.

### Langkah untuk Riko sebelum menjalankan di testnet

1. **Wallet keeper.** Buat wallet baru khusus keeper, bukan qie-dev. Perintah ini meminta password, lalu mencetak alamatnya:

   ```bash
   source scripts/dev-env.sh && cast wallet new ~/.foundry/keystores kocok-keeper
   ```

   Isi wallet itu dengan sedikit QIE testnet saja, misalnya 0,05 QIE dari faucet, lalu catat alamatnya di tabel alamat resmi di atas. Kunci tidak pernah ada di repo, `.env`, atau log. Keeper meminta password saat mulai, dan password itu hanya diteruskan ke `cast` lewat pipe.

2. **Bot Telegram.** Buka chat dengan @BotFather, kirim `/newbot`, pilih nama dan username yang berakhiran `bot`, lalu salin token yang diberikan. Disarankan juga mengirim `/setjoingroups`, lalu pilih bot ini, lalu pilih `Disable`, supaya bot tidak bisa dimasukkan ke grup Telegram.

3. **Menyimpan token.** Pakai editor, jangan `echo`, supaya token tidak masuk riwayat shell:

   ```bash
   mkdir -p ~/.config/kocok && chmod 700 ~/.config/kocok
   nano ~/.config/kocok/telegram_token     # tempel token, simpan
   chmod 600 ~/.config/kocok/telegram_token
   ```

4. **API key Anthropic (opsional).** Simpan dengan cara yang sama di `~/.config/kocok/anthropic_key`. Tanpa key, penjelas tetap jalan, tapi hanya menjawab dengan angka resmi dari template.

### Menjalankan di testnet

Untuk menjalankan keeper dan layanan sebagai service yang restart sendiri dan menyala setelah reboot (laptop WSL atau
server Linux), ikuti [docs/jalankan-server.md](docs/jalankan-server.md). Cara manual di bawah tetap berlaku untuk uji
cepat.

```bash
# terminal 1: layanan baca (indexer, API, pengingat, bot). --keeper berisi alamat publik wallet keeper
source scripts/dev-env.sh && cd agent && node src/layanan.ts --network testnet --keeper 0x1dF1322324d355F8AeFE588ffB659EcD57b57134

# terminal 2: keeper, password keystore diketik di sini
source scripts/dev-env.sh && cd agent && node src/keeper/main.ts --network testnet --account kocok-keeper

# terminal 3: cek kesehatan
curl -s http://127.0.0.1:8787/health
```

`/health` menampilkan `drawTerlambat`, yaitu grup yang belum di-draw 2 menit setelah `revealDeadline` (tanda keeper mati atau macet). Ia juga menampilkan `feeKeeper`, yaitu saldo QUSDC di wallet keeper dan apakah sudah melewati batas (bawaan 50 QUSDC, ubah dengan `--batas-fee-qusdc`).

Kalau RPC testnet menolak transaksi EIP-1559, jalankan keeper dengan tambahan `--legacy`.

Menjelang batas buka amplop (60 detik terakhir), keeper membaca blok terbaru setiap detik dan mengirim draw begitu
muncul blok pertama yang melewati batas, jadi draw masuk di blok itu atau blok sesudahnya. Di luar jendela itu keeper
membaca chain setiap 4 detik seperti biasa.

### Memindahkan fee QUSDC dari wallet keeper

Kontrak mengirim fee draw ke wallet keeper. Kalau kunci keeper bocor, fee yang menumpuk ikut hilang, jadi pindahkan secara berkala. Program keeper sengaja tidak bisa mentransfer token, jadi langkah ini manual:

```bash
source scripts/dev-env.sh
# 1. hentikan keeper dulu (Ctrl+C), supaya nonce transaksi tidak bentrok
# 2. cek saldo QUSDC keeper (6 desimal: 25000000 = 25 QUSDC)
cast call 0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4 "balanceOf(address)(uint256)" <ALAMAT_KEEPER> --rpc-url qie_testnet
# 3. pindahkan ke wallet tujuan, jumlah dalam satuan terkecil
cast send 0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4 "transfer(address,uint256)" <ALAMAT_TUJUAN> <JUMLAH> \
  --account kocok-keeper --rpc-url qie_testnet
# 4. cek lagi saldonya, lalu jalankan keeper lagi
```

Di mainnet, ganti alamat token dengan QUSDC `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`, dan `qie_testnet` dengan `qie_mainnet`. RPC yang dipakai adalah rpc1, rpc2, rpc4, dan rpc5. Kalau satu mati, agent pindah ke yang berikutnya. rpc3 ditolak oleh config.

### Menautkan alamat ke Telegram

1. Di chat pribadi dengan bot, kirim `/tautkan 0xAlamatmu`.
2. Bot membalas sebuah pesan. Salin pesan itu persis, termasuk baris barunya, ke file `pesan.txt`.
3. Tanda tangani pesan itu dengan wallet pemilik alamat, lalu kirim hasilnya ke bot dengan `/bukti 0x...`:

   ```bash
   source scripts/dev-env.sh && cast wallet sign --account <akun-anggota> "$(cat pesan.txt)"
   ```

Di Lapisan 3, langkah tanda tangan ini dilakukan oleh frontend.

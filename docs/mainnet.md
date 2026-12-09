# Runbook mainnet

Untuk Riko. Ada dua tahap yang bisa dijalankan terpisah:

- **Tahap A: deploy dan verifikasi.** Butuh sekitar 0,01 QIE di dompet deploy baru. Tidak butuh QUSDC, keeper,
  atau bot. Hasilnya: kontrak Kocok di mainnet yang terverifikasi di explorer, syarat wajib submit.
- **Tahap B: grup uji.** Butuh QUSDC dan QIE untuk keeper dan anggota. Dijalankan sesudah tahap A.

Setiap langkah yang mengirim transaksi atau meminta password dijalankan Riko sendiri; Claude hanya menyiapkan
perintahnya.

## Batas waktu submit

**30 November 2026 pukul 23.59 CET**, menurut balasan tim QIE. CET adalah UTC+1 (Eropa sudah keluar dari jam musim
panas sejak akhir Oktober), jadi:

| Zona | Batas |
|---|---|
| CET (UTC+1) | Senin, 30 November 2026, 23.59 |
| UTC | Senin, 30 November 2026, 22.59 |
| **WIB (UTC+7)** | **Selasa, 1 Desember 2026, 05.59** |
| **WIT (UTC+9, Tual)** | **Selasa, 1 Desember 2026, 07.59** |

Grup uji 3 putaran butuh 4,5 hari (tahap B langkah B5), jadi grup harus penuh paling lambat 25 November supaya selesai
sebelum batas. Jangan menunggu malam terakhir: targetkan submit 30 November siang WIT.

## Jaringan

Sumber: [dokumentasi resmi QIE](https://docs.qie.digital/getting-started-with-qie-blockchain/4.-access-mainnet-or-testnet), dicek 15 November 2026.

| | |
|---|---|
| Chain ID | 1990 |
| RPC | `https://rpc1mainnet.qie.digital`, rpc2, rpc4, rpc5 (rpc3 tidak dipakai, sama seperti testnet) |
| Explorer | `https://mainnet.qie.digital` (Blockscout 7.0.2, sama dengan explorer testnet) |
| QUSDC | `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5` (6 desimal, hasil cek di `docs/cek-qusdc-mainnet.md`) |
| EVM | setara Shanghai: `PUSH0` diterima, opcode Cancun (`MCOPY`, `TSTORE`, `TLOAD`, `BLOBHASH`) ditolak. Dicek dengan `eth_call` |
| Gas | base fee 1 gwei, tip 0,125 gwei (gas price 1,125 gwei) |

Semua perintah dari root repo, diawali `source scripts/dev-env.sh`.

---

# Tahap A: deploy dan verifikasi (sekitar 0,01 QIE)

Sudah dicoba utuh di salinan lokal mainnet (anvil fork, transaksi hanya di laptop, 15 November 2026): dompet berisi
**tepat 0,01 QIE** cukup untuk deploy Kocok, deploy UjiBlockhash, dan `catat()`, dengan sisa 0,0046 QIE. Di mainnet
sungguhan biayanya sedikit lebih besar karena ada tip, sekitar 0,0065 QIE. Kirim 0,015 QIE kalau ingin lebih aman.

| Yang terpakai | Gas | QIE pada 1,125 gwei |
|---|---|---|
| Deploy Kocok | 5.281.684 | 0,0059 |
| Deploy UjiBlockhash dan `catat()` | sekitar 150.000 | 0,0002 |
| Verifikasi di explorer | gratis | 0 |

## A0. Cek awal (gratis)

```bash
git status --short                 # harus kosong: yang dideploy harus sama dengan yang di-commit
git log -1 --format=%H             # catat hash commit ini; verifikasi nanti memakai commit yang sama
forge test --mc "EvmQieTest|DeployMainnetTest"
```

`EvmQieTest` memastikan bytecode Kocok tidak memuat opcode Cancun yang ditolak mainnet. Kalau gagal, jangan deploy.

Ulangi juga cek peran QUSDC di bagian "Cara mengulang" `docs/cek-qusdc-mainnet.md`. Lanjut hanya kalau hasilnya sama.

## A1. Dompet deploy khusus mainnet

Saran tim QIE: dompet deploy khusus yang hanya berisi QIE untuk gas. Jadi bukan `qie-dev`; skrip deploy menolak
alamat `qie-dev`.

```bash
cast wallet new ~/.foundry/keystores kocok-deployer-mainnet
```

Perintah ini meminta password baru, lalu mencetak alamat. Catat alamatnya. Simpan password di pengelola password,
bukan di file repo. Dompet ini tidak perlu diimpor ke MetaMask.

## A2. Isi QIE

Beli QIE di bursa yang mendukung penarikan ke **QIE mainnet** (chain 1990, bukan token QIE versi lain di jaringan
lain), lalu tarik **0,01 sampai 0,015 QIE** langsung ke alamat `kocok-deployer-mainnet`. Jangan kirim QUSDC atau token
lain ke dompet ini.

```bash
cast balance <ALAMAT_DEPLOYER> --ether --rpc-url qie_mainnet
```

## A3. Cek harga gas

```bash
cast gas-price --rpc-url qie_mainnet     # 1125000000 = 1,125 gwei saat dicek
cast base-fee --rpc-url qie_mainnet      # 1000000000 = 1 gwei
```

Perintah di bawah memakai harga maksimum 1,25 gwei (`1250000000`) dan tip 0,125 gwei. Kalau `gas-price` sudah di atas
1,25 gwei, naikkan `--with-gas-price` sedikit di atas angka itu, dan pastikan saldo cukup: kira-kira
5,8 juta x harga maksimum.

Kenapa tidak memakai bawaan forge: forge memesan gas 1,3 kali perkiraan dengan harga maksimum 2 gwei, jadi saldo yang
harus ada saat kirim sekitar 0,0137 QIE. Dengan `--gas-estimate-multiplier 110` dan 1,25 gwei, cukup sekitar 0,0073.
Yang benar-benar terpakai tetap gas yang dipakai dikali harga sebenarnya.

## A4. Uji kering, lalu deploy

Uji kering, tanpa `--broadcast`, tidak mengirim apa pun. Password tetap diminta untuk membaca alamat deployer:

```bash
forge script script/DeployMainnet.s.sol --rpc-url qie_mainnet --account kocok-deployer-mainnet \
  --gas-estimate-multiplier 110 --with-gas-price 1250000000 --priority-gas-price 125000000
```

Harus tercetak `Semua cek lulus`, `Fase setor minimal (detik): 86400`, dan `Fase buka minimal (detik): 43200`. Kalau
ada `revert`, baca pesannya: chain salah, `--account` lupa, memakai `qie-dev`, QUSDC berubah, atau saldo di bawah
0,01 QIE. Lalu sungguhan:

```bash
forge script script/DeployMainnet.s.sol --rpc-url qie_mainnet --account kocok-deployer-mainnet \
  --gas-estimate-multiplier 110 --with-gas-price 1250000000 --priority-gas-price 125000000 --broadcast
```

Kalau RPC menolak transaksi EIP-1559, ganti dua opsi harga dengan `--legacy --with-gas-price 1250000000`.

## A5. Catat hasil deploy

```bash
grep -E '"contractAddress"|"transactionHash"' broadcast/DeployMainnet.s.sol/1990/run-latest.json | head -2
cast receipt <HASH_DEPLOY> blockNumber --rpc-url qie_mainnet       # blok deploy, untuk config
cast call <ALAMAT_KOCOK> "MIN_PERIOD()(uint256)" --rpc-url qie_mainnet        # 86400
cast call <ALAMAT_KOCOK> "token()(address)" --rpc-url qie_mainnet             # alamat QUSDC
```

Catat alamat Kocok, hash transaksi, blok, dan hash commit dari A0.

## A6. Verifikasi kontrak di mainnet.qie.digital (wajib untuk submit)

Explorer QIE adalah **Blockscout 7.0.2** (dicek lewat `/api/v2/config/backend-version`, mainnet dan testnet sama).
Blockscout tidak butuh API key. Ada dua cara yang didukung.

**Cara 1: `forge verify-contract`** (disarankan, sudah dicoba di testnet). Forge mengirim *standard JSON input*
dengan pengaturan compiler dari `foundry.toml`, persis sama dengan yang dipakai `forge script` saat deploy:

| Pengaturan | Nilai |
|---|---|
| Compiler | solc 0.8.24 (`v0.8.24+commit.e11b9ed9`) |
| Optimizer | mati (runs 200 tidak berpengaruh) |
| EVM version | cancun |
| via-IR | tidak |
| Metadata | `bytecodeHash` ipfs, CBOR disertakan, `useLiteralContent` false |
| Constructor args | QUSDC, 86400, 43200 |

```bash
forge verify-contract <ALAMAT_KOCOK> src/Kocok.sol:Kocok \
  --chain 1990 --verifier blockscout --verifier-url https://mainnet.qie.digital/api/ \
  --compiler-version 0.8.24 \
  --constructor-args $(cast abi-encode "constructor(address,uint256,uint256)" 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5 86400 43200) \
  --watch
```

Harus berakhir `Pass - Verified` dan `Contract successfully verified`. Cek:

```bash
curl -s https://mainnet.qie.digital/api/v2/smart-contracts/<ALAMAT_KOCOK> | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["name"], d["is_verified"], d["is_fully_verified"], d["compiler_version"], d["evm_version"])'
# yang diharapkan: Kocok True True v0.8.24+commit.e11b9ed9 cancun
```

**Bukti di testnet (15 November 2026):** Kocok testnet `0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A` diverifikasi
dengan perintah yang sama (`--chain 1983`, `--verifier-url https://testnet.qie.digital/api/`, constructor args
MockQUSDC, 3600, 1800). Hasilnya `Pass - Verified`, `is_fully_verified: true`. Sebelumnya dicek bahwa bytecode
kompilasi lokal sama persis dengan input transaksi deploy testnet, termasuk hash metadata, jadi pengaturan compiler di
atas memang pengaturan yang dipakai saat deploy. Kode `Kocok.sol` sekarang terbuka di explorer testnet.

**Cara 2: unggah manual** (cadangan kalau cara 1 gagal):

```bash
forge verify-contract <ALAMAT_KOCOK> src/Kocok.sol:Kocok --show-standard-json-input > kocok-standard-input.json
cast abi-encode "constructor(address,uint256,uint256)" 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5 86400 43200
```

Buka `https://mainnet.qie.digital/address/<ALAMAT_KOCOK>`, tab Contract, *Verify & Publish*, pilih metode
**Solidity (Standard JSON input)**, compiler `v0.8.24+commit.e11b9ed9`, nama kontrak `Kocok`, unggah
`kocok-standard-input.json`, dan isi constructor args tanpa `0x` di depan kalau diminta. File JSON itu jangan
di-commit (`git status` lalu hapus sesudah selesai).

## A7. Uji blockhash mainnet

Dengan dompet deploy yang sama. Tujuannya tahu apakah cara cadangan undian di mainnet bisa dihitung sejak awal
(`blockhash` = 0, seperti testnet) atau bisa dipilih pemanggil `draw` (`blockhash` asli).

```bash
G="--gas-price 1250000000 --priority-gas-price 125000000"
forge create script/UjiBlockhash.sol:UjiBlockhash --rpc-url qie_mainnet --account kocok-deployer-mainnet --broadcast $G
cast send <ALAMAT_UJI> "catat()" --rpc-url qie_mainnet --account kocok-deployer-mainnet $G
cast receipt <HASH_CATAT> --rpc-url qie_mainnet                       # data log: sebelum dan duaSebelum
cast block <BLOK_TX_MINUS_1> --field hash --rpc-url qie_mainnet         # hash asli blok sebelumnya
```

Opsional, supaya juri bisa membaca kontrak penguji: verifikasi dengan perintah A6 tanpa `--constructor-args`, target
`script/UjiBlockhash.sol:UjiBlockhash`.

Tulis hasilnya ke bagian baru "Hasil (QIE mainnet)" di `docs/bukti-blockhash.md`. Kalau `sebelum` **bukan** 0, teks
cara cadangan di aplikasi dan landing perlu ditinjau ulang sebelum grup uji dimulai.

## A8. Isi alamat ke config (tanpa biaya)

Dua tempat, nilainya harus sama (dijaga `frontend/test/config-mainnet.test.ts`):

- `agent/src/config.ts`, `MAINNET_DEPLOY`: `kocok: "<ALAMAT_KOCOK>"`, `startBlock: <BLOK_DEPLOY>n`, `appUrl: "<situs mainnet>"`
  (kosongkan `appUrl` kalau situs mainnet belum ada; pengingat tetap terkirim tanpa tautan).
- `frontend/src/config.ts`, `MAINNET_DEPLOY`: `kocok` dan `startBlock` yang sama.

Tabel alamat resmi di README juga ditambah baris mainnet. Lalu jalankan tes. Semua tes config harus tetap lulus
setelah alamat diisi (sudah dicoba dengan alamat contoh).

```bash
(cd agent && npm test && npm run typecheck)
(cd frontend && npm test && npm run test:tampilan)
```

**Tahap A selesai di sini.** Yang bisa disubmit: alamat Kocok mainnet yang terverifikasi. Sisa QIE di dompet deploy
dibiarkan saja; dompet ini tidak dipakai lagi.

## Hasil tahap A (24 November 2026)

Data dari terminal Riko.

| | |
|---|---|
| Kocok mainnet | `0x1De5501321A6AE82Dc24cd7Aa9F34d2bC2d8bdCe` |
| Tx deploy Kocok | `0xf81de87a6b952773c9e88201e4a067497d273f6187ef529a639803dc3e88819e` |
| Blok deploy (`startBlock`) | 12139367 |
| Biaya deploy | 5.280.132 gas x 1,125 gwei = 0,0059401485 QIE |
| Deployer | `0x01BB06c83bff03357d5C40c767d75Fb44F7747D0` |
| Commit yang dideploy | `e86d93b3a21aa8d55b6de88d5a7496e746a18844` |
| Verifikasi Blockscout | `Kocok True True v0.8.24+commit.e11b9ed9 cancun` |
| UjiBlockhash mainnet | `0x062435F387d5F238d243fc9d990FdeeF4e987E6B` (terverifikasi 9 Desember 2026, `UjiBlockhash True True v0.8.24+commit.e11b9ed9`) |
| Tx deploy UjiBlockhash | `0xda0c4fdc825c48018ceb4c8dfb59f66fbe45972de27966747b2bf584f15c3346` |
| Tx `catat()` | `0xf056666f40cc39a2910bca92695196c03c9114ff6c46f0e0a742c7c5b6c4d4aa`, blok 12139663 |
| Log `catat()` | `sebelum` = 0, `duaSebelum` = 0 |
| Hash blok 12139662 menurut `cast block` | `0x5737bdbe4448924bf502f0856fb82693c3eeafe10fac6bdaffd7ec527ac3268a` (bukan nol) |

Gas deploy sebenarnya (5.280.132) sedikit di bawah perkiraan di salinan lokal (5.281.684). Hasil uji blockhash dan
kesimpulannya ada di `docs/bukti-blockhash.md` bagian "Hasil (QIE mainnet)". Alamat sudah diisi ke `MAINNET_DEPLOY`
di `agent/src/config.ts` dan `frontend/src/config.ts` (A8), dan ke tabel alamat resmi di README.

---

# Tahap B: grup uji (butuh QUSDC)

## B0. Dana

| Dompet | Untuk apa | Gas kira-kira | QIE disarankan | QUSDC disarankan |
|---|---|---|---|---|
| keeper mainnet (`kocok-keeper-mainnet`) | 3 draw, paling besar 0,63 juta gas per draw | 0,005 QIE | **0,15** (alarm berbunyi di bawah 0,05) | 0 |
| Anggota 1 (ketua) | approve, buat grup, gabung, 3 setor, buka amplop, klaim, tarik | sekitar 1 juta gas, 0,002 QIE | **0,05** | **5** |
| Anggota 2 | approve, gabung, 3 setor, buka amplop, klaim, tarik | 0,002 QIE | **0,05** | **5** |
| Anggota 3 | sama dengan anggota 2 | 0,002 QIE | **0,05** | **5** |
| **Jumlah tahap B** | | | **0,3 QIE** | **15 QUSDC** |

Kenapa 5 QUSDC per anggota: jaminan 1 + 3 setoran 1 = 4 QUSDC terkunci paling banyak, ditambah cadangan untuk upah
kocok 1% dan denda kalau ada yang sengaja diuji telat. Di akhir siklus setiap anggota mendapat kembali hampir semuanya.
QIE disarankan jauh di atas kebutuhan gas karena bursa biasanya punya minimal penarikan, dan supaya alarm saldo keeper
tidak berbunyi.

**QIE:** tarik dari bursa langsung ke setiap dompet, atau ke satu dompet anggota lalu bagikan:

```bash
cast send <ALAMAT> --value 0.05ether --rpc-url qie_mainnet --account <akun-pengirim>   # "ether" = 10^18 satuan = QIE
```

**QUSDC:** tidak ada faucet. Jalurnya: USDC di Ethereum, dijembatani ke QIE menjadi WUSDC
(`0xA6d5BadE588699aD37dc29110aca0852575e26cb`), lalu ditukar 1:1 menjadi QUSDC di QUSDVault
(`0xdc20f1fee9e03184ddabcce96f01e3c570e43d45`). Pakai jembatan yang ditautkan dari situs resmi QIE; jangan dari
tautan pihak lain. Biaya gas di sisi Ethereum bisa lebih besar dari 15 USDC itu sendiri, jadi jembatani sekali saja.
Dengan WUSDC di dompet anggota 1, tukar lewat vault (kodenya terverifikasi, lihat cek QUSDC):

```bash
cast send 0xA6d5BadE588699aD37dc29110aca0852575e26cb "approve(address,uint256)" 0xdc20f1fee9e03184ddabcce96f01e3c570e43d45 15000000 --rpc-url qie_mainnet --account <akun-anggota-1>
cast send 0xdc20f1fee9e03184ddabcce96f01e3c570e43d45 "depositAndMint(uint256)" 15000000 --rpc-url qie_mainnet --account <akun-anggota-1>
```

Lalu kirim 5 QUSDC (5000000 satuan) ke anggota 2 dan 3. Kalau anggota memakai MetaMask, kirim lewat MetaMask. Catat
saldo semua dompet sebelum grup dibuat (perintah di B7).

## B1. Situs mainnet

**Selesai 28 November 2026.** Situs mainnet jalan di https://kocokarisan-mainnet.vercel.app (project Vercel kedua,
`VITE_JARINGAN=mainnet`, `VITE_SITUS_RESMI=kocokarisan-mainnet.vercel.app`). `appUrl` di `MAINNET_DEPLOY`
(`agent/src/config.ts`) sudah diisi, jadi pengingat Telegram mainnet membawa tautan ke grup.

Build terpisah dengan `VITE_JARINGAN=mainnet` dan `VITE_SITUS_RESMI=<domain mainnet>` (project Vercel kedua).
Build menolak jalan selama alamat belum diisi (A8). Teks jaringan di landing (FAQ crypto dan catatan kaki) otomatis
memakai versi mainnet kalau `VITE_JARINGAN=mainnet`; build tanpa variabel itu tetap testnet.

**Lokal di laptop (tanpa Vercel):**

```bash
cd ~/kocok-skeleton && source scripts/dev-env.sh && cd frontend && VITE_JARINGAN=mainnet npm run dev
```

Buka `http://127.0.0.1:5173/#/aplikasi`. Peringatan "bukan situs resmi" tidak muncul di localhost atau alamat IP, dan
build mainnet tanpa `VITE_SITUS_RESMI` memang tidak punya situs resmi. Situs tidak ikut ditandatangani di amplop, jadi
grup yang dibuat dari localhost bisa dilanjutkan dari situs Vercel mainnet nanti.

**Project Vercel kedua (project testnet di kocokarisan.vercel.app tidak disentuh):**

1. Vercel, Add New, Project, Import repo `kocok-skeleton` yang sama.
2. Sebelum menekan Deploy:
   - Project Name: misalnya `kocokarisan-mainnet` (alamatnya jadi `kocokarisan-mainnet.vercel.app` kalau nama itu
     belum dipakai orang; cek alamat yang diberi Vercel).
   - Root Directory: `frontend`.
   - Framework, Install, Build, Output: biarkan, sudah diatur `frontend/vercel.json` (Vite, `npm ci`, `npm run build`,
     `dist`).
   - Environment Variables (Production): `VITE_JARINGAN` = `mainnet` dan `VITE_SITUS_RESMI` =
     `kocokarisan-mainnet.vercel.app` (tanpa `https://`, tanpa garis miring).
3. Deploy. Kalau alamat yang diberi Vercel berbeda dari isian `VITE_SITUS_RESMI`, ganti isiannya di Settings,
   Environment Variables, lalu Deployments, titik tiga di deploy terakhir, Redeploy. Variabel `VITE_` dibaca saat build,
   jadi mengubahnya tanpa redeploy tidak berpengaruh.
4. Settings, Build and Deployment, Node.js Version: samakan dengan project testnet yang sudah jalan.
5. Cek: `https://<alamat>/#/aplikasi` menampilkan QIE Mainnet, menu Token uji tidak ada, dan catatan kaki landing
   menyebut "QIE Mainnet dengan QUSDC sungguhan". Preview deploy (alamat lain) memang menampilkan tanda "bukan situs
   resmi".
6. Sesudah alamatnya pasti, isi `appUrl` di `MAINNET_DEPLOY` (`agent/src/config.ts`) supaya pengingat Telegram mainnet
   membawa tautan ke grup.

## B2. Keeper dan bot

Ikuti `docs/jalankan-server.md` bagian A (laptop) atau C (server), dengan jaringan `mainnet` dan wallet keeper
`kocok-keeper-mainnet` (bukan dompet deploy). Pastikan:

```bash
systemctl --user status kocok-keeper@mainnet kocok-layanan@mainnet
curl -s http://127.0.0.1:8787/health     # network mainnet, alarmAdmin aktif, lastIndexedBlock bertambah
journalctl --user -u kocok-keeper@mainnet -n 20    # "keeper mulai" dengan alamat keeper mainnet
```

Keeper mainnet memakai batas gas 10 gwei (batas testnet 1 gwei akan menolak semua draw).

## B3. Buat grup uji

Parameter: 3 anggota, setoran 1 QUSDC, waktu setor 24 jam, waktu buka amplop 12 jam, coverage 100%, jaminan minimal
1 QUSDC, upah kocok 1%.

Lewat aplikasi mainnet (disarankan, sekalian uji UX): ketua membuat grup, anggota 2 dan 3 gabung lewat tautan grup.
Kalau aplikasi mainnet belum siap, ketua bisa membuat grup lewat `cast`:

```bash
K=<ALAMAT_KOCOK>; Q=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5
cast send $Q "approve(address,uint256)" $K 5000000 --rpc-url qie_mainnet --account <akun-ketua>
# size, setoran, jaminan minimal, waktu setor, waktu buka, fee bps, coverage bps
cast send $K "createGroup(uint8,uint256,uint256,uint32,uint32,uint16,uint16)" 3 1000000 1000000 86400 43200 100 10000 --rpc-url qie_mainnet --account <akun-ketua>
cast call $K "groupCount()(uint256)" --rpc-url qie_mainnet       # nomor grup
cast send $K "join(uint256,uint256)" <ID> 1000000 --rpc-url qie_mainnet --account <akun-ketua>
```

Setor dan buka amplop sebaiknya lewat aplikasi, karena rahasia amplop dibuat dari tanda tangan dompet.

## B4. Pantau

Pengingat Telegram sampai, keeper mengocok dalam satu sampai dua blok setelah batas (log `blok pertama lewat batas`),
dan tidak ada alarm `Draw terlambat`.

## B5. Jadwal

3 putaran x 36 jam = **4,5 hari** sejak grup penuh. Grup penuh 21 November pagi berarti putaran terakhir dikocok
sekitar 25 November sore. Grup harus penuh paling lambat 25 November pagi supaya selesai sebelum batas submit.

## B6. Setelah selesai

Setiap anggota menekan Tarik di aplikasi (klaim hadiah dan tarik jaminan). Pindahkan fee QUSDC keeper kalau perlu
(README.id.md bagian 4, dengan `qie_mainnet` dan alamat QUSDC asli).

## B7. Cek saldo di akhir

```bash
Q=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5; K=<ALAMAT_KOCOK>; R=qie_mainnet
for a in <ANGGOTA_1> <ANGGOTA_2> <ANGGOTA_3> <KEEPER_MAINNET>; do
  echo "$a QUSDC $(cast call $Q 'balanceOf(address)(uint256)' $a --rpc-url $R)  QIE $(cast balance $a --ether --rpc-url $R)"
done
echo "Kocok QUSDC $(cast call $Q 'balanceOf(address)(uint256)' $K --rpc-url $R)"   # harus 0 setelah semua menarik
```

Bandingkan dengan saldo sebelum grup dibuat. Selisih anggota yang setor tertib seharusnya hanya upah kocok; jumlah
selisih semua anggota ditambah fee keeper harus 0. Saldo QUSDC dalam satuan terkecil: `1000000` = 1 QUSDC.

## Ringkasan dana

| Tahap | QIE | QUSDC | Dompet |
|---|---|---|---|
| A: deploy, verifikasi, uji blockhash | 0,01 (0,015 lebih aman) | 0 | `kocok-deployer-mainnet` |
| B: keeper dan grup uji | 0,3 | 15 | keeper mainnet dan 3 anggota |

---

# Bukti grup dari chain

Dibaca 29 November 2026 pukul 10.30 WIB, grup 1 mainnet dibaca lagi pukul 22.05 WIB dan sekali lagi 9 Desember 2026 (blok 12472278): daftar log kontrak di explorer, dicocokkan dengan `eth_getLogs` dari RPC
(mainnet rpc1 dan rpc4, testnet rpc4 dan rpc5). Jumlah dalam satuan token (6 desimal). Semua dompet anggota dan keeper
milik pengembang sendiri; ini uji, bukan pilot dengan pengguna nyata.

## Grup 1 mainnet (QUSDC sungguhan)

3 anggota, setoran 1 QUSDC, jaminan 1 QUSDC per anggota, fase setor 24 jam, fase buka 12 jam, upah kocok 1%, coverage
100%. Grup selesai: ketiga putaran sudah dikocok dan semua uang sudah ditarik.

| Kejadian | Blok | Transaksi |
|---|---|---|
| Grup dibuat | 12173326 | `0xb8dac72dbac21fd23dea521674757437d0584178cf20e02e21ec856f3460f522` |
| Gabung, `0x4143...cbA7` (ketua) | 12173397 | `0x425d1db230d7fd9084d986309d3c99dc09d35be29be0fbfee33e6154d16e214f` |
| Gabung, `0x01C8...7752` | 12173427 | `0xd7f87ecd15a681d7b71d8edcc0d3d956fd2d448aff52825c9ab9aa6653903290` |
| Gabung, `0x5A0b...ba32`, grup mulai (26 November 06.48 WIB) | 12173450 | `0x790ea3c5407f96c57dcc044c261ec0c40cdf62470125458a86fe18def009afcd` |
| Putaran 1: setor, `0x4143...cbA7` | 12173541 | `0xe07819367969e53181051c7e378ab7f02b0bbd2f3fbdf6f16e6397a6fcf7a65d` |
| Putaran 1: setor, `0x01C8...7752` | 12173604 | `0x089072e8e9b932a49b95bbdedc0e8be4b07a16b5776a9067522ae12933caaec1` |
| Putaran 1: setor, `0x5A0b...ba32` | 12173634 | `0xd3aecb46f42fde40c6851026e82f6642b57c44896c7bb826d422bf73ecae5ef1` |
| Putaran 1: buka amplop, `0x5A0b...ba32` | 12203954 | `0x85c334c2e16ec8918a825e7a8408147748dbb71cafe527d8bcd8b20e3728cba0` |
| Putaran 1: buka amplop, `0x01C8...7752` | 12203965 | `0xf604ab9ac879eb8090942a721da22a487a88b0fe607dffd547cd35d57802fabf` |
| Putaran 1: buka amplop, `0x4143...cbA7` | 12203976 | `0x1888f20f19c7f08923dc23853633d59d0edc8571cb48703c594e866a55331532` |
| Putaran 1: kocok oleh keeper (28 November 05.29 WIB) | 12219934 | `0x6c95a2cfdab39bc116e459b513beefb2d84c83483c1b8f5078f3cc7ce059603f` |
| Putaran 1: pemenang menarik 1,97 (28 November 05.41 WIB) | 12220138 | `0x6de09469008895ddf30d3c21cc18429640a7988bedd74d6e81540a2631d49f82` |
| Putaran 2: setor, `0x5A0b...ba32` | 12220239 | `0xd4ea9dc0a7d419611b51d31a2cfa2e347e787ede0d5f0b6d86f9c2bf81b601c7` |
| Putaran 2: setor, `0x01C8...7752` (lihat catatan) | 12220268 | `0xb80370546f1e20fcef6ba92d25fd472c367068d5c127f9e810cfab93f56d4e2f` |
| Putaran 2: setor, `0x4143...cbA7` | 12220287 | `0x21ef0f4128c072281ddd4aeaaa5405234f9b072af9088b7fadbb35cfc842262e` |
| Putaran 2: buka amplop, `0x4143...cbA7` | 12246766 | `0x8fd0c315ef988200f47000192b9975e3bf7a25fbef464e26f1ac1e1e3844a958` |
| Putaran 2: buka amplop, `0x01C8...7752` | 12246787 | `0xd1e42f5513b03a7ae8023b55c9f2d10c278e64aaf5c7b38f085f1c51a2b0ba4a` |
| Putaran 2: kocok oleh keeper, terlambat (29 November 20.57.41 WIB) | 12259177 | `0x8baaa9ca1439c714214f35f0a84c42716e29e5c16ed2b547739b239e477a4283` |
| Putaran 3: setor, `0x4143...cbA7` (29 November 21.37 WIB) | 12259828 | `0xf286f6ecc0119e93e064cf25cc2f6d0f017443d7dba8dca12a258df06d392934` |
| Putaran 3: setor, `0x01C8...7752` (21.40 WIB) | 12259881 | `0xae76df5b8bde9987ca7fa7d6dd328f58a7c3fda82e7e1006d1fcda062330b732` |
| Putaran 3: setor, `0x5A0b...ba32` (21.41 WIB) | 12259904 | `0xc08caefb367f68ad0a140900a3af1fa5ec6c639da47cd49ab498e18faf633b7c` |
| Putaran 2: pemenang `0x4143...cbA7` menarik 2,97 lewat `claim` (30 November 07.29 WIB) | 12269639 | `0xeb6875a955e0f296f14ad2259af3573408ab125ec20ad2d1a0e8f1fdf8468fda` |
| Putaran 3: kocok oleh keeper, terlambat, grup selesai (2 Desember 19.11.36 WIB) | 12314574 | `0x7427ba60bfa40309e29f80538f315d540bb1a6dee5edaaf840b282d831ae4c18` |
| Tarik akhir, `0x01C8...7752`: 3,97 (19.20 WIB) | 12314726 | `0x4dd055e28997f417a8e0e3a7179bd3938118143791995a75c4f675b02273bcc5` |
| Tarik akhir, `0x4143...cbA7`: 1 (19.22 WIB) | 12314747 | `0xf52b303e89dc547c376a82a8b952bd02f4cdb9af69766c2e1eb3d3452159c033` |
| Tarik akhir, `0x5A0b...ba32`: 2 (19.22 WIB) | 12314762 | `0xd34800cc75fb76e569dffb9aadbfa4d20a54fb59c98784d58e2aec5411ca45d5` |

Event `Drawn` putaran 1: pemenang `0x5A0bfB19F9350D8d22e39d554c001AC605Acba32`, `toClaim` 1,97, `withheld` 1, `fee` 0,03
ke keeper `0xD809C004Dbf70Ac94daA6Ecb913eB1d7BD96Cf80`, `fallbackSeed` false (tiga amplop dibuka). Terkumpul 3 setoran:
1,97 + 1 + 0,03 = 3.

Saldo QUSDC saat dibaca pukul 10.30 WIB, sebelum kocok putaran 2: kontrak 7 (jaminan 3 + enam setoran 6 - upah 0,03 - ditarik 1,97) dan
keeper 0,03.

**Hitung ulang undian putaran 1.** Dibaca dari calldata transaksi setor dan buka amplop di atas:

1. Untuk ketiga anggota, `keccak256(rahasia, alamat, grup 1, putaran 1)` sama dengan komitmen yang dikirim saat setor.
2. `seed` = XOR dari `keccak256(rahasia, alamat)` ketiganya =
   `0xac7996344bada8d784ca0d9ba601a1f23b2449a5965685be2b02cab463f99d8c`.
3. `keccak256(seed) mod 3` = 2. Urutan calon sama dengan urutan gabung, jadi indeks 2 adalah `0x5A0b...ba32`, sama
   dengan pemenang di event `Drawn`.

Event `Drawn` putaran 2: pemenang `0x414378194b3f5182E6565637412556cbe7B2cbA7` (ketua), `toClaim` 2,97, `withheld` 0,
`fee` 0,03 ke keeper yang sama, `fallbackSeed` false (dua amplop dibuka). Terkumpul 3 setoran: 2,97 + 0 + 0,03 = 3. Yang
ditahan 0 karena sisa satu setoran pemenang sudah tertutup jaminannya 1 QUSDC.

**Hitung ulang undian putaran 2.** Caranya sama. Pemenang putaran 1 tidak ikut, jadi calonnya dua:

1. Untuk kedua calon, `keccak256(rahasia, alamat, grup 1, putaran 2)` sama dengan komitmen yang dikirim saat setor.
2. `seed` = XOR dari `keccak256(rahasia, alamat)` keduanya =
   `0x8d1efd10d09629df90bb16844fce9d0b594ae0b7b2ced75d4b15636f68d9e10b`.
3. `keccak256(seed) mod 2` = 0. Urutan calon `0x4143...cbA7` lalu `0x01C8...7752`, jadi indeks 0 adalah
   `0x4143...cbA7`, sama dengan pemenang di event `Drawn`.

**Kocok putaran 2 terlambat.** Batas buka 29 November 17.29.21 WIB, blok kocok 20.57.41 WIB: terlambat 3 jam 28 menit
20 detik. Penyebabnya laptop yang menjalankan keeper mati saat batas waktu (keterangan Riko), dan keeper baru mengocok
setelah laptop dinyalakan lagi. Waktu nyala WSL tercatat 20.55.36 WIB, sekitar 2 menit sebelum blok kocok. Siapa pun
boleh menekan Kocok selama itu, tapi tidak ada yang melakukannya. Pemenang tetap ditentukan amplop yang sudah dibuka dan
uang tidak hilang, tetapi jadwal putaran 3 ikut mundur, karena dihitung dari waktu kocok. Ini bukti nyata
keterbatasan keeper yang berjalan di laptop.

**Keadaan 29 November 2026 pukul 22.05 WIB.** Putaran 1 dan 2 selesai, putaran 3 (terakhir) berjalan, dan ketiga anggota
sudah setor. Batas setor Senin 30 November 20.57.41 WIB, batas buka Selasa 1 Desember 08.57.41 WIB. Kocok putaran 3 baru
bisa sesudah itu, jadi sesudah batas submit (1 Desember 05.59 WIB). Anggota yang belum menang tinggal `0x01C8...7752`.
Saldo QUSDC kontrak 9,97 (jaminan 3 + sembilan setoran 9 - upah 0,06 - ditarik 1,97; hadiah putaran 2 sebesar 2,97 belum
ditarik), keeper 0,06.

**Putaran 3 (dibaca 9 Desember 2026).** Calon tinggal satu, `0x01C8...7752`. Ia setor dengan amplop tersegel tapi tidak
membukanya: tidak ada event `Revealed` putaran 3 di `eth_getLogs` rpc2 dari blok 12259178 sampai 12472278. Karena itu
kocok memakai cara cadangan. Event `Drawn` putaran 3: pemenang `0x01C8ab2de68AB9A519F5754bEE74E82199827752`, `toClaim`
2,97, `withheld` 0, `fee` 0,03 ke keeper, `fallbackSeed` true. Dengan satu calon hasilnya pasti dia, jadi putaran ini
bukan bukti kocok bareng. Coverage 100%, jadi amplop yang tidak dibuka tidak didenda. Transaksi yang sama memancarkan
`DebtsSettled(1, 0, 0, 0)` dan `GroupCompleted(1)`.

**Kocok putaran 3 terlambat 34 jam 13 menit 55 detik.** Batas buka Selasa 1 Desember 08.57.41 WIB, blok kocok Rabu
2 Desember 19.11.36 WIB. Penyebabnya sama dengan putaran 2: keeper berjalan di laptop Riko, laptopnya mati saat batas
buka lewat (keterangan Riko), dan `draw` baru dipanggil saat keeper menyala lagi. Siapa pun boleh memanggil `draw`
selama itu, tapi tidak ada yang melakukannya. Uang tidak hilang dan pemenangnya tetap satu-satunya calon, tetapi ini
contoh nyata kedua keterbatasan keeper yang tidak menyala 24 jam.

**Penarikan akhir.** `0x01C8...7752` menarik 3,97 (hadiah 2,97 + jaminan 1), `0x4143...cbA7` menarik 1 (jaminan; hadiah
2,97 sudah ditarik lewat `claim`), `0x5A0b...ba32` menarik 2 (tahanan 1 + jaminan 1). Total masuk 12 (jaminan 3 +
sembilan setoran 9), total keluar 12 (`claim` 1,97 + 2,97, `withdraw` 3,97 + 1 + 2, upah kocok 0,09). Tiap anggota
menyetor 4 dan menerima kembali 3,97, jadi masing-masing rugi tepat upah kocok putarannya sendiri, 0,03. Saldo QUSDC
kontrak sesudahnya 0 (`balanceOf`, blok 12472278), dan `groupLiabilities(1)` = 0.

**Catatan:** daftar log di explorer melewatkan satu event, setoran `0x01C8...7752` putaran 2. Event itu ada di RPC
mainnet, dan cocok dengan saldo kontrak 7 QUSDC. Pukul 22.05 WIB event itu masih belum ada di explorer; event lain
sesudahnya, termasuk kocok putaran 2 dan setoran putaran 3, ada di explorer dan RPC.

## Grup 4 testnet (MockQUSDC, selesai dan semua ditarik)

3 anggota, setoran 100, jaminan 100 per anggota, fase setor 1 jam, fase buka 30 menit, upah kocok 1%, coverage 100%.
25 event di explorer dan RPC sama persis. Grup ini menguji anggota yang berhenti setor: ketiganya setor hanya di putaran 1,
dan **tidak ada amplop yang dibuka di putaran mana pun**. Putaran 1 dan 2 memakai cara cadangan (`fallbackSeed` true).
Putaran 3 tidak punya calon, jadi giliran diberikan ke anggota yang antre. Grup ini tidak menguji kocok bareng.

| Kejadian | Blok | Transaksi |
|---|---|---|
| Grup dibuat (11 November 2026) | 9702262 | `0x789208b5eab8e828fded34e31a484830682f14f16ef3607ef22833e32d0cf08a` |
| Gabung, `0x4143...cbA7` | 9800558 | `0x5f153f2a7daa22ea0013c20d6908ce04953e4e94d50526577ffc317ce711ba62` |
| Gabung, `0x01C8...7752` | 9800571 | `0x0cdc517cbddae41bf0006251def07590fd275234760d737f4bd781072c702a0e` |
| Gabung, `0x5A0b...ba32`, grup mulai (17 November 06.49 WIB) | 9811159 | `0xdc6630808f8a4f846b4a99983cd5e7d9af688d00ed1ba020ccbef8d133181dcd` |
| Putaran 1: setor, `0x5A0b...ba32` | 9811234 | `0x81a51ea3b21820aa25d651f47ffdbcfcc51c069d60b359b7e59cfadb674d5dfb` |
| Putaran 1: setor, `0x01C8...7752` | 9811245 | `0x94f02ba9214d479812642c9585e2a46a4001f6ffa8d52ea82bfd0235c6add54a` |
| Putaran 1: setor, `0x4143...cbA7` | 9811254 | `0x82e5878c266d2a3a8fce9480e6cc02a09b8912281718e5c4974e8b57bda02898` |
| Putaran 1: kocok, pemenang `0x4143...cbA7`, hadiah 197, ditahan 100, upah 3, cara cadangan | 9812409 | `0x0ce4832ffb04bfb0d82dbc1c7c7fb856c5c926adaee3ccdc1a204a9488bf6a5d` |
| Putaran 2: kocok, pemenang `0x01C8...7752`, hadiah 197, ditahan 100, upah 3, cara cadangan | 9813660 | `0xb7d40379e2661173497836b5921e8964df6f864c6d04b4f0f694b8fb1ec887f3` |
| Putaran 3: kocok, pemenang `0x5A0b...ba32` dari antrean, hadiah 198, ditahan 0, upah 2, denda 20, grup selesai | 9822094 | `0x07ae469cbc093b8767fc61547b6f360ba81b6bdcc3b58cfea5915f67e1654688` |
| `0x4143...cbA7` menarik 207 (19 November 2026) | 9850667 | `0x907bdbfd1eeaebe4824269c8632d5b1a2e0de17d80360dcdc4c964764f02b0c5` |
| `0x01C8...7752` menarik 207 | 9850682 | `0xf0334fec5862a41054734b8b130aacf7b4e77708929af89bb70ac331a07f6f7c` |
| `0x5A0b...ba32` menarik 178 | 9850702 | `0xf6995b0489eb19532a330f02551b47b2f58d5d8bf9c7ab56d490e4be619cc8c1` |

Uang masuk: jaminan 300 + setoran 300 = 600. Uang keluar: 207 + 207 + 178 = 592, ditambah upah kocok 8 = 600. Saldo
MockQUSDC kontrak Kocok testnet pada 29 November 2026: 0 (rpc4 dan rpc5 sama).

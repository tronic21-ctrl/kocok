# Runbook mainnet

Untuk Riko, dijalankan setelah dana ada (sekitar 20 November 2026). Urutannya penting. Setiap langkah yang
mengirim transaksi atau mengetik password dijalankan Riko sendiri; Claude hanya menyiapkan perintahnya.

Jaringan (sumber: [dokumentasi resmi QIE](https://docs.qie.digital/getting-started-with-qie-blockchain/4.-access-mainnet-or-testnet), dicek 15 November 2026):

| | |
|---|---|
| Chain ID | 1990 |
| RPC | `https://rpc1mainnet.qie.digital`, rpc2, rpc4, rpc5 (rpc3 tidak dipakai, sama seperti testnet) |
| Explorer | `https://mainnet.qie.digital` |
| QUSDC | `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5` (6 desimal, hasil cek di `docs/cek-qusdc-mainnet.md`) |

Semua perintah dari root repo, diawali `source scripts/dev-env.sh`.

## 0. Perkiraan dana per dompet

Gas mainnet saat dicek: 1,125 gwei (forge memperkirakan 2 gwei). Angka gas dari `forge test --gas-report` dan dari
deploy di salinan lokal mainnet.

| Dompet | Untuk apa | Gas kira-kira | QIE disarankan | QUSDC disarankan |
|---|---|---|---|---|
| `qie-dev` (deployer) | deploy Kocok (5,28 juta gas), uji blockhash (sekitar 0,3 juta gas) | 0,012 QIE | **0,1** (skrip menolak di bawah 0,05) | 0 |
| keeper mainnet (`kocok-keeper-mainnet`) | 3 draw, paling besar 0,63 juta gas per draw | 0,005 QIE | **0,15** (alarm berbunyi di bawah 0,05) | 0 |
| Anggota 1 (ketua) | approve, buat grup, gabung, 3 setor, sampai 3 buka amplop, klaim, tarik | sekitar 1 juta gas, 0,002 QIE | **0,05** | **5** |
| Anggota 2 | approve, gabung, 3 setor, buka amplop, klaim, tarik | 0,002 QIE | **0,05** | **5** |
| Anggota 3 | sama dengan anggota 2 | 0,002 QIE | **0,05** | **5** |
| **Jumlah** | | | **0,4 QIE** | **15 QUSDC** |

Kenapa 5 QUSDC per anggota: jaminan 1 + 3 setoran 1 = 4 QUSDC terkunci paling banyak, ditambah cadangan untuk upah
kocok 1% dan denda kalau ada yang sengaja diuji telat. Di akhir siklus setiap anggota mendapat kembali hampir semuanya
(selisihnya hanya upah kocok dan denda). QIE disarankan jauh di atas kebutuhan gas karena bursa biasanya punya
minimal penarikan, dan supaya alarm saldo tidak berbunyi.

## 1. Beli dan pindahkan dana

1. **QIE.** Beli QIE di bursa yang mendukung penarikan ke **QIE mainnet** (chain 1990, bukan token QIE versi lain
   di jaringan lain). Tarik semuanya ke `qie-dev` dulu, lalu bagikan:

   ```bash
   cast send <KEEPER_MAINNET> --value 0.15ether --rpc-url qie_mainnet --account qie-dev
   cast send <ANGGOTA_1> --value 0.05ether --rpc-url qie_mainnet --account qie-dev
   # ulangi untuk anggota 2 dan 3; "ether" di sini artinya 10^18 satuan, yaitu QIE
   cast balance <ALAMAT> --ether --rpc-url qie_mainnet
   ```

2. **QUSDC.** Tidak ada faucet. Jalurnya: USDC di Ethereum, dijembatani ke QIE menjadi WUSDC
   (`0xA6d5BadE588699aD37dc29110aca0852575e26cb`), lalu ditukar 1:1 menjadi QUSDC di QUSDVault
   (`0xdc20f1fee9e03184ddabcce96f01e3c570e43d45`). Pakai jembatan yang ditautkan dari situs resmi QIE; jangan dari
   tautan pihak lain. Biaya gas di sisi Ethereum bisa lebih besar dari 15 USDC itu sendiri, jadi jembatani sekali saja.
   Kalau sudah punya WUSDC di dompet anggota 1, tukar lewat vault (kode vault terverifikasi, lihat cek QUSDC):

   ```bash
   cast send 0xA6d5BadE588699aD37dc29110aca0852575e26cb "approve(address,uint256)" 0xdc20f1fee9e03184ddabcce96f01e3c570e43d45 15000000 --rpc-url qie_mainnet --account <akun-anggota-1>
   cast send 0xdc20f1fee9e03184ddabcce96f01e3c570e43d45 "depositAndMint(uint256)" 15000000 --rpc-url qie_mainnet --account <akun-anggota-1>
   ```

   Lalu kirim 5 QUSDC (5000000 satuan) ke anggota 2 dan 3. Kalau anggota memakai MetaMask, kirim lewat MetaMask.

3. Cek saldo semua dompet sebelum lanjut (perintah di langkah 9).

## 2. Cek ulang QUSDC (gratis)

Peran QUSDC bisa berubah kapan saja. Ulangi perintah di bagian "Cara mengulang" `docs/cek-qusdc-mainnet.md`.
Lanjut hanya kalau hasilnya sama: `VAULT_ROLE` hanya di QUSDVault, admin tidak memegang `VAULT_ROLE`, slot proxy 0,
tidak ada event peran baru. Skrip deploy juga memeriksa dua hal pertama dan berhenti kalau berubah.

## 3. Deploy Kocok

Uji kering dulu. Tanpa `--broadcast`, tidak ada yang dikirim; password tetap diminta untuk membaca alamat deployer:

```bash
forge script script/DeployMainnet.s.sol --rpc-url qie_mainnet --account qie-dev
```

Harus tercetak `Semua cek lulus`, `Fase setor minimal (detik): 86400`, dan `Fase buka minimal (detik): 43200`. Kalau
ada `revert`, baca pesannya (chain salah, `--account` lupa, QUSDC berubah, atau saldo kurang). Lalu sungguhan:

```bash
forge script script/DeployMainnet.s.sol --rpc-url qie_mainnet --account qie-dev --broadcast
```

Kalau RPC menolak transaksi EIP-1559, ulangi dengan `--legacy`. Catat:

```bash
# alamat Kocok dan hash transaksi deploy
grep -E '"contractAddress"|"transactionHash"' broadcast/DeployMainnet.s.sol/1990/run-latest.json | head -2
# blok deploy (startBlock untuk config)
cast receipt <HASH_DEPLOY> blockNumber --rpc-url qie_mainnet
```

Opsional tapi disarankan untuk juri: verifikasi kode di explorer (Blockscout):

```bash
forge verify-contract <ALAMAT_KOCOK> src/Kocok.sol:Kocok --chain 1990 --verifier blockscout \
  --verifier-url https://mainnet.qie.digital/api/ \
  --constructor-args $(cast abi-encode "constructor(address,uint256,uint256)" 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5 86400 43200)
```

## 4. Uji blockhash mainnet

Sama dengan uji testnet di `docs/bukti-blockhash.md`, tujuannya tahu apakah cara cadangan undian di mainnet bisa
dihitung sejak awal (`blockhash` = 0) atau bisa dipilih pemanggil `draw` (`blockhash` asli).

```bash
forge create script/UjiBlockhash.sol:UjiBlockhash --rpc-url qie_mainnet --account qie-dev --broadcast
cast send <ALAMAT_UJI> "catat()" --rpc-url qie_mainnet --account qie-dev
cast receipt <HASH_CATAT> --rpc-url qie_mainnet                       # data log: sebelum dan duaSebelum
cast block <BLOK_TX_MINUS_1> --field hash --rpc-url qie_mainnet         # hash asli blok sebelumnya
cast call <ALAMAT_UJI> "lihat()(bytes32)" --rpc-url qie_mainnet         # pembanding eth_call
```

Tulis hasilnya ke bagian baru "Hasil (QIE mainnet)" di `docs/bukti-blockhash.md`. Kalau `sebelum` **bukan** 0, teks
cara cadangan di aplikasi dan landing perlu ditinjau ulang (pemanggil draw bisa memilih blok), sebelum grup uji dimulai.

## 5. Isi alamat ke config

Dua tempat, nilainya harus sama (dijaga `frontend/test/config-mainnet.test.ts`):

- `agent/src/config.ts`, `MAINNET_DEPLOY`: `kocok: "<ALAMAT_KOCOK>"`, `startBlock: <BLOK_DEPLOY>n`, `appUrl: "<situs mainnet>"`
  (kosongkan `appUrl` kalau situs mainnet belum ada; pengingat tetap terkirim tanpa tautan).
- `frontend/src/config.ts`, `MAINNET_DEPLOY`: `kocok` dan `startBlock` yang sama.

Lalu jalankan tes. **Satu tes lama akan gagal**: `jaringan lain ditolak` di `agent/test/config.test.ts`, karena tes itu
memakai `mainnet` sebagai contoh jaringan yang tidak dikenal. Ini sudah dicoba dengan alamat contoh. Aturan 2 melarang
Claude mengubahnya; usulan: ganti contohnya menjadi jaringan yang memang tidak ada, misalnya `goerli`. Keputusan Riko.

```bash
(cd agent && npm test && npm run typecheck)
(cd frontend && npm test && npm run test:tampilan)
```

Situs mainnet: build terpisah dengan `VITE_JARINGAN=mainnet` dan `VITE_SITUS_RESMI=<domain mainnet>` (misalnya project
Vercel kedua). Build menolak jalan selama alamat belum diisi. Sebelum dibuka untuk umum, teks landing yang masih
menyebut testnet dan MockQUSDC perlu disesuaikan (di luar tahap ini).

## 6. Nyalakan keeper dan bot

Ikuti `docs/jalankan-server.md` bagian A (laptop) atau C (server), dengan jaringan `mainnet`. Pastikan:

```bash
systemctl --user status kocok-keeper@mainnet kocok-layanan@mainnet
curl -s http://127.0.0.1:8787/health     # network mainnet, alarmAdmin aktif, lastIndexedBlock bertambah
journalctl --user -u kocok-keeper@mainnet -n 20    # "keeper mulai" dengan alamat keeper mainnet
```

Keeper mainnet memakai batas gas 10 gwei (batas testnet 1 gwei akan menolak semua draw karena gas mainnet 1,125 gwei).

## 7. Grup uji

Parameter: 3 anggota, setoran 1 QUSDC, waktu setor 24 jam, waktu buka amplop 12 jam, coverage 100%, jaminan minimal
1 QUSDC, upah kocok 1%.

**Lama siklus: 3 putaran x 36 jam = 4,5 hari** sejak grup penuh. Kalau grup penuh 21 November pagi, putaran terakhir
dikocok sekitar 25 November sore. Mulai paling lambat 24 November supaya selesai sebelum 30 November.

Lewat aplikasi mainnet (disarankan, sekalian uji UX): ketua membuat grup dengan parameter di atas, lalu anggota 2 dan
3 gabung lewat tautan grup. Kalau aplikasi mainnet belum siap, ketua bisa membuat grup lewat `cast`:

```bash
K=<ALAMAT_KOCOK>; Q=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5
cast send $Q "approve(address,uint256)" $K 5000000 --rpc-url qie_mainnet --account <akun-ketua>
# size, setoran, jaminan minimal, waktu setor, waktu buka, fee bps, coverage bps
cast send $K "createGroup(uint8,uint256,uint256,uint32,uint32,uint16,uint16)" 3 1000000 1000000 86400 43200 100 10000 --rpc-url qie_mainnet --account <akun-ketua>
cast call $K "groupCount()(uint256)" --rpc-url qie_mainnet       # nomor grup
cast send $K "join(uint256,uint256)" <ID> 1000000 --rpc-url qie_mainnet --account <akun-ketua>
```

Setor dan buka amplop sebaiknya lewat aplikasi, karena rahasia amplop dibuat dari tanda tangan dompet. Selama siklus,
pantau: pengingat Telegram sampai, keeper mengocok dalam satu sampai dua blok setelah batas (lihat log
`blok pertama lewat batas`), dan tidak ada alarm `Draw terlambat`.

## 8. Setelah selesai

Setiap anggota menekan Tarik di aplikasi (klaim hadiah dan tarik jaminan). Pindahkan fee QUSDC keeper kalau perlu
(README bagian 4, dengan `qie_mainnet` dan alamat QUSDC asli).

## 9. Cek saldo di akhir

```bash
Q=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5; K=<ALAMAT_KOCOK>; R=qie_mainnet
for a in <ANGGOTA_1> <ANGGOTA_2> <ANGGOTA_3> <KEEPER_MAINNET>; do
  echo "$a QUSDC $(cast call $Q 'balanceOf(address)(uint256)' $a --rpc-url $R)  QIE $(cast balance $a --ether --rpc-url $R)"
done
echo "Kocok QUSDC $(cast call $Q 'balanceOf(address)(uint256)' $K --rpc-url $R)"   # harus 0 setelah semua menarik
```

Bandingkan dengan saldo sebelum grup dibuat (catat di langkah 1). Selisih anggota yang setor tertib seharusnya hanya
upah kocok; jumlah selisih semua anggota ditambah fee keeper harus 0. Saldo QUSDC dalam satuan terkecil:
`1000000` = 1 QUSDC.

## Ringkasan yang menunggu dana

| Langkah | Butuh |
|---|---|
| 1. Beli dan bagikan dana | uang sungguhan |
| 3. Deploy Kocok | 0,05 QIE di `qie-dev` |
| 4. Uji blockhash | QIE di `qie-dev` |
| 5. Isi alamat, tes, keputusan tes `jaringan lain ditolak` | alamat dari langkah 3 |
| 6. Keeper dan bot mainnet | alamat dari langkah 3, QIE di keeper |
| 7 sampai 9. Grup uji | QIE dan QUSDC di 3 dompet anggota |

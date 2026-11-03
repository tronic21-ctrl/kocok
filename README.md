# Kocok

Arisan on-chain dengan jaminan berjalan dan kocok bareng. Uang dipegang kontrak, bukan ketua.

Aturan lengkapnya ada di [SPEC.md](SPEC.md).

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

- **Satu tugas, satu commit.** Contoh: `git commit -m "feat: computeWithholding"`. Riwayat commit ini menunjukkan ke juri bahwa kodenya dikerjakan bertahap selama hackathon.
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
| QIE mainnet | https://evm-rpc.qie.digital | 1990 |

Alamat resmi testnet, dideploy di blok 9542807 dengan fase setor minimal 1 jam (3600 detik) dan fase buka minimal 30 menit (1800 detik):

| Kontrak | Alamat |
|---|---|
| Kocok | `0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A` |
| MockQUSDC | `0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4` |
| Deployer | `0x3E484f4F1A82a17f1fa3EaBcE5559E1955a8926F` |

Explorer: https://testnet.qie.digital/address/0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A

Di mainnet nanti, deploy dengan alamat QUSDC asli yang sudah diverifikasi. Default mainnet adalah fase setor minimal 24 jam dan fase buka minimal 12 jam, dan skrip menolak nilai yang lebih kecil:

```bash
QUSDC_ADDRESS=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5 forge script script/Deploy.s.sol --rpc-url qie_mainnet --account qie-dev --broadcast
```

Sebelum deploy mainnet, periksa ulang siapa yang memegang peran admin dan `VAULT_ROLE` di QUSDC (lihat bagian Token di SPEC), dan mulai dengan jumlah kecil.

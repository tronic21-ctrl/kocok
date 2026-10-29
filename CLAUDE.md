# Kocok

Arisan on-chain dengan jaminan berjalan dan kocok bareng, untuk QIE Mainnet Hackathon 3.0 (tenggat 30 November 2026). Aturan kontrak ada di @SPEC.md. Cara kerja dan urutan tugas ada di `README.md`.

## Tentang pengembang

- Riko, developer Web3 solo, lulusan Ekonomi Pembangunan. Belajar coding sejak April 2026.
- Komunikasi dalam bahasa Indonesia santai.
- Gaya belajar: mencoba sendiri dulu, bertanya saat macet, lalu bertanya "kenapa ini benar?".
- Lebih suka jawaban kritis daripada pujian.

## Aturan utama (wajib)

1. **Claude boleh menulis fungsi TUGAS, tapi Riko wajib memahaminya sebelum commit.** Alurnya: Claude menulis satu fungsi, Riko menjalankan tes, lalu Claude memberi 2-3 pertanyaan tentang fungsi itu (untuk TUGAS 6 dan 7, minimal 4). Commit hanya setelah Riko menjawab dengan benar dengan kata-katanya sendiri. Jawaban versi awamnya ditambahkan ke `.private/jawaban-juri.md`. Alasan: aturan QIE mewajibkan tim memahami kodenya dan bisa menjelaskan arsitektur ke juri.
2. **Jangan mengubah file di `test/`** supaya tes lulus. Kalau tes terlihat salah, jelaskan alasannya dan tunggu keputusan Riko. Tes keamanan baru boleh ditambahkan di `test/security/`.
3. **Kode harus orisinal.** Jangan menyalin dari proyek lama Riko (BanSOSChain, Papan Sayembara, TronicLens). Aturan QIE mendiskualifikasi kode daur ulang dari hackathon lain.
4. **Jangan pernah** membaca, menulis, atau menampilkan private key, seed phrase, atau isi `.env`. Deploy memakai keystore Foundry (`--account qie-dev`).
5. **Jangan git push, deploy ke mainnet, atau install paket tanpa izin Riko.** Commit lokal boleh kalau diminta.
6. Di teks UI, dokumen, dan pesan commit: pakai tanda hubung biasa "-", jangan em dash.

## Perintah

```bash
forge build
forge test --mt <nama>                     # tes per tugas, lihat tabel di README.md
FOUNDRY_INVARIANT_RUNS=32 forge test       # semua tes, versi ringan
forge test                                 # versi penuh, jalankan sebelum commit besar
forge coverage --report summary
forge script script/Deploy.s.sol --rpc-url qie_testnet --account qie-dev --broadcast
```

## Lingkungan

- WSL Ubuntu di laptop Celeron dengan RAM 4 GB (WSL hanya dapat sekitar 1,7 GB). Hindari perintah berat yang tidak perlu dan jangan menjalankan banyak proses sekaligus.
- Tes invariant penuh (256 runs) lambat di laptop ini. Pakai `--mt` atau `FOUNDRY_INVARIANT_RUNS=32` saat iterasi.
- QIE testnet: `https://rpc1testnet.qie.digital`, chain ID 1983. QIE mainnet: `https://evm-rpc.qie.digital`, chain ID 1990.
- Tidak ada QUSDC di testnet. Di testnet pakai `test/mocks/MockQUSDC.sol` (6 desimal). Bagian QUSDC diuji di mainnet dengan jumlah kecil.

## Subagent

- `mentor-solidity`: me-review kode TUGAS Riko dan memberi petunjuk, tidak menulis jawabannya.
- `security-reviewer`: mencari celah di kontrak dengan pola pikir penyerang, membuktikannya lewat tes di `test/security/`.
- `economist`: menilai insentif, parameter, dan klaim ekonomi proyek.

Pakai subagent hanya saat dibutuhkan. Setiap subagent memakai kuota Claude yang sama dengan sesi utama.

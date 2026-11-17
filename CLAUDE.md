# Kocok

Arisan on-chain dengan jaminan berjalan dan kocok bareng, untuk QIE Mainnet Hackathon 3.0 (tenggat 30 November 2026). Aturan kontrak ada di @SPEC.md. Cara kerja dan urutan tugas ada di `README.md`.

## Tentang pengembang

- Riko, developer Web3 solo, lulusan Ekonomi Pembangunan. Belajar coding sejak April 2026.
- Komunikasi dalam bahasa Indonesia santai.
- Gaya belajar: mencoba sendiri dulu, bertanya saat macet, lalu bertanya "kenapa ini benar?".
- Lebih suka jawaban kritis daripada pujian.

## Aturan utama (wajib)

1. **Mode kerja per lapisan.** Claude mengerjakan satu lapisan besar sampai selesai (kontrak, lalu agent dan indexer, lalu frontend), termasuk tes, dengan commit kecil per langkah logis. Di akhir lapisan Claude berhenti dan membuat laporan di `docs/laporan-lapisan-N.md` berisi: ringkasan bahasa awam, diagram alur Mermaid, 5 keputusan penting dan alasannya, risiko yang diketahui, daftar hal yang harus dicoba Riko, dan 10 pertanyaan juri dengan jawaban awam (pertanyaan juri disalin ke `.private/jawaban-juri.md`). Lapisan berikutnya baru dimulai setelah Riko selesai review. Alasan: aturan QIE mewajibkan tim memahami kode dan menjelaskan arsitektur ke juri; pemahaman dibangun lewat review.
2. **File tes yang sudah ada tidak boleh diubah** supaya lulus. Kalau tes terlihat salah, jelaskan alasannya dan tunggu keputusan Riko. Tes baru boleh ditambah, dan tes keamanan ditaruh di `test/security/`.
3. **Kode harus orisinal.** Jangan menyalin dari proyek lama Riko (BanSOSChain, Papan Sayembara, TronicLens). Aturan QIE mendiskualifikasi kode daur ulang dari hackathon lain.
4. **Jangan pernah** membaca, menulis, atau menampilkan private key, seed phrase, atau isi `.env`. Deploy memakai keystore Foundry (`--account qie-dev`).
5. **Claude tidak pernah menjalankan git push.** Push selalu dilakukan Riko secara manual. Claude boleh menyiapkan perintah deploy testnet, tapi Riko yang menjalankannya (password keystore). Deploy mainnet dan install paket baru tetap harus izin Riko.
6. Di teks UI, dokumen, dan pesan commit: pakai tanda hubung biasa "-", jangan em dash.
7. **Lapisan baru hanya dimulai kalau Riko menulis "mulai lapisan N".** Perubahan aturan bukan perintah untuk mulai bekerja.
8. **Kontrak dibekukan.** Tidak ada fitur baru di `src/Kocok.sol`, hanya perbaikan bug. Lapisan 2 dan seterusnya bekerja di luar kontrak.
9. **Jangan pernah memakai `npx` atau `npm` sebelum `source scripts/dev-env.sh`** (dari root repo) di shell yang sama. Tanpa itu, `npx` versi Windows yang jalan dan bisa mengunduh paket asing dari internet. Untuk menjalankan alat, pakai `npm run <script>` dari `package.json` (misalnya `npm run typecheck`, `npm test`, `npm run build`), atau `npm exec --no -- <alat>` yang gagal kalau alatnya tidak terpasang. Jangan pakai `npx <alat>`.
10. **Simulasi uang wajib dijalankan sebelum melapor** kalau perubahan menyentuh angka atau teks uang (label "Bisa ditarik", hadiah, jaminan, utang, denda, status yang menyebut nominal, atau logika di `frontend/src/logika/` dan `agent/src/` yang menghitungnya). Perintahnya satu: `source scripts/dev-env.sh && cd frontend && npm run uji:simulasi`. Perintah itu menjalankan 13 kasus di anvil dan menarik uang betul-betul untuk memastikan angka di teks aplikasi dan Telegram sama dengan token yang benar-benar masuk; kalau ada yang beda, perintahnya gagal. Jalankan sekali di akhir pekerjaan, bukan setiap commit. Perintah ini menulis ulang tabel di `docs/prediksi-grup-2.md`, jadi sertakan hasilnya di commit.
11. **Tes sebelum commit dan sebelum push.** Sebelum commit: kalau mengubah file di `agent/`, jalankan seluruh `npm test` di `agent/` (sekitar 2 menit); kalau mengubah `frontend/src/`, jalankan seluruh `npm test` di `frontend/`. Jangan menebak tes mana yang terdampak, karena ada tes yang membaca isi file sumber. Untuk kontrak pakai `forge test --mt <nama>`, dan jalankan juga `npm run test:tampilan` kalau menyentuh tampilan. Sebelum push, jalankan `npm test` lalu `npm run test:tampilan` di `frontend/` sesudah `source scripts/dev-env.sh`, dan keduanya harus lulus. Commit hanya kalau kode keluar perintah tes 0, bukan sekadar karena ada keluaran. Keluaran lengkap, termasuk pesan galat, tersimpan di `frontend/hasil-tes.txt` dan `frontend/hasil-tampilan.txt`, termasuk penyebab asli galat (`[cause]`).

## Perintah

```bash
forge build
forge test --mt <nama>                     # tes per tugas, lihat tabel di README.md
FOUNDRY_INVARIANT_RUNS=32 forge test       # semua tes, versi ringan
forge test                                 # versi penuh, jalankan sebelum commit besar
forge coverage --report summary
forge script script/Deploy.s.sol --rpc-url qie_testnet --account qie-dev --broadcast

# frontend (dari root repo, sesudah source scripts/dev-env.sh)
cd frontend && npm test                    # tes unit dan tes anvil
cd frontend && npm run test:tampilan       # vite build lalu tes Chrome headless, berurutan
```

## Lingkungan

- WSL Ubuntu di laptop Celeron dengan RAM 4 GB (WSL hanya dapat sekitar 1,7 GB). Hindari perintah berat yang tidak perlu dan jangan menjalankan banyak proses sekaligus.
- Tes invariant penuh (256 runs) lambat di laptop ini. Pakai `--mt` atau `FOUNDRY_INVARIANT_RUNS=32` saat iterasi.
- QIE testnet: `https://rpc1testnet.qie.digital`, chain ID 1983. QIE mainnet: `https://rpc1mainnet.qie.digital` (juga rpc2, rpc4, rpc5; rpc3 tidak dipakai), chain ID 1990, explorer `https://mainnet.qie.digital`. Sumber: https://docs.qie.digital/getting-started-with-qie-blockchain/4.-access-mainnet-or-testnet
- Tidak ada QUSDC di testnet. Di testnet pakai `test/mocks/MockQUSDC.sol` (6 desimal). Bagian QUSDC diuji di mainnet dengan jumlah kecil.

## Subagent

- `mentor-solidity`: me-review kode TUGAS Riko dan memberi petunjuk, tidak menulis jawabannya.
- `security-reviewer`: mencari celah di kontrak dengan pola pikir penyerang, membuktikannya lewat tes di `test/security/`.
- `economist`: menilai insentif, parameter, dan klaim ekonomi proyek.

Pakai subagent hanya saat dibutuhkan. Setiap subagent memakai kuota Claude yang sama dengan sesi utama.

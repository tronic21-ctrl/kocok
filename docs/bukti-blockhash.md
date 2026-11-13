# Bukti: `blockhash` bernilai 0 di QIE testnet

## Tujuan uji

Cara cadangan undian Kocok memakai `keccak256(blockhash(block.number - 1), groupId, round)` sebagai seed kalau tidak ada
calon yang membuka amplop (`_pickWinner` di `src/Kocok.sol`). Di Ethereum, `blockhash` blok sebelumnya selalu berisi hash
asli, jadi pemanggil `draw` bisa memilih blok yang hasilnya menguntungkan. Pertanyaannya: apa nilai `blockhash` di QIE?

`eth_call` yang menjalankan `blockhash(block.number - 1)` di QIE testnet mengembalikan 0, tapi `eth_call` belum tentu
sama dengan transaksi asli. Jadi uji ini memakai transaksi asli yang mencatat nilai `blockhash` ke dalam event.

## Kode

`script/UjiBlockhash.sol`:

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
contract UjiBlockhash {
    event Hash(uint256 indexed nomor, bytes32 sebelum, bytes32 duaSebelum);
    function catat() external { emit Hash(block.number, blockhash(block.number - 1), blockhash(block.number - 2)); }
    function lihat() external view returns (bytes32) { return blockhash(block.number - 1); }
}
```

## Hasil (QIE testnet, chain ID 1983, 13 November 2026)

| | |
|---|---|
| Kontrak penguji | `0x5318C69DEEd11B5b518CaC5c6d8b6237136A0754` |
| Transaksi `catat()` | `0x5157ee56faf3767ee09bba7c9225c9b35272f35dbb4a6dba0a4253c47eb3d209` |
| Blok | 9723746 (topic `nomor` = `0x945f62`) |
| `sebelum` = `blockhash(9723745)` di log | `0x000...000` |
| `duaSebelum` = `blockhash(9723744)` di log | `0x000...000` |
| Hash blok 9723745 menurut RPC (`eth_getBlockByNumber`) | `0xf4d4e535a6a143c05b7723fa4b44e32039d5751b2c2e1f357bbe8a624d277f55` |
| Hash blok 9723744 menurut RPC | `0x43bd9395f9dfc8666a888688ff58767d129702ec877afc2f6ea0375b4c64edda` |

Di transaksi asli, opcode `BLOCKHASH` mengembalikan 0, walau RPC menampilkan hash blok yang tidak nol. Data di atas
dicek ulang dengan membaca receipt transaksi dan blok lewat rpc1testnet.

## Bukti pendukung: grup 1 putaran 1

Grup 1 di testnet diundi dengan cara cadangan di putaran 1 dengan 3 calon (urut `g.members`):
`0x4143...cbA7`, `0x01C8...7752`, `0x5A0b...ba32`. Draw ada di blok 9642101.

- Kalau `blockhash` = 0, rumus `_pickWinner` memilih `0x5A0b...ba32`.
- Kalau `blockhash` = hash asli blok 9642100 (`0xcb3253...6cee`), rumus memilih `0x4143...cbA7`.
- Pemenang sebenarnya di event `Drawn`: `0x5A0b...ba32`.

Peluang kebetulannya 1 banding 3. Bersama hasil kontrak penguji, ini konsisten: `blockhash` di QIE testnet bernilai 0.
Grup 2 dan grup 3 putaran 2 juga diundi dengan cara cadangan, tapi hanya dengan satu calon, jadi tidak membedakan.

## Akibatnya untuk Kocok

- Seed cara cadangan di QIE testnet hanya bergantung pada `groupId` dan `round`. Pemenangnya bisa dihitung siapa pun sejak
  grup dibuat, dan tidak berubah walau kocok terlambat atau dipanggil orang lain.
- Di jaringan dengan `blockhash` asli, pemanggil `draw` bisa memilih blok. Kedua perilaku didokumentasikan sebagai risiko
  yang diakui di `test/security/KocokCadangan.t.sol`.
- Kontrak beku, jadi penanganannya di luar kontrak: teks cara cadangan yang jujur dan ajakan membuka amplop. Cukup satu
  calon membuka supaya undian memakai rahasia yang dibuka, bukan cara cadangan.

## Cara mengulang

Dari root repo. Deploy dan kirim transaksi dijalankan Riko, karena butuh password keystore:

```bash
source scripts/dev-env.sh
forge create script/UjiBlockhash.sol:UjiBlockhash --rpc-url qie_testnet --account qie-dev --broadcast
cast send <ALAMAT> "catat()" --rpc-url qie_testnet --account qie-dev
cast receipt <TX> --rpc-url qie_testnet                       # lihat data log: sebelum dan duaSebelum
cast block <NOMOR_BLOK_TX - 1> --field hash --rpc-url qie_testnet # hash menurut RPC, untuk dibandingkan
```

Untuk mengecek tanpa transaksi (hanya `eth_call`, belum tentu sama dengan transaksi asli):

```bash
cast call <ALAMAT> "lihat()(bytes32)" --rpc-url qie_testnet
```

## Belum dicek

**Mainnet QIE (chain ID 1990) belum dicek.** Uji yang sama perlu diulang di mainnet sebelum klaim apa pun tentang cara
cadangan di mainnet (Lapisan 4). Sampai saat itu, teks aplikasi memakai kalimat yang benar di jaringan mana pun: "Cara
cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok."

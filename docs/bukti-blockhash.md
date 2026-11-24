# Bukti: `blockhash` bernilai 0 di QIE testnet dan mainnet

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

## Hasil (QIE mainnet, chain ID 1990, 24 November 2026)

Kode penguji sama, dideploy dan dipanggil Riko dari dompet deploy mainnet.

| | |
|---|---|
| Kontrak penguji | `0x062435F387d5F238d243fc9d990FdeeF4e987E6B` |
| Transaksi deploy penguji | `0xda0c4fdc825c48018ceb4c8dfb59f66fbe45972de27966747b2bf584f15c3346` |
| Transaksi `catat()` | `0xf056666f40cc39a2910bca92695196c03c9114ff6c46f0e0a742c7c5b6c4d4aa` |
| Blok | 12139663 |
| `sebelum` = `blockhash(12139662)` di log | `0x000...000` |
| `duaSebelum` = `blockhash(12139661)` di log | `0x000...000` |
| Hash blok 12139662 menurut RPC (`cast block`) | `0x5737bdbe4448924bf502f0856fb82693c3eeafe10fac6bdaffd7ec527ac3268a` |

Sama dengan testnet: di transaksi asli, opcode `BLOCKHASH` mengembalikan 0, walau RPC menampilkan hash blok yang
tidak nol.

**Kesimpulan:** `blockhash` di QIE mainnet juga 0. Seed cara cadangan undian di mainnet hanya bergantung pada `groupId`
dan `round`, jadi pemenangnya bisa dihitung sejak awal, tapi tidak bisa dipilih pemanggil `draw` lewat pemilihan blok.
Perilakunya sama dengan testnet.

## Bukti pendukung: grup 1 putaran 1

Grup 1 di testnet diundi dengan cara cadangan di putaran 1 dengan 3 calon (urut `g.members`):
`0x4143...cbA7`, `0x01C8...7752`, `0x5A0b...ba32`. Draw ada di blok 9642101.

- Kalau `blockhash` = 0, rumus `_pickWinner` memilih `0x5A0b...ba32`.
- Kalau `blockhash` = hash asli blok 9642100 (`0xcb3253...6cee`), rumus memilih `0x4143...cbA7`.
- Pemenang sebenarnya di event `Drawn`: `0x5A0b...ba32`.

Peluang kebetulannya 1 banding 3. Bersama hasil kontrak penguji, ini konsisten: `blockhash` di QIE testnet bernilai 0.
Grup 2 dan grup 3 putaran 2 juga diundi dengan cara cadangan, tapi hanya dengan satu calon, jadi tidak membedakan.

## Akibatnya untuk Kocok

- Seed cara cadangan di QIE testnet dan mainnet hanya bergantung pada `groupId` dan `round`. Pemenangnya bisa dihitung siapa pun sejak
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

## Sudah dicek di mainnet

Bagian ini dulu bernama "Belum dicek": uji mainnet ditunda sampai Kocok dideploy. Hasilnya ada di bagian "Hasil (QIE
mainnet)" di atas. Teks aplikasi tetap memakai kalimat yang benar di jaringan mana pun: "Cara cadangan lebih lemah:
hasilnya bisa diketahui atau diatur sebelum kocok." Di QIE, "diketahui" berarti pemenang cara cadangan bisa dihitung
sejak grup dibuat. "Diatur" tetap benar walau pemanggil `draw` tidak bisa memilih blok, karena pemenang dipilih dari
daftar calon dengan `seed % jumlah calon`: yang sudah tahu hasilnya bisa mengubah daftar itu, misalnya dengan sengaja
tidak setor saat jaminannya tidak cukup supaya masuk antrean (calon berkurang satu), atau mengatur urutan bergabung.
Pembuat grup juga bisa menunggu atau membuat grup lain dulu supaya grupnya mendapat `groupId` yang menguntungkan.

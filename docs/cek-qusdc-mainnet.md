# Cek QUSDC mainnet (baca saja)

Dicek 15 November 2026 sekitar blok 11.915.000 QIE mainnet (chain ID 1990), lewat `https://rpc1mainnet.qie.digital`
dan explorer `https://mainnet.qie.digital`. Tidak ada transaksi; semua lewat `cast call`, `cast storage`, `cast code`, dan
API baca explorer.

Alamat: QUSDC `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`

## Ringkasan

| Pertanyaan | Jawaban | Bukti |
|---|---|---|
| Desimal | 6 | `decimals()` = `6` |
| Nama dan simbol | QUSDC / QUSDC | `name()`, `symbol()` |
| Total suplai | 9.022,132 QUSDC | `totalSupply()` = `9022132000` |
| Kode terverifikasi? | Ya, di explorer (sebagian: metadata compiler tidak sama persis) | `is_verified: true`, `is_fully_verified: false`, solc 0.8.20, tanpa optimizer |
| Proxy (bisa di-upgrade)? | Tidak | Slot EIP-1967 implementation, admin, dan beacon semuanya 0; explorer `proxy_type: null`; bytecode tidak berisi opcode `DELEGATECALL` atau `SELFDESTRUCT` |
| Owner | Tidak ada `owner()` | `owner()` revert; kontrak memakai `AccessControl`, bukan `Ownable` |
| Bisa pause? | Tidak | Tidak ada fungsi pause di kode; `paused()` revert |
| Blacklist? | Tidak | Tidak ada fungsi blacklist di kode |
| Mint | Ya, oleh pemegang `VAULT_ROLE`, ke alamat mana pun, tanpa batas | `mint(address,uint256) onlyRole(VAULT_ROLE)` |
| Burn dari alamat lain | Ya, oleh pemegang `VAULT_ROLE`, dari alamat mana pun, tanpa izin pemilik | `burn(address from, uint256) onlyRole(VAULT_ROLE)` memanggil `_burn(from, ...)` langsung |
| Peran yang ada | `DEFAULT_ADMIN_ROLE` (`0x00...00`) dan `VAULT_ROLE` (`0x31e02100...d959`) | Kode, dan event `RoleGranted` |
| Pemegang `DEFAULT_ADMIN_ROLE` | `0xe1acec6312eb701D4A14De700CCec8DeE17a8D28`, dompet biasa (kode 0 byte), pembuat QUSDC | `hasRole(0x00, 0xe1ac...)` = `true`; `cast codesize` = 0 |
| Pemegang `VAULT_ROLE` | Hanya QUSDVault `0xdc20f1fee9e03184ddabcce96f01e3c570e43d45` | `hasRole(VAULT_ROLE, 0xdc20...)` = `true`; satu-satunya event `RoleGranted` untuk peran ini |
| Admin `VAULT_ROLE` | `DEFAULT_ADMIN_ROLE` | `getRoleAdmin(VAULT_ROLE)` = `0x00...00`; tidak ada event `RoleAdminChanged` |
| Peran pernah dicabut? | Tidak | Tidak ada event `RoleRevoked` |
| Cadangan | QUSDVault mengunci 9.022,132 WUSDC, sama dengan total suplai QUSDC | `invariantHolds()` = `true`, `totalLockedWUSDC()` = `9022132000`; WUSDC `0xA6d5BadE588699aD37dc29110aca0852575e26cb` (6 desimal) |

## Kode kontrak QUSDC (dari explorer)

Bagian di luar pustaka OpenZeppelin v5.1.0 (ERC20, AccessControl) hanya ini:

```solidity
contract QUSDC is ERC20, AccessControl {
    bytes32 public constant VAULT_ROLE = keccak256("VAULT_ROLE");

    constructor() ERC20("QUSDC", "QUSDC") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function decimals() public pure override returns (uint8) { return 6; }

    function mint(address to, uint256 amount) external onlyRole(VAULT_ROLE) { _mint(to, amount); }

    function burn(address from, uint256 amount) external onlyRole(VAULT_ROLE) { _burn(from, amount); }
}
```

QUSDVault (pemegang `VAULT_ROLE`, juga terverifikasi, tanpa proxy dan tanpa admin) hanya punya `depositAndMint` (tarik
WUSDC, cetak QUSDC 1:1 ke pengirim) dan `burnAndWithdraw` (bakar QUSDC **milik pengirim sendiri**, kembalikan WUSDC).
Jadi selama peran tidak berubah, tidak ada jalur yang bisa membakar saldo Kocok.

## Event peran (semua yang pernah ada)

| Blok | Transaksi | Peran | Akun | Oleh |
|---|---|---|---|---|
| 5.244.996 | `0x847cf63e...0e07` (deploy QUSDC) | `DEFAULT_ADMIN_ROLE` | `0xe1ac...8d28` | `0xe1ac...8d28` |
| 5.245.201 | `0x53c918d3...4239` | `VAULT_ROLE` | `0xdc20...3d45` (QUSDVault) | `0xe1ac...8d28` |

## Artinya untuk Kocok

- **Yang tidak ada:** pause, blacklist, upgrade, dan biaya transfer. QUSDC tidak bisa membekukan Kocok atau satu anggota,
  dan kodenya tidak bisa diganti diam-diam.
- **Risiko yang ada:** admin QUSDC adalah satu dompet biasa. Dompet itu bisa memberi `VAULT_ROLE` ke alamat mana pun
  (termasuk dirinya), lalu mencetak QUSDC tanpa cadangan atau **membakar QUSDC dari alamat Kocok tanpa izin**. Kalau
  itu terjadi, saldo Kocok lebih kecil dari kewajibannya dan sebagian penarikan gagal. Kontrak Kocok tidak bisa
  mencegahnya. Ini sama dengan catatan "Risiko terbuka: admin QUSDC" di SPEC bagian Token, dan sekarang sudah
  dibuktikan dari kode dan peran on-chain.
- **Mitigasi:** mainnet dipakai dengan jumlah kecil, dan cek peran diulang sebelum deploy (perintah di bawah). Kalau
  `VAULT_ROLE` sudah dipegang alamat lain selain QUSDVault, jangan deploy dulu.

Usulan kalimat kartu risiko landing (belum diubah, karena tampilan di luar cakupan tahap ini):

> Setoran memakai token QUSDC. Token ini tidak bisa dibekukan dan tidak punya daftar blokir, tapi pengelolanya (satu
> dompet admin) bisa memberi kuasa mencetak token dan membakar token dari alamat mana pun, termasuk saldo Kocok. Karena
> itu di mainnet kami mulai dengan jumlah kecil.

## Cara mengulang (gratis, tanpa password)

```bash
source scripts/dev-env.sh
R=https://rpc1mainnet.qie.digital
Q=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5
VAULT_ROLE=0x31e0210044b4f6757ce6aa31f9c6e8d4896d24a755014887391a926c5224d959
cast call $Q "decimals()(uint8)" --rpc-url $R
cast call $Q "hasRole(bytes32,address)(bool)" 0x0000000000000000000000000000000000000000000000000000000000000000 0xe1acec6312eb701d4a14de700ccec8dee17a8d28 --rpc-url $R
cast call $Q "hasRole(bytes32,address)(bool)" $VAULT_ROLE 0xdc20f1fee9e03184ddabcce96f01e3c570e43d45 --rpc-url $R
cast storage $Q 0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc --rpc-url $R   # slot implementasi proxy, harus 0
# semua pemberian peran: harus tetap 2 baris di atas
curl -s "https://mainnet.qie.digital/api?module=logs&action=getLogs&address=$Q&topic0=0x2f8788117e7eff1d82e926ec794901d17c78024a50270940304540a733656f0d&fromBlock=0&toBlock=latest"
# pencabutan peran (RoleRevoked) dan pergantian admin peran (RoleAdminChanged)
curl -s "https://mainnet.qie.digital/api?module=logs&action=getLogs&address=$Q&topic0=0xf6391f5c32d9c69d2a47ea670b442974b53935d1edc7fd64eb21e047a839171b&fromBlock=0&toBlock=latest"
curl -s "https://mainnet.qie.digital/api?module=logs&action=getLogs&address=$Q&topic0=0xbd79b86ffe0ab8e8776151514217cd7cacd52c909f66475c3af44e129f0b00ff&fromBlock=0&toBlock=latest"
cast call 0xdc20f1fee9e03184ddabcce96f01e3c570e43d45 "invariantHolds()(bool)" --rpc-url $R
```

Catatan: `is_fully_verified: false` berarti explorer mencocokkan bytecode kecuali bagian metadata compiler. Logika
kontraknya sama; yang berbeda biasanya hanya hash metadata (misalnya beda path file saat kompilasi). Cadangan WUSDC di
balik QUSDVault (jembatan dari Ethereum) belum diperiksa.

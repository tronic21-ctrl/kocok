// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {Kocok} from "../src/Kocok.sol";

interface IPeran {
    function hasRole(bytes32 role, address account) external view returns (bool);
}

/// @notice Deploy Kocok ke QIE mainnet dengan QUSDC asli. Semua cek berjalan SEBELUM transaksi apa pun disiarkan,
///         jadi kalau satu cek gagal, tidak ada QIE yang terpakai. Langkah lengkap ada di docs/mainnet.md.
///
///         Dompet deploy khusus mainnet yang hanya berisi QIE untuk gas (saran tim QIE), bukan qie-dev. Perintah
///         lengkap, termasuk pengaturan gas supaya cukup dengan 0,01 QIE, ada di docs/mainnet.md tahap A.
contract DeployMainnet is Script {
    uint256 public constant CHAIN_ID = 1990;
    /// @dev QUSDC asli, dicek di docs/cek-qusdc-mainnet.md
    address public constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;
    /// @dev Satu-satunya pemegang VAULT_ROLE QUSDC saat dicek (QUSDVault), dan admin QUSDC (dompet biasa)
    address public constant QUSD_VAULT = 0xdC20F1fee9e03184ddabcCe96F01E3c570E43D45;
    address public constant QUSDC_ADMIN = 0xe1acec6312eb701D4A14De700CCec8DeE17a8D28;
    bytes32 public constant VAULT_ROLE = keccak256("VAULT_ROLE");

    uint256 public constant MIN_PERIOD = 86_400; // 24 jam
    uint256 public constant MIN_REVEAL_WINDOW = 43_200; // 12 jam

    /// @dev Deploy Kocok memakai 5.281.684 gas (diukur di salinan lokal mainnet, 15 November 2026). Dengan
    ///      --gas-estimate-multiplier 110 dan --with-gas-price 1,25 gwei, saldo yang harus ada saat kirim sekitar
    ///      0,0073 QIE dan yang terpakai sekitar 0,006 QIE (base fee 1 gwei + tip 0,125 gwei). Pengaturan bawaan forge
    ///      (x1,3 dan 2 gwei) butuh sekitar 0,0137 QIE, jadi docs/mainnet.md memakai pengaturan eksplisit.
    uint256 public constant MIN_SALDO_DEPLOYER = 0.01 ether;

    /// @dev Pengirim bawaan Foundry kalau --account lupa diisi
    address public constant PENGIRIM_BAWAAN = 0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38;
    /// @dev qie-dev (deployer testnet). Mainnet memakai dompet deploy khusus yang hanya berisi QIE untuk gas.
    address public constant QIE_DEV = 0x3E484f4F1A82a17f1fa3EaBcE5559E1955a8926F;

    function run() external returns (Kocok kocok) {
        (, address deployer,) = vm.readCallers();
        cekSebelumBroadcast(block.chainid, deployer);
        console.log("Semua cek lulus. Deployer:", deployer);
        console.log("Saldo deployer (wei):", deployer.balance);

        vm.startBroadcast(deployer);
        kocok = new Kocok(IERC20(QUSDC), MIN_PERIOD, MIN_REVEAL_WINDOW);
        vm.stopBroadcast();

        cekSesudahDeploy(kocok);
        console.log("Kocok:", address(kocok));
        console.log("Token:", address(kocok.token()));
        console.log("Fase setor minimal (detik):", kocok.MIN_PERIOD());
        console.log("Fase buka minimal (detik):", kocok.MIN_REVEAL_WINDOW());
        console.log("Catat blok transaksi deploy dari broadcast/DeployMainnet.s.sol/1990/run-latest.json");
    }

    /// @notice Semua syarat sebelum deploy. Public supaya bisa dites di test/DeployMainnet.t.sol.
    function cekSebelumBroadcast(uint256 chainId, address deployer) public view {
        require(chainId == CHAIN_ID, "Bukan QIE mainnet: chain ID harus 1990");
        require(deployer != PENGIRIM_BAWAAN, "Deployer belum dipilih: tambahkan --account kocok-deployer-mainnet");
        require(deployer != QIE_DEV, "Jangan pakai qie-dev di mainnet: pakai dompet deploy khusus (docs/mainnet.md A1)");
        require(QUSDC.code.length > 0, "QUSDC tidak punya kode di alamat ini");
        require(IERC20Metadata(QUSDC).decimals() == 6, "QUSDC harus 6 desimal");
        require(keccak256(bytes(IERC20Metadata(QUSDC).symbol())) == keccak256("QUSDC"), "Simbol token bukan QUSDC");
        // peran berubah = risiko berubah: berhenti dan cek ulang docs/cek-qusdc-mainnet.md
        require(IPeran(QUSDC).hasRole(VAULT_ROLE, QUSD_VAULT), "VAULT_ROLE tidak lagi di QUSDVault, cek ulang peran QUSDC");
        require(!IPeran(QUSDC).hasRole(VAULT_ROLE, QUSDC_ADMIN), "Admin QUSDC memberi dirinya VAULT_ROLE, jangan deploy");
        require(deployer.balance >= MIN_SALDO_DEPLOYER, "Saldo QIE deployer kurang dari 0,01 QIE");
    }

    function cekSesudahDeploy(Kocok kocok) public view {
        require(address(kocok.token()) == QUSDC, "Token Kocok bukan QUSDC");
        require(kocok.MIN_PERIOD() == MIN_PERIOD, "MIN_PERIOD salah");
        require(kocok.MIN_REVEAL_WINDOW() == MIN_REVEAL_WINDOW, "MIN_REVEAL_WINDOW salah");
    }
}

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
///         Uji kering (tanpa --broadcast, tidak mengirim apa pun):
///           forge script script/DeployMainnet.s.sol --rpc-url qie_mainnet --account qie-dev
///         Sungguhan (Riko yang menjalankan, password keystore diketik):
///           forge script script/DeployMainnet.s.sol --rpc-url qie_mainnet --account qie-dev --broadcast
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

    /// @dev Deploy Kocok memakai 5.281.684 gas (diukur di salinan lokal mainnet, 15 November 2026). Forge memesan
    ///      sekitar 6,9 juta gas; pada 2 gwei itu sekitar 0,014 QIE, jadi 0,05 QIE memberi ruang sekitar 3,5 kali.
    uint256 public constant MIN_SALDO_DEPLOYER = 0.05 ether;

    /// @dev Pengirim bawaan Foundry kalau --account lupa diisi
    address public constant PENGIRIM_BAWAAN = 0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38;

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
        require(deployer != PENGIRIM_BAWAAN, "Deployer belum dipilih: tambahkan --account qie-dev");
        require(QUSDC.code.length > 0, "QUSDC tidak punya kode di alamat ini");
        require(IERC20Metadata(QUSDC).decimals() == 6, "QUSDC harus 6 desimal");
        require(keccak256(bytes(IERC20Metadata(QUSDC).symbol())) == keccak256("QUSDC"), "Simbol token bukan QUSDC");
        // peran berubah = risiko berubah: berhenti dan cek ulang docs/cek-qusdc-mainnet.md
        require(IPeran(QUSDC).hasRole(VAULT_ROLE, QUSD_VAULT), "VAULT_ROLE tidak lagi di QUSDVault, cek ulang peran QUSDC");
        require(!IPeran(QUSDC).hasRole(VAULT_ROLE, QUSDC_ADMIN), "Admin QUSDC memberi dirinya VAULT_ROLE, jangan deploy");
        require(deployer.balance >= MIN_SALDO_DEPLOYER, "Saldo QIE deployer kurang dari 0,05 QIE");
    }

    function cekSesudahDeploy(Kocok kocok) public view {
        require(address(kocok.token()) == QUSDC, "Token Kocok bukan QUSDC");
        require(kocok.MIN_PERIOD() == MIN_PERIOD, "MIN_PERIOD salah");
        require(kocok.MIN_REVEAL_WINDOW() == MIN_REVEAL_WINDOW, "MIN_REVEAL_WINDOW salah");
    }
}

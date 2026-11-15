// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Kocok} from "../src/Kocok.sol";
import {DeployMainnet} from "../script/DeployMainnet.s.sol";

/// @dev Tiruan QUSDC mainnet: hanya fungsi yang dibaca cek pra-deploy. Nilainya dari konstruktor dan disimpan di kode
///      (immutable), supaya tetap ada saat kodenya ditempel ke alamat QUSDC dengan vm.etch.
contract QusdcTiruan {
    bytes32 constant VAULT_ROLE = keccak256("VAULT_ROLE");
    uint8 public immutable decimals;
    bool private immutable simbolBenar;
    address private immutable pemegangVault;

    constructor(uint8 d, bool simbol, address vault) {
        decimals = d;
        simbolBenar = simbol;
        pemegangVault = vault;
    }

    function symbol() external view returns (string memory) {
        return simbolBenar ? "QUSDC" : "USDC";
    }

    function hasRole(bytes32 role, address account) external view returns (bool) {
        return role == VAULT_ROLE && account == pemegangVault;
    }
}

contract DeployMainnetTest is Test {
    DeployMainnet s;
    address deployer = makeAddr("kocok-deployer-mainnet");

    function setUp() public {
        s = new DeployMainnet();
        pasangQusdc(6, true, s.QUSD_VAULT());
        vm.deal(deployer, 1 ether);
    }

    function pasangQusdc(uint8 d, bool simbol, address vault) internal {
        vm.etch(s.QUSDC(), address(new QusdcTiruan(d, simbol, vault)).code);
    }

    function test_deployMainnet_semuaCekLulus() public view {
        s.cekSebelumBroadcast(1990, deployer);
    }

    function test_deployMainnet_parameterSesuaiPermintaan() public view {
        assertEq(s.MIN_PERIOD(), 86_400);
        assertEq(s.MIN_REVEAL_WINDOW(), 43_200);
        assertEq(s.QUSDC(), 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5);
    }

    function test_deployMainnet_tolakChainLain() public {
        vm.expectRevert(bytes("Bukan QIE mainnet: chain ID harus 1990"));
        s.cekSebelumBroadcast(1983, deployer);
    }

    function test_deployMainnet_tolakTanpaAccount() public {
        address bawaan = s.PENGIRIM_BAWAAN();
        vm.deal(bawaan, 1 ether);
        vm.expectRevert(bytes("Deployer belum dipilih: tambahkan --account kocok-deployer-mainnet"));
        s.cekSebelumBroadcast(1990, bawaan);
    }

    function test_deployMainnet_tolakQieDev() public {
        address qieDev = s.QIE_DEV();
        vm.deal(qieDev, 1 ether);
        vm.expectRevert(bytes("Jangan pakai qie-dev di mainnet: pakai dompet deploy khusus (docs/mainnet.md A1)"));
        s.cekSebelumBroadcast(1990, qieDev);
    }

    function test_deployMainnet_tolakAlamatTanpaKode() public {
        vm.etch(s.QUSDC(), "");
        vm.expectRevert(bytes("QUSDC tidak punya kode di alamat ini"));
        s.cekSebelumBroadcast(1990, deployer);
    }

    function test_deployMainnet_tolakDesimalAtauSimbolSalah() public {
        pasangQusdc(18, true, s.QUSD_VAULT());
        vm.expectRevert(bytes("QUSDC harus 6 desimal"));
        s.cekSebelumBroadcast(1990, deployer);

        pasangQusdc(6, false, s.QUSD_VAULT());
        vm.expectRevert(bytes("Simbol token bukan QUSDC"));
        s.cekSebelumBroadcast(1990, deployer);
    }

    function test_deployMainnet_tolakKalauPeranQusdcBerubah() public {
        pasangQusdc(6, true, makeAddr("vault-baru"));
        vm.expectRevert(bytes("VAULT_ROLE tidak lagi di QUSDVault, cek ulang peran QUSDC"));
        s.cekSebelumBroadcast(1990, deployer);
    }

    function test_deployMainnet_tolakSaldoDeployerKurang() public {
        vm.deal(deployer, 0.01 ether - 1);
        vm.expectRevert(bytes("Saldo QIE deployer kurang dari 0,01 QIE"));
        s.cekSebelumBroadcast(1990, deployer);
        vm.deal(deployer, 0.01 ether);
        s.cekSebelumBroadcast(1990, deployer);
    }

    function test_deployMainnet_cekSesudahDeploy() public {
        Kocok benar = new Kocok(IERC20(s.QUSDC()), 86_400, 43_200);
        s.cekSesudahDeploy(benar);

        Kocok fasePendek = new Kocok(IERC20(s.QUSDC()), 3_600, 43_200);
        vm.expectRevert(bytes("MIN_PERIOD salah"));
        s.cekSesudahDeploy(fasePendek);

        Kocok tokenLain = new Kocok(IERC20(makeAddr("token-lain")), 86_400, 43_200);
        vm.expectRevert(bytes("Token Kocok bukan QUSDC"));
        s.cekSesudahDeploy(tokenLain);
    }
}

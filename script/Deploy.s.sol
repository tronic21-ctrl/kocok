// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Kocok} from "../src/Kocok.sol";
import {MockQUSDC} from "../test/mocks/MockQUSDC.sol";

/// @notice Testnet: deploy token tiruan + Kocok. Mainnet: isi QUSDC_ADDRESS, token tiruan tidak dibuat.
///         Fase minimal bisa diatur lewat MIN_PERIOD dan MIN_REVEAL_WINDOW (detik). Kalau kosong, dipakai default
///         jaringannya. Mainnet menolak nilai di bawah 24 jam dan 12 jam.
contract Deploy is Script {
    uint256 public constant MAINNET_CHAIN_ID = 1990;
    uint256 public constant MAINNET_MIN_PERIOD = 24 hours;
    uint256 public constant MAINNET_MIN_REVEAL_WINDOW = 12 hours;
    uint256 public constant TEST_MIN_PERIOD = 1 hours;
    uint256 public constant TEST_MIN_REVEAL_WINDOW = 30 minutes;

    function run() external {
        address tokenAddress = vm.envOr("QUSDC_ADDRESS", address(0));
        require(block.chainid != MAINNET_CHAIN_ID || tokenAddress != address(0), "Mainnet wajib mengisi QUSDC_ADDRESS");
        (uint256 minPeriod, uint256 minRevealWindow) =
            phaseMinimums(block.chainid, vm.envOr("MIN_PERIOD", uint256(0)), vm.envOr("MIN_REVEAL_WINDOW", uint256(0)));

        vm.startBroadcast();
        if (tokenAddress == address(0)) {
            MockQUSDC mock = new MockQUSDC();
            tokenAddress = address(mock);
            console.log("MockQUSDC:", tokenAddress);
        }
        Kocok kocok = new Kocok(IERC20(tokenAddress), minPeriod, minRevealWindow);
        vm.stopBroadcast();

        console.log("Kocok:", address(kocok));
        console.log("Token:", tokenAddress);
        console.log("Fase setor minimal (detik):", minPeriod);
        console.log("Fase buka minimal (detik):", minRevealWindow);
    }

    /// @notice Nilai 0 berarti pakai default jaringan. Di mainnet, nilai di bawah batas ditolak.
    function phaseMinimums(uint256 chainId, uint256 minPeriod, uint256 minRevealWindow)
        public
        pure
        returns (uint256, uint256)
    {
        bool mainnet = chainId == MAINNET_CHAIN_ID;
        if (minPeriod == 0) minPeriod = mainnet ? MAINNET_MIN_PERIOD : TEST_MIN_PERIOD;
        if (minRevealWindow == 0) minRevealWindow = mainnet ? MAINNET_MIN_REVEAL_WINDOW : TEST_MIN_REVEAL_WINDOW;
        if (mainnet) {
            require(minPeriod >= MAINNET_MIN_PERIOD, "Mainnet: fase setor minimal 24 jam");
            require(minRevealWindow >= MAINNET_MIN_REVEAL_WINDOW, "Mainnet: fase buka minimal 12 jam");
        }
        return (minPeriod, minRevealWindow);
    }
}

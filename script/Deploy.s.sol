// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Kocok} from "../src/Kocok.sol";
import {MockQUSDC} from "../test/mocks/MockQUSDC.sol";

/// @notice Testnet: deploy token tiruan + Kocok. Mainnet: isi QUSDC_ADDRESS, token tiruan tidak dibuat.
contract Deploy is Script {
    function run() external {
        address tokenAddress = vm.envOr("QUSDC_ADDRESS", address(0));
        require(block.chainid != 1990 || tokenAddress != address(0), "Mainnet wajib mengisi QUSDC_ADDRESS");

        vm.startBroadcast();
        if (tokenAddress == address(0)) {
            MockQUSDC mock = new MockQUSDC();
            tokenAddress = address(mock);
            console.log("MockQUSDC:", tokenAddress);
        }
        Kocok kocok = new Kocok(IERC20(tokenAddress));
        vm.stopBroadcast();

        console.log("Kocok:", address(kocok));
        console.log("Token:", tokenAddress);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Kocok} from "../src/Kocok.sol";
import {Deploy} from "../script/Deploy.s.sol";
import {MockQUSDC} from "./mocks/MockQUSDC.sol";

/// @notice Fase minimal sebagai parameter constructor, dan penjaga mainnet di skrip deploy.
contract KocokDeployTest is Test {
    Deploy internal script = new Deploy();
    MockQUSDC internal qusdc = new MockQUSDC();

    function test_constructor_storesPhaseMinimums() public {
        Kocok k = new Kocok(qusdc, 24 hours, 12 hours);
        assertEq(k.MIN_PERIOD(), 24 hours);
        assertEq(k.MIN_REVEAL_WINDOW(), 12 hours);
        assertEq(address(k.token()), address(qusdc));
    }

    function test_constructor_rejectsZeroOrTooLong() public {
        uint256 maxPhase = 90 days;
        vm.expectRevert(Kocok.InvalidParams.selector);
        new Kocok(qusdc, 0, 30 minutes);
        vm.expectRevert(Kocok.InvalidParams.selector);
        new Kocok(qusdc, 1 hours, 0);
        vm.expectRevert(Kocok.InvalidParams.selector);
        new Kocok(qusdc, maxPhase + 1, 30 minutes);
        vm.expectRevert(Kocok.InvalidParams.selector);
        new Kocok(qusdc, 1 hours, maxPhase + 1);
        new Kocok(qusdc, maxPhase, maxPhase);
    }

    function test_createGroup_usesDeployedMinimums() public {
        Kocok k = new Kocok(qusdc, 24 hours, 12 hours);
        vm.expectRevert(Kocok.InvalidParams.selector);
        k.createGroup(5, 100e6, 100e6, 24 hours - 1, 12 hours, 0, 10_000);
        vm.expectRevert(Kocok.InvalidParams.selector);
        k.createGroup(5, 100e6, 100e6, 24 hours, 12 hours - 1, 0, 10_000);
        assertEq(k.createGroup(5, 100e6, 100e6, 24 hours, 12 hours, 0, 10_000), 1);
    }

    function test_deployScript_testnetDefaults() public view {
        (uint256 period, uint256 window) = script.phaseMinimums(1983, 0, 0);
        assertEq(period, 1 hours);
        assertEq(window, 30 minutes);
        (period, window) = script.phaseMinimums(31337, 0, 0);
        assertEq(period, 1 hours);
        assertEq(window, 30 minutes);
    }

    function test_deployScript_mainnetDefaults() public view {
        (uint256 period, uint256 window) = script.phaseMinimums(1990, 0, 0);
        assertEq(period, 24 hours);
        assertEq(window, 12 hours);
        (period, window) = script.phaseMinimums(1990, 48 hours, 24 hours);
        assertEq(period, 48 hours);
        assertEq(window, 24 hours);
    }

    function test_deployScript_mainnetRejectsShortPhases() public {
        vm.expectRevert(bytes("Mainnet: fase setor minimal 24 jam"));
        script.phaseMinimums(1990, 24 hours - 1, 12 hours);
        vm.expectRevert(bytes("Mainnet: fase buka minimal 12 jam"));
        script.phaseMinimums(1990, 24 hours, 12 hours - 1);
    }

    /// @dev Menjalankan run() di chain id mainnet tanpa QUSDC_ADDRESS harus ditolak sebelum broadcast.
    function test_deployScript_mainnetRequiresToken() public {
        vm.chainId(1990);
        vm.expectRevert(bytes("Mainnet wajib mengisi QUSDC_ADDRESS"));
        script.run();
    }
}

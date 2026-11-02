// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Vm} from "forge-std/Vm.sol";
import {Kocok} from "../src/Kocok.sol";
import {MockQUSDC} from "./mocks/MockQUSDC.sol";

/// @notice Setup bersama: token tiruan, kontrak Kocok, 5 anggota dengan saldo dan izin transfer.
abstract contract KocokBase is Test {
    Kocok internal kocok;
    MockQUSDC internal qusdc;

    uint256 internal constant C = 100e6; // setoran 100 QUSDC (6 desimal)
    uint256 internal constant G = 100e6; // jaminan gabung = 1 setoran
    uint32 internal constant PERIOD = 1 hours;
    uint32 internal constant REVEAL = 30 minutes;
    uint8 internal constant SIZE = 5;
    uint256 internal constant START_BALANCE = 10_000e6;
    uint16 internal constant FULL = 10_000; // coverage 100%: tabungan aman, tanpa kredit
    uint16 internal constant PARTIAL = 7_000; // coverage 70%: pemenang awal dapat kredit 30% dari sisa utangnya

    address internal keeper = makeAddr("keeper");
    address[] internal people;

    function setUp() public virtual {
        qusdc = new MockQUSDC();
        kocok = new Kocok(qusdc, 1 hours, 30 minutes);
        for (uint256 i; i < SIZE; ++i) {
            address p = makeAddr(string.concat("anggota", vm.toString(i + 1)));
            people.push(p);
            qusdc.mint(p, START_BALANCE);
            vm.prank(p);
            qusdc.approve(address(kocok), type(uint256).max);
        }
    }

    // ---------------------------------------------------------------- helper

    function _create(uint16 feeBps) internal returns (uint256 id) {
        id = _createWith(feeBps, FULL);
    }

    function _createWith(uint16 feeBps, uint16 coverageBps) internal returns (uint256 id) {
        vm.prank(people[0]);
        id = kocok.createGroup(SIZE, C, G, PERIOD, REVEAL, feeBps, coverageBps);
    }

    function _createAndFill(uint16 feeBps) internal returns (uint256 id) {
        id = _createAndFillWith(feeBps, FULL);
    }

    function _createAndFillWith(uint16 feeBps, uint16 coverageBps) internal returns (uint256 id) {
        id = _createWith(feeBps, coverageBps);
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.join(id, G);
        }
    }

    function _secret(address who, uint8 round) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("rahasia", who, round));
    }

    function _round(uint256 id) internal view returns (uint8 round) {
        (,, round,,,,,,,,) = kocok.getGroup(id);
    }

    function _deadlines(uint256 id) internal view returns (uint64 contributeDl, uint64 revealDl) {
        (,,,,,,,, contributeDl, revealDl,) = kocok.getGroup(id);
    }

    function _status(uint256 id) internal view returns (Kocok.Status status) {
        (,,,,, status,,,,,) = kocok.getGroup(id);
    }

    function _pot(uint256 id) internal view returns (uint256 pot) {
        (,,,,,,,,,, pot) = kocok.getGroup(id);
    }

    /// @dev Satu putaran penuh. payMask/revealMask: bit ke-i untuk people[i].
    function _playRound(uint256 id, uint256 payMask, uint256 revealMask) internal returns (address winner) {
        uint8 round = _round(id);
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.expelled || (payMask >> i) & 1 == 0) continue;
            bytes32 commitment = m.won ? bytes32(0) : kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
            vm.prank(people[i]);
            kocok.contribute(id, commitment);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(cdl + 1);
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.won || m.expelled || m.lastPaidRound != round || (revealMask >> i) & 1 == 0) continue;
            vm.prank(people[i]);
            kocok.reveal(id, _secret(people[i], round));
        }
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        winner = _lastWinner();
    }

    function _lastWinner() internal returns (address) {
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 sig = keccak256("Drawn(uint256,uint8,address,uint256,uint256,uint256,address,bool)");
        for (uint256 i = logs.length; i > 0; --i) {
            if (logs[i - 1].topics[0] == sig) return address(uint160(uint256(logs[i - 1].topics[3])));
        }
        return address(0);
    }

    function _allMask() internal pure returns (uint256) {
        return (1 << SIZE) - 1;
    }
}


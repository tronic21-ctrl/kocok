// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Vm} from "forge-std/Vm.sol";
import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";

/// @notice Berusaha mencapai draw tanpa pemenang (dan pembagian pot di _finish) serta denda tanpa penerima.
///         Alasan kenapa jalur itu diduga tidak bisa dicapai ada di docs/laporan-lapisan-1.md.
contract KocokUnreachableTest is KocokBase {
    bytes32 internal constant DRAWN = keccak256("Drawn(uint256,uint8,address,uint256,uint256,uint256,address,bool)");

    /// @dev Pola setor dan buka amplop acak per anggota per putaran, grup kecil supaya antrean cepat penuh.
    /// forge-config: default.fuzz.runs = 256
    function testFuzz_everyDrawHasWinner(uint8 sizeRaw, bool full, bytes32 entropy) public {
        _playAll(uint8(bound(sizeRaw, 3, 8)), full, entropy, 2);
    }

    /// @dev Semua anggota berhenti sejak awal, kasus paling dekat dengan grup tanpa pemenang.
    function test_nobodyPaysEver_stillHasWinnerEveryDraw() public {
        for (uint8 size = 3; size <= 20; ++size) {
            uint256 snap = vm.snapshotState();
            _playAll(size, true, bytes32(0), 0);
            vm.revertToState(snap);
        }
    }

    /// @param payOdds anggota menyetor kalau hash % 3 < payOdds. Kalau 0, tidak ada yang pernah menyetor.
    function _playAll(uint8 size, bool full, bytes32 entropy, uint256 payOdds) internal {
        uint16 coverage = full ? FULL : uint16(kocok.minCoverageBps(size));
        vm.prank(people[0]);
        uint256 id = kocok.createGroup(size, C, G, PERIOD, REVEAL, 0, coverage);
        address[] memory all = new address[](size);
        for (uint256 i; i < size; ++i) {
            all[i] = makeAddr(string.concat("u", vm.toString(i)));
            qusdc.mint(all[i], START_BALANCE);
            vm.startPrank(all[i]);
            qusdc.approve(address(kocok), type(uint256).max);
            kocok.join(id, G);
            vm.stopPrank();
        }

        for (uint256 r; r < size && _status(id) == Kocok.Status.Active; ++r) {
            uint8 round = _round(id);
            for (uint256 i; i < size; ++i) {
                Kocok.Member memory m = kocok.getMember(id, all[i]);
                if (m.expelled || uint256(keccak256(abi.encode(entropy, "setor", round, i))) % 3 >= payOdds) continue;
                bytes32 com;
                if (!m.won && m.deferredRound == 0) com = kocok.computeCommitment(_secret(all[i], round), all[i], id, round);
                vm.prank(all[i]);
                kocok.contribute(id, com);
            }
            (uint64 cdl, uint64 rdl) = _deadlines(id);
            vm.warp(cdl + 1);
            for (uint256 i; i < size; ++i) {
                Kocok.Member memory m = kocok.getMember(id, all[i]);
                if (m.won || m.expelled || m.deferredRound != 0 || m.commitRound != round) continue;
                if (uint256(keccak256(abi.encode(entropy, "buka", round, i))) % 2 == 0) continue;
                vm.prank(all[i]);
                kocok.reveal(id, _secret(all[i], round));
            }
            vm.warp(rdl + 1);
            vm.recordLogs();
            vm.prank(keeper);
            kocok.draw(id);
            assertTrue(_hasDrawn(), "draw tanpa pemenang tercapai");
            assertEq(_pot(id), 0, "pot selalu habis setelah draw");
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        if (full) assertEq(kocok.getUncoveredDebt(id), 0);
    }

    function _hasDrawn() internal returns (bool) {
        Vm.Log[] memory logs = vm.getRecordedLogs();
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].topics[0] == DRAWN) return true;
        }
        return false;
    }
}

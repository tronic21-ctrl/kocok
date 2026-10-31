// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../src/Kocok.sol";
import {KocokBase} from "./KocokBase.t.sol";

contract KocokClaimTest is KocokBase {
    function test_claim_winnerCollectsWhileGroupActive() public {
        uint256 id = _createAndFill(0);
        address winner = _playRound(id, _allMask(), _allMask());
        assertEq(qusdc.balanceOf(winner), START_BALANCE - G - C, "draw tidak mengirim ke pemenang");
        assertEq(kocok.getMember(id, winner).claimable, 200e6);

        vm.prank(winner);
        kocok.claim(id);
        assertEq(qusdc.balanceOf(winner), START_BALANCE - G - C + 200e6);
        assertEq(kocok.getMember(id, winner).claimable, 0);
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Active));
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }

    function test_claim_cannotClaimTwice() public {
        uint256 id = _createAndFill(0);
        address winner = _playRound(id, _allMask(), _allMask());
        vm.startPrank(winner);
        kocok.claim(id);
        vm.expectRevert(Kocok.NothingToWithdraw.selector);
        kocok.claim(id);
        vm.stopPrank();
    }

    function test_claim_revertsForNonWinner() public {
        uint256 id = _createAndFill(0);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.NothingToWithdraw.selector);
        kocok.claim(id);
    }

    function test_claim_partialCoverageGivesCredit() public {
        uint256 id = _createAndFillWith(0, PARTIAL);
        address winner = _playRound(id, _allMask(), _allMask());
        vm.prank(winner);
        kocok.claim(id);
        assertEq(qusdc.balanceOf(winner), START_BALANCE - G - C + 360e6);
    }

    /// @dev Skenario pemenang kabur, sekarang pemenangnya menarik hadiah dulu sebelum kabur.
    function test_claim_earlyWinnerRunsAway_groupStaysWhole() public {
        uint256 id = _createAndFill(0);
        address runner = _playRound(id, _allMask(), _allMask());
        vm.prank(runner);
        kocok.claim(id);
        _finishWithout(id, runner);

        assertEq(qusdc.balanceOf(runner), START_BALANCE - G - C + 200e6, "net kantong nol");
        for (uint256 i; i < SIZE; ++i) {
            if (people[i] != runner) assertEq(qusdc.balanceOf(people[i]), START_BALANCE, "anggota jujur tidak rugi");
        }
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    function test_claim_partialCoverageRunawayLossEqualsCredit() public {
        uint256 id = _createAndFillWith(0, PARTIAL);
        address runner = _playRound(id, _allMask(), _allMask());
        vm.prank(runner);
        kocok.claim(id);
        _finishWithout(id, runner);

        int256 honestNet;
        for (uint256 i; i < SIZE; ++i) {
            if (people[i] != runner) honestNet += int256(qusdc.balanceOf(people[i])) - int256(START_BALANCE);
        }
        assertEq(honestNet, -160e6, "rugi anggota jujur = kredit");
        assertEq(int256(qusdc.balanceOf(runner)) - int256(START_BALANCE), 160e6, "yang kabur membawa kreditnya");
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    /// @dev Pemenang yang lupa klaim tidak kehilangan hadiahnya, withdraw membawanya sekalian.
    function test_withdraw_includesUnclaimedPrize() public {
        uint256 id = _createAndFill(0);
        for (uint256 r; r < SIZE; ++r) {
            _playRound(id, _allMask(), _allMask());
        }
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.withdraw(id);
            assertEq(qusdc.balanceOf(people[i]), START_BALANCE);
        }
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    function _finishWithout(uint256 id, address runner) internal {
        uint256 runnerIdx;
        for (uint256 i; i < SIZE; ++i) if (people[i] == runner) runnerIdx = i;
        uint256 others = _allMask() & ~(uint256(1) << runnerIdx);
        for (uint256 r = 1; r < SIZE; ++r) {
            _playRound(id, others, others);
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        for (uint256 i; i < SIZE; ++i) {
            if (people[i] == runner) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
        }
    }
}

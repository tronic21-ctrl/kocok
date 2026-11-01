// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../src/Kocok.sol";
import {KocokBase} from "./KocokBase.t.sol";

/// @notice Penjaga reveal menentukan siapa yang bisa memengaruhi undian.
contract KocokRevealGuardsTest is KocokBase {
    function _contribute(uint256 id, uint256 i) internal returns (bytes32 secret) {
        secret = _secret(people[i], _round(id));
        bytes32 commitment = kocok.computeCommitment(secret, people[i], id, _round(id));
        vm.prank(people[i]);
        kocok.contribute(id, commitment);
    }

    function test_reveal_revertsWhileGroupOpen() public {
        uint256 id = _create(0);
        vm.prank(people[0]);
        kocok.join(id, G);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.reveal(id, _secret(people[0], 1));
    }

    function test_reveal_revertsAfterGroupCompleted() public {
        uint256 id = _createAndFill(0);
        for (uint256 r; r < SIZE; ++r) {
            _playRound(id, _allMask(), _allMask());
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        vm.prank(people[0]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.reveal(id, _secret(people[0], 5));
    }

    function test_reveal_revertsAfterRevealDeadline() public {
        uint256 id = _createAndFill(0);
        bytes32 secret = _contribute(id, 1);
        (, uint64 rdl) = _deadlines(id);
        vm.warp(rdl + 1);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.TooLate.selector);
        kocok.reveal(id, secret);
    }

    /// @dev Tepat di tenggat masih boleh.
    function test_reveal_acceptedExactlyAtDeadline() public {
        uint256 id = _createAndFill(0);
        bytes32 secret = _contribute(id, 1);
        (, uint64 rdl) = _deadlines(id);
        vm.warp(rdl);
        vm.prank(people[1]);
        kocok.reveal(id, secret);
        assertEq(kocok.getMember(id, people[1]).revealedRound, 1);
    }

    /// @dev Membuka dua kali akan mengubah seed, jadi harus ditolak.
    function test_reveal_revertsWhenRevealingTwice() public {
        uint256 id = _createAndFill(0);
        bytes32 secret = _contribute(id, 1);
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        vm.startPrank(people[1]);
        kocok.reveal(id, secret);
        vm.expectRevert(Kocok.AlreadyRevealed.selector);
        kocok.reveal(id, secret);
        vm.stopPrank();
    }
}

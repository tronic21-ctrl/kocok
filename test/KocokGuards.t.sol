// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../src/Kocok.sol";
import {KocokBase} from "./KocokBase.t.sol";

/// @notice Penjaga di fungsi yang memindahkan uang.
contract KocokGuardsTest is KocokBase {
    function _complete(uint256 id) internal {
        for (uint256 r; r < SIZE; ++r) {
            _playRound(id, _allMask(), _allMask());
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
    }

    function test_contribute_revertsWhileGroupOpen() public {
        uint256 id = _create(0);
        vm.prank(people[0]);
        kocok.join(id, G);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.contribute(id, bytes32(uint256(1)));
        assertEq(qusdc.balanceOf(address(kocok)), G, "setoran tidak ditarik");
    }

    function test_contribute_revertsAfterGroupCompleted() public {
        uint256 id = _createAndFill(0);
        _complete(id);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.contribute(id, bytes32(uint256(1)));
    }

    /// @dev Antrean grup 5 orang maksimal 2, jadi orang ketiga yang kehabisan jaminan dikeluarkan.
    function test_contribute_revertsForExpelledMember() public {
        uint256 id = _createAndFill(0);
        uint256 honest = (1 << 3) | (1 << 4);
        _playRound(id, _allMask(), 1 << 3);
        _playRound(id, honest, 1 << 4);
        _playRound(id, honest, honest);
        assertTrue(kocok.getMember(id, people[2]).expelled);

        uint256 balanceBefore = qusdc.balanceOf(people[2]);
        vm.prank(people[2]);
        vm.expectRevert(Kocok.MemberExpelled.selector);
        kocok.contribute(id, bytes32(uint256(1)));
        assertEq(qusdc.balanceOf(people[2]), balanceBefore, "setoran tidak ditarik");
    }

    function test_draw_revertsWhileGroupOpen() public {
        uint256 id = _create(100);
        vm.warp(block.timestamp + 365 days);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.draw(id);
    }

    function test_draw_revertsForUnknownGroup() public {
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.draw(999);
    }

    /// @dev Grup yang selesai tidak bisa diundi lagi untuk mengambil fee.
    function test_draw_revertsAfterGroupCompleted() public {
        uint256 id = _createAndFill(100);
        _complete(id);
        uint256 keeperBefore = qusdc.balanceOf(keeper);
        vm.warp(block.timestamp + 365 days);
        vm.prank(keeper);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.draw(id);
        assertEq(qusdc.balanceOf(keeper), keeperBefore);
    }

    function test_withdraw_revertsForNonMember() public {
        uint256 id = _createAndFill(0);
        _complete(id);
        uint256 held = qusdc.balanceOf(address(kocok));
        vm.prank(makeAddr("orangLain"));
        vm.expectRevert(Kocok.NotMember.selector);
        kocok.withdraw(id);
        assertEq(qusdc.balanceOf(address(kocok)), held);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../src/Kocok.sol";
import {KocokBase} from "./KocokBase.t.sol";

contract KocokLeaveTest is KocokBase {
    function test_leave_returnsCollateralAndFreesSlot() public {
        uint256 id = _create(0);
        vm.prank(people[1]);
        kocok.join(id, 150e6);
        vm.prank(people[2]);
        kocok.join(id, G);

        vm.prank(people[1]);
        kocok.leave(id);

        assertEq(qusdc.balanceOf(people[1]), START_BALANCE);
        assertFalse(kocok.getMember(id, people[1]).joined);
        address[] memory members = kocok.getMembers(id);
        assertEq(members.length, 1);
        assertEq(members[0], people[2]);
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }

    function test_leave_canJoinAgainAndGroupStillFills() public {
        uint256 id = _create(0);
        vm.startPrank(people[0]);
        kocok.join(id, G);
        kocok.leave(id);
        vm.stopPrank();
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.join(id, G);
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Active));
    }

    function test_leave_revertsForNonMember() public {
        uint256 id = _create(0);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.NotMember.selector);
        kocok.leave(id);
    }

    function test_leave_cannotLeaveTwice() public {
        uint256 id = _create(0);
        vm.startPrank(people[1]);
        kocok.join(id, G);
        kocok.leave(id);
        vm.expectRevert(Kocok.NotMember.selector);
        kocok.leave(id);
        vm.stopPrank();
    }

    function test_leave_revertsAfterGroupStarted() public {
        uint256 id = _createAndFill(0);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.leave(id);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Kocok} from "../src/Kocok.sol";
import {MockQUSDC} from "./mocks/MockQUSDC.sol";

/// @notice Handler yang tahu aturan antrean, sehingga putaran yang melibatkan anggota antre tidak revert.
contract KocokQueueHandler is Test {
    Kocok public kocok;
    uint256 public id;
    address[] public people;
    address public keeper = makeAddr("keeper");
    uint256 public deferredSeen;

    constructor(Kocok kocok_, uint256 id_, address[] memory people_) {
        kocok = kocok_;
        id = id_;
        people = people_;
    }

    function playRound(uint256 payMask, uint256 revealMask, uint256 extra) external {
        (,, uint8 round,,, Kocok.Status status,,, uint64 cdl, uint64 rdl,) = kocok.getGroup(id);
        if (status != Kocok.Status.Active) return;

        for (uint256 i; i < people.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.expelled || (payMask >> i) & 1 == 0) continue;
            bytes32 com;
            if (!m.won && m.deferredRound == 0) {
                com = kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
            }
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        vm.warp(cdl + 1);
        for (uint256 i; i < people.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.won || m.expelled || m.deferredRound != 0 || m.lastPaidRound != round) continue;
            if ((revealMask >> i) & 1 == 0) continue;
            vm.prank(people[i]);
            kocok.reveal(id, _secret(people[i], round));
        }
        vm.warp(rdl + 1 + (extra % 3 days));
        vm.prank(keeper);
        kocok.draw(id);
        deferredSeen = kocok.getDeferredCount(id);
    }

    function claimAll() external {
        (,,,,, Kocok.Status status,,,,,) = kocok.getGroup(id);
        for (uint256 i; i < people.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.claimable == 0) continue;
            if ((m.deferredRound != 0 || m.debt > 0) && status != Kocok.Status.Completed) continue;
            vm.prank(people[i]);
            kocok.claim(id);
        }
    }

    function withdrawAll() external {
        (,,,,, Kocok.Status status,,,,,) = kocok.getGroup(id);
        if (status != Kocok.Status.Completed) return;
        for (uint256 i; i < people.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld + m.claimable == 0) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
        }
    }

    function _secret(address who, uint8 round) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("rahasia", who, round));
    }
}

/// @notice Janji antrean, coverage 100%.
contract KocokQueueInvariantTest is Test {
    Kocok internal kocok;
    MockQUSDC internal qusdc;
    KocokQueueHandler internal handler;
    uint256 internal id;
    address[] internal people;

    uint256 internal constant C = 100e6;
    uint8 internal constant SIZE = 6;

    function setUp() public {
        qusdc = new MockQUSDC();
        kocok = new Kocok(qusdc, 1 hours, 30 minutes);
        vm.prank(address(0xC0FFEE));
        id = kocok.createGroup(SIZE, C, C, 1 hours, 30 minutes, 100, coverage());
        for (uint256 i; i < SIZE; ++i) {
            address p = makeAddr(string.concat("anggota", vm.toString(i + 1)));
            people.push(p);
            qusdc.mint(p, 100_000e6);
            vm.startPrank(p);
            qusdc.approve(address(kocok), type(uint256).max);
            kocok.join(id, C); // jaminan minimal, supaya antrean sering terisi
            vm.stopPrank();
        }
        handler = new KocokQueueHandler(kocok, id, people);
        targetContract(address(handler));
    }

    function coverage() internal pure virtual returns (uint16) {
        return 10_000;
    }

    function invariant_balanceEqualsLiabilities() public view {
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }

    function invariant_debtsEqualCreditsWhileActive() public view {
        (,,,,, Kocok.Status status,,,,,) = kocok.getGroup(id);
        if (status != Kocok.Status.Active) return;
        uint256 debts;
        uint256 credits;
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            debts += m.debt;
            credits += m.credit;
        }
        assertEq(debts, credits);
    }

    /// Saat grup Completed, tidak ada piutang tersisa.
    function invariant_noDebtLeftWhenCompleted() public view {
        (,,,,, Kocok.Status status,,,,,) = kocok.getGroup(id);
        if (status != Kocok.Status.Completed) return;
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            assertEq(m.debt, 0, "utang tersisa");
            assertEq(m.credit, 0, "piutang tersisa");
        }
    }

    function invariant_queueWithinLimit() public view {
        uint256 queued;
        for (uint256 i; i < SIZE; ++i) {
            if (kocok.getMember(id, people[i]).deferredRound != 0) queued++;
        }
        assertLe(queued, SIZE / 2);
        assertEq(queued, kocok.getDeferredCount(id));
    }

    /// Yang antre tidak pernah menang selama masih ada anggota lain yang belum menang.
    function invariant_queueWinsLast() public view {
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory queued = kocok.getMember(id, people[i]);
            if (queued.deferredRound == 0 || !queued.won) continue;
            for (uint256 j; j < SIZE; ++j) {
                Kocok.Member memory other = kocok.getMember(id, people[j]);
                if (other.deferredRound != 0 || other.expelled) continue;
                assertTrue(other.won && other.wonRound < queued.wonRound, "antrean mendahului anggota biasa");
            }
        }
    }

    function invariant_noUncoveredDebt() public view virtual {
        assertEq(kocok.getUncoveredDebt(id), 0);
    }
}

/// @notice Coverage tepat di batas tabel untuk 6 anggota. Di sini ada kredit, jadi kerugian karena pemenang kabur
///         bisa membuat utang antrean tidak tertagih penuh, dan itu bukan pelanggaran janji.
contract KocokQueueInvariantPartialTest is KocokQueueInvariantTest {
    function coverage() internal pure override returns (uint16) {
        return 6_900;
    }

    function invariant_noUncoveredDebt() public view override {}
}

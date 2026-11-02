// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Kocok} from "../src/Kocok.sol";
import {MockQUSDC} from "./mocks/MockQUSDC.sol";

/// @notice Handler: memainkan satu putaran dengan pola bayar dan buka angka yang diacak fuzzer.
contract KocokHandler is Test {
    Kocok public kocok;
    MockQUSDC public qusdc;
    uint256 public id;
    address[] public people;
    address public keeper = makeAddr("keeper");

    uint256 public roundsPlayed;
    uint256 public completedWithdrawals;

    constructor(Kocok kocok_, MockQUSDC qusdc_, uint256 id_, address[] memory people_) {
        kocok = kocok_;
        qusdc = qusdc_;
        id = id_;
        people = people_;
    }

    function playRound(uint256 payMask, uint256 revealMask, uint256 extraTopUp) external {
        (,, uint8 round,,, Kocok.Status status,,, uint64 cdl, uint64 rdl,) = kocok.getGroup(id);
        if (status != Kocok.Status.Active) return;

        for (uint256 i; i < people.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.expelled || (payMask >> i) & 1 == 0 || block.timestamp > cdl) continue;
            bytes32 com = m.won ? bytes32(0) : kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        vm.warp(cdl + 1);
        for (uint256 i; i < people.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.won || m.expelled || m.lastPaidRound != round || (revealMask >> i) & 1 == 0) continue;
            vm.prank(people[i]);
            kocok.reveal(id, _secret(people[i], round));
        }
        vm.warp(rdl + 1 + (extraTopUp % 3 days));
        vm.prank(keeper);
        kocok.draw(id);
        roundsPlayed++;
    }

    function withdrawAll() external {
        (,,,,, Kocok.Status status,,,,,) = kocok.getGroup(id);
        if (status != Kocok.Status.Completed) return;
        for (uint256 i; i < people.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld == 0) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
            completedWithdrawals++;
        }
    }

    function _secret(address who, uint8 round) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("rahasia", who, round));
    }
}

/// @notice Janji inti Kocok, diuji dengan ribuan urutan acak. Versi coverage 100%.
contract KocokInvariantTest is Test {
    Kocok internal kocok;
    MockQUSDC internal qusdc;
    KocokHandler internal handler;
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
            kocok.join(id, C * (1 + i)); // jaminan berbeda-beda: 100 sampai 600
            vm.stopPrank();
        }
        handler = new KocokHandler(kocok, qusdc, id, people);
        targetContract(address(handler));
    }

    function coverage() internal pure virtual returns (uint16) {
        return 10_000;
    }

    /// Janji 1: kontrak selalu memegang persis uang yang menjadi kewajibannya. Tidak pernah membayar lebih dari kas.
    function invariant_balanceEqualsLiabilities() public view {
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }

    /// Janji 2: dengan coverage 100%, setiap pemenang selalu punya tahanan + jaminan yang cukup untuk semua sisa setorannya.
    function invariant_winnersAlwaysCovered() public view virtual {
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (!m.won || m.expelled) continue;
            assertGe(m.withheld + m.collateral, C * kocok.owedRounds(id, people[i]));
        }
    }

    /// Janji 3: tidak ada yang menang dua kali, dan hitungan anggota yang belum menang selalu konsisten.
    function invariant_unwonCountConsistent() public view {
        (,,, uint8 unwon,, Kocok.Status status,,,,,) = kocok.getGroup(id);
        if (status != Kocok.Status.Active) return;
        uint256 count;
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (!m.won && !m.expelled) count++;
        }
        assertEq(unwon, count);
    }
}

/// @notice Versi coverage 69%, batas tabel untuk 6 anggota: ada kredit, jadi janji 2 sengaja tidak berlaku. Janji 1 dan 3 tetap wajib.
contract KocokInvariantPartialTest is KocokInvariantTest {
    function coverage() internal pure override returns (uint16) {
        return 6_900;
    }

    function invariant_winnersAlwaysCovered() public view override {}
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../src/Kocok.sol";
import {KocokBase} from "./KocokBase.t.sol";

/// @notice Antrean terakhir untuk anggota yang macet, denda, dan batas coverage per ukuran grup.
contract KocokQueueTest is KocokBase {
    uint16 internal constant ALLOWED = 7_000; // di atas batas 64% untuk 5 anggota

    function _mask(uint256 a, uint256 b) internal pure returns (uint256) {
        return (uint256(1) << a) | (uint256(1) << b);
    }

    function _withdrawAll(uint256 id) internal {
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld + m.claimable == 0) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
        }
    }

    function _net(uint256 i) internal view returns (int256) {
        return int256(qusdc.balanceOf(people[i])) - int256(START_BALANCE);
    }

    // ------------------------------------------------------------ contoh angka di SPEC

    /// @dev A menyetor sekali lalu macet. Pemenang putaran 3 dan 4 menanggung pot yang menyusut, lalu diganti.
    function test_queue_oneMember_bearersAreRepaid() public {
        uint256 id = _createAndFill(0);
        uint256 others = _allMask() & ~uint256(1);
        _playRound(id, _allMask(), others);
        _playRound(id, others, others); // ditutup jaminan
        address bearerOne = _playRound(id, others, others); // A masuk antrean
        assertEq(kocok.getMember(id, people[0]).deferredRound, 3);
        assertEq(_pot(id), 0);
        assertEq(kocok.getMember(id, people[0]).debt, 100e6);
        assertEq(kocok.getMember(id, bearerOne).credit, 100e6);
        assertEq(kocok.getMember(id, bearerOne).claimable, 300e6, "pot 400 dikurangi tahanan 100");

        address bearerTwo = _playRound(id, others, others);
        assertEq(_playRound(id, others, others), people[0], "A menang paling akhir");
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        assertEq(kocok.getUncoveredDebt(id), 0);

        _withdrawAll(id);
        assertEq(_net(0), -40e6, "4 putaran dilewatkan x 10");
        for (uint256 i = 1; i < SIZE; ++i) {
            bool bearer = people[i] == bearerOne || people[i] == bearerTwo;
            assertEq(_net(i), bearer ? int256(20e6) : int256(0), "denda ke yang menanggung");
        }
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    /// @dev A dan B macet bersama, tepat di batas antrean grup 5 orang.
    function test_queue_twoMembers_exactNumbers() public {
        uint256 id = _createAndFill(0);
        uint256 others = _allMask() & ~_mask(0, 1);
        assertEq(_playRound(id, _allMask(), 1 << 2), people[2]);
        assertEq(_playRound(id, others, 1 << 3), people[3]);
        assertEq(_playRound(id, others, 1 << 4), people[4]);
        assertEq(kocok.getDeferredCount(id), 2);
        assertEq(kocok.getMember(id, people[4]).credit, 200e6, "E menanggung setoran A dan B");

        assertEq(_playRound(id, others, others), people[0], "A lebih dulu di antrean karena urutan bergabung");
        vm.prank(people[0]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.claim(id);

        assertEq(_playRound(id, others, others), people[1]);
        assertEq(kocok.getUncoveredDebt(id), 0);
        _withdrawAll(id);

        assertApproxEqAbs(_net(0), -6_666_667, 1, "rugi denda 30, dapat bagian denda 23,33");
        assertEq(_net(1), -40e6, "rugi denda 40");
        assertEq(_net(2), 0);
        assertEq(_net(3), 0);
        assertApproxEqAbs(_net(4), 46_666_667, 1, "bagian denda terbesar");
        assertEq(_net(0) + _net(1) + _net(2) + _net(3) + _net(4), 0, "uang hanya berpindah");
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    // ------------------------------------------------------------ aturan antrean

    function test_queue_overLimitIsExpelled() public {
        uint256 id = _createAndFill(0);
        uint256 honest = _mask(3, 4);
        _playRound(id, _allMask(), 1 << 3);
        _playRound(id, honest, 1 << 4);
        _playRound(id, honest, honest);

        assertEq(kocok.getDeferredCount(id), 2);
        assertEq(kocok.getMember(id, people[0]).deferredRound, 3);
        assertEq(kocok.getMember(id, people[1]).deferredRound, 3);
        assertTrue(kocok.getMember(id, people[2]).expelled, "orang ketiga melewati batas");

        _playRound(id, honest, honest);
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        assertEq(kocok.getUncoveredDebt(id), 0);
        _withdrawAll(id);
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    function test_queue_cannotRevealOrWinByFallback() public {
        uint256 id = _createAndFill(0);
        uint256 others = _allMask() & ~uint256(1);
        _playRound(id, _allMask(), others);
        _playRound(id, others, others);
        _playRound(id, others, others);
        assertEq(kocok.getMember(id, people[0]).deferredRound, 3);

        // menyetor lagi diperbolehkan, tapi tidak bisa membuka amplop
        uint8 round = _round(id);
        vm.prank(people[0]);
        kocok.contribute(id, bytes32(0));
        assertEq(kocok.getMember(id, people[0]).lastPaidRound, round);
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.NotCandidate.selector);
        kocok.reveal(id, _secret(people[0], round));

        // tidak ada yang membuka amplop: cadangan blockhash tidak boleh memilih A
        (, uint64 rdl) = _deadlines(id);
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        assertTrue(_lastWinner() != people[0]);
    }

    function test_queue_payingAgainStopsNewDebt() public {
        uint256 id = _createAndFill(0);
        uint256 others = _allMask() & ~uint256(1);
        _playRound(id, _allMask(), others);
        _playRound(id, others, others);
        _playRound(id, others, others);
        uint256 debtBefore = kocok.getMember(id, people[0]).debt;
        _playRound2(id);
        assertEq(kocok.getMember(id, people[0]).debt, debtBefore, "putaran ini dibayar sendiri");
    }

    function _playRound2(uint256 id) internal {
        uint8 round = _round(id);
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            bytes32 com;
            if (!m.won && m.deferredRound == 0) com = kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(cdl + 1);
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.won || m.deferredRound != 0) continue;
            vm.prank(people[i]);
            kocok.reveal(id, _secret(people[i], round));
        }
        vm.warp(rdl + 1);
        vm.prank(keeper);
        kocok.draw(id);
    }

    // ------------------------------------------------------------ batas antrean: piutang selalu tertutup

    /// @dev Kasus terburuk tiap ukuran grup: tepat size / 2 anggota berhenti setelah bergabung, fee maksimal.
    function test_queueLimit_debtsCoveredForEverySize() public {
        for (uint8 size = 3; size <= 20; ++size) {
            uint256 snap = vm.snapshotState();
            _runToEnd(size, 200, FULL, (uint256(1) << (size / 2)) - 1, bytes32(uint256(size)));
            vm.revertToState(snap);
        }
    }

    /// @dev Pola macet acak untuk ukuran grup acak, coverage 100%.
    /// forge-config: default.fuzz.runs = 64
    function testFuzz_queueLimit_debtsCovered(uint8 sizeRaw, uint16 feeRaw, uint256 stopMask, bytes32 entropy) public {
        uint8 size = uint8(bound(sizeRaw, 3, 20));
        _runToEnd(size, uint16(bound(feeRaw, 0, 200)), FULL, stopMask, entropy);
    }

    /// @dev Coverage di batas tabel: kredit pemenang yang kabur bisa membuat utang antrean tidak tertagih penuh.
    ///      Uang tetap utuh dan tidak ada piutang tersisa, tapi sebagian bisa dihapus (getUncoveredDebt).
    /// forge-config: default.fuzz.runs = 64
    function testFuzz_queuePartial_settlesAndKeepsMoney(uint8 sizeRaw, uint256 stopMask, bytes32 entropy) public {
        uint8 size = uint8(bound(sizeRaw, 3, 20));
        _runToEnd(size, 100, uint16(kocok.minCoverageBps(size)), stopMask, entropy);
    }

    /// @dev Temuan: di coverage di bawah 100%, pemenang yang kabur membawa kredit, sehingga pot pemenang antrean menyusut
    ///      tanpa ada yang bisa ditagih. Utangnya tidak tertagih penuh, walaupun batas antrean tidak dilewati.
    ///      Sumbernya kredit, bukan panjang antrean, jadi menurunkan batas antrean tidak memperbaikinya.
    function test_queuePartial_runawayCreditCanLeaveDebtUncovered() public {
        uint256 id = _createAndFillWith(0, 6_400);
        uint256 active = _allMask();
        uint256 queued = 1 << 0; // satu orang saja yang antre, jauh di bawah batas 2
        address first = _playRound(id, active, active);
        assertTrue(first != people[0], "yang antre bukan pemenang pertama");

        // setiap pemenang langsung kabur, dan orang pertama berhenti menyetor sejak putaran 2
        active = _without(active, first) & ~queued;
        for (uint256 r = 1; r < SIZE && _status(id) == Kocok.Status.Active; ++r) {
            address winner = _playRound(id, active, active);
            if (winner != address(0)) active = _without(active, winner);
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        assertEq(kocok.getDeferredCount(id), 1);
        assertGt(kocok.getUncoveredDebt(id), 0, "ada utang yang dihapus");
        emit log_named_uint("utang tidak tertagih", kocok.getUncoveredDebt(id));

        for (uint256 i; i < SIZE; ++i) {
            assertEq(kocok.getMember(id, people[i]).debt, 0);
            assertEq(kocok.getMember(id, people[i]).credit, 0);
        }
        _withdrawAll(id);
        assertEq(qusdc.balanceOf(address(kocok)), 0, "uang tetap utuh, tidak ada yang terkunci");
    }

    function _without(uint256 mask, address who) internal view returns (uint256) {
        for (uint256 i; i < SIZE; ++i) {
            if (people[i] == who) return mask & ~(uint256(1) << i);
        }
        return mask;
    }

    /// @dev Di coverage di bawah 100%, pemenang yang menarik hadiah lalu kabur meninggalkan utang yang tidak bisa ditagih.
    ///      Uang tetap utuh, dan kerugiannya persis sebesar kredit yang dibawa kabur.
    function test_queuePartial_claimedCreditLeavesDebtUncovered() public {
        uint256 id = _createAndFillWith(0, 7_000);
        address runner = _playRound(id, _allMask(), _allMask());
        vm.prank(runner);
        kocok.claim(id);
        uint256 others = _without(_allMask(), runner);
        for (uint256 r = 1; r < SIZE; ++r) {
            _playRound(id, others, others);
        }
        assertEq(kocok.getUncoveredDebt(id), 120e6, "kredit 30% x 400 tidak tertagih");

        int256 honestNet;
        _withdrawAll(id);
        for (uint256 i; i < SIZE; ++i) {
            if (people[i] != runner) honestNet += _net(i);
        }
        assertEq(honestNet, -120e6);
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    /// @param stopMask anggota yang berhenti menyetor sejak putaran 2
    function _runToEnd(uint8 size, uint16 fee, uint16 coverage, uint256 stopMask, bytes32 entropy) internal {
        vm.prank(people[0]);
        uint256 id = kocok.createGroup(size, C, G, PERIOD, REVEAL, fee, coverage);
        address[] memory all = new address[](size);
        for (uint256 i; i < size; ++i) {
            all[i] = makeAddr(string.concat("q", vm.toString(i)));
            qusdc.mint(all[i], START_BALANCE);
            vm.startPrank(all[i]);
            qusdc.approve(address(kocok), type(uint256).max);
            kocok.join(id, G);
            vm.stopPrank();
        }

        uint256 feesBefore = qusdc.balanceOf(keeper);
        for (uint256 r; r < size && _status(id) == Kocok.Status.Active; ++r) {
            _roundFor(id, all, stopMask, r == 0, entropy);
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed), "grup selalu selesai");
        if (coverage == FULL) assertEq(kocok.getUncoveredDebt(id), 0, "piutang tertutup");

        uint256 total;
        uint256 queued;
        for (uint256 i; i < size; ++i) {
            Kocok.Member memory m = kocok.getMember(id, all[i]);
            assertEq(m.debt, 0);
            assertEq(m.credit, 0);
            if (m.deferredRound != 0) queued++;
            if (m.collateral + m.withheld + m.claimable > 0) {
                vm.prank(all[i]);
                kocok.withdraw(id);
            }
            total += qusdc.balanceOf(all[i]);
        }
        assertLe(queued, size / 2, "antrean tidak melewati batas");
        assertEq(qusdc.balanceOf(address(kocok)), 0, "kontrak kosong");
        assertEq(total + qusdc.balanceOf(keeper) - feesBefore, uint256(size) * START_BALANCE, "uang utuh");
    }

    function _roundFor(uint256 id, address[] memory all, uint256 stopMask, bool first, bytes32 entropy) internal {
        uint8 round = _round(id);
        for (uint256 i; i < all.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, all[i]);
            if (m.expelled || (!first && (stopMask >> i) & 1 == 1)) continue;
            bytes32 com;
            if (!m.won && m.deferredRound == 0) com = kocok.computeCommitment(_secret(all[i], round), all[i], id, round);
            vm.prank(all[i]);
            kocok.contribute(id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(cdl + 1);
        for (uint256 i; i < all.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, all[i]);
            if (m.won || m.expelled || m.deferredRound != 0 || m.lastPaidRound != round) continue;
            if (uint256(keccak256(abi.encode(entropy, round, i))) % 4 == 0) continue; // sebagian lupa membuka amplop
            vm.prank(all[i]);
            kocok.reveal(id, _secret(all[i], round));
        }
        vm.warp(rdl + 1);
        vm.prank(keeper);
        kocok.draw(id);
    }

    // ------------------------------------------------------------ denda tidak membuka amplop

    function test_revealFine_onlyBelowFullCoverage() public {
        uint256 others = _allMask() & ~uint256(1);
        uint256 full = _createAndFill(0);
        _playRound(full, _allMask(), others);
        assertEq(kocok.getMember(full, people[0]).collateral, G, "coverage 100% tanpa denda");

        uint256 partialId = _createAndFillWith(0, ALLOWED);
        address winner = _playRound(partialId, _allMask(), others);
        assertEq(kocok.getMember(partialId, people[0]).collateral, 0, "1 setoran dari jaminan");
        assertEq(kocok.getMember(partialId, winner).collateral, G, "pemenang tidak menerima denda");
        uint256 total;
        for (uint256 i = 1; i < SIZE; ++i) {
            total += kocok.getMember(partialId, people[i]).collateral;
        }
        assertEq(total, 4 * G + C, "denda pindah ke anggota lain, tidak hilang");
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(partialId) + kocok.groupLiabilities(full));
    }

    /// @dev Menghabiskan jaminan dulu tidak membuat denda gratis: kekurangannya menjadi utang yang tetap ditagih.
    function test_revealFine_emptyCollateralBecomesDebt() public {
        uint256 id = _createAndFillWith(0, ALLOWED);
        uint256 others = _allMask() & ~uint256(1);
        _playRound(id, others, others); // A melewati setoran, jaminannya habis
        assertEq(kocok.getMember(id, people[0]).collateral, 0);

        _playRound(id, _allMask(), others); // A menyetor, tapi amplopnya tidak dibuka
        assertEq(kocok.getMember(id, people[0]).debt, C);
        uint256 credits;
        for (uint256 i = 1; i < SIZE; ++i) {
            credits += kocok.getMember(id, people[i]).credit;
        }
        assertEq(credits, C);

        for (uint256 r = 2; r < SIZE; ++r) {
            _playRound(id, _allMask(), _allMask());
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        assertEq(kocok.getUncoveredDebt(id), 0);
        assertEq(kocok.getMember(id, people[0]).debt, 0);
        _withdrawAll(id);
        assertEq(_net(0), -int256(C), "A membayar denda");
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    /// @dev Utang denda mengunci hadiah sampai grup selesai.
    function test_revealFine_debtLocksClaim() public {
        uint256 id = _createAndFillWith(0, ALLOWED);
        uint256 others = _allMask() & ~uint256(1);
        _playRound(id, others, others);
        _playRound(id, _allMask(), others);
        address winner = _playRound(id, _allMask(), 1 << 0);
        assertEq(winner, people[0]);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.claim(id);
    }

    // ------------------------------------------------------------ batas coverage

    function test_minCoverage_tableForEverySize() public {
        for (uint8 size = 3; size <= 20; ++size) {
            uint16 minimum = uint16(kocok.minCoverageBps(size));
            assertGe(minimum, 5_000);
            kocok.createGroup(size, C, G, PERIOD, REVEAL, 0, minimum);
            kocok.createGroup(size, C, G, PERIOD, REVEAL, 0, FULL);
            vm.expectRevert(Kocok.InvalidParams.selector);
            kocok.createGroup(size, C, G, PERIOD, REVEAL, 0, minimum - 1);
        }
        assertEq(kocok.minCoverageBps(5), 6_400);
        assertEq(kocok.minCoverageBps(10), 8_100);
        assertEq(kocok.minCoverageBps(20), 9_100);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {KocokBase} from "./KocokBase.t.sol";
import {Kocok} from "../src/Kocok.sol";

/// @notice Tes unit. Urutan file ini sama dengan urutan kamu mengisi fungsi di Kocok.sol.
contract KocokTest is KocokBase {
    // ============================================================ 1. computeWithholding
    // Tabel di dokumen rencana: 5 orang, setoran 100, jaminan 100.

    function test_computeWithholding_matchesPlanTable() public view {
        assertEq(kocok.computeWithholding(4, C, G, FULL), 300e6, "menang putaran 1: tahan 300");
        assertEq(kocok.computeWithholding(3, C, G, FULL), 200e6, "menang putaran 2: tahan 200");
        assertEq(kocok.computeWithholding(2, C, G, FULL), 100e6, "menang putaran 3: tahan 100");
        assertEq(kocok.computeWithholding(1, C, G, FULL), 0, "menang putaran 4: tahan 0");
        assertEq(kocok.computeWithholding(0, C, G, FULL), 0, "menang putaran 5: tahan 0");
    }

    function test_computeWithholding_biggerCollateralMeansLessWithheld() public view {
        assertEq(kocok.computeWithholding(4, C, 250e6, FULL), 150e6);
        assertEq(kocok.computeWithholding(4, C, 1_000e6, FULL), 0);
    }

    /// @dev Coverage 60%: hanya 60% sisa utang yang dijamin. Sisanya kredit untuk pemenang.
    function test_computeWithholding_partialCoverageLeavesCredit() public view {
        assertEq(kocok.computeWithholding(4, C, G, PARTIAL), 180e6, "70% x 400 - 100");
        assertEq(kocok.computeWithholding(2, C, G, PARTIAL), 40e6, "70% x 200 - 100");
        assertEq(kocok.computeWithholding(1, C, G, PARTIAL), 0, "70% x 100 < jaminan");
    }

    /// @dev Inti jaminan berjalan: tahanan + jaminan selalu menutup bagian sisa utang yang dijamin, tidak lebih.
    function testFuzz_computeWithholding_coversGuaranteedPart(
        uint8 remaining,
        uint96 c,
        uint96 collateral,
        uint16 coverage
    ) public view {
        coverage = uint16(bound(coverage, 5_000, 10_000));
        uint256 guaranteed = (uint256(remaining) * c * coverage) / 10_000;
        uint256 h = kocok.computeWithholding(remaining, c, collateral, coverage);
        assertGe(h + collateral, guaranteed);
        if (guaranteed > collateral) assertEq(h + collateral, guaranteed);
        else assertEq(h, 0);
    }

    // ============================================================ 2. createGroup

    function test_createGroup_storesParams() public {
        uint256 id = _createWith(100, PARTIAL);
        assertEq(id, 1);
        assertEq(kocok.getCoverageBps(id), PARTIAL);
        (address creator, uint8 size, uint8 round,, uint16 feeBps, Kocok.Status status, uint256 c, uint256 minCol,,,) =
            kocok.getGroup(id);
        assertEq(creator, people[0]);
        assertEq(size, SIZE);
        assertEq(round, 0);
        assertEq(feeBps, 100);
        assertEq(uint8(status), uint8(Kocok.Status.Open));
        assertEq(c, C);
        assertEq(minCol, G);
    }

    function test_createGroup_revertsOnBadParams() public {
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(2, C, G, PERIOD, REVEAL, 0, FULL); // terlalu sedikit anggota
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(21, C, G, PERIOD, REVEAL, 0, FULL); // terlalu banyak anggota
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, 0, G, PERIOD, REVEAL, 0, FULL); // setoran nol
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, C - 1, PERIOD, REVEAL, 0, FULL); // jaminan < setoran
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, 0, REVEAL, 0, FULL); // periode nol
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, PERIOD, 0, 0, FULL); // jendela buka nol
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, PERIOD, REVEAL, 201, FULL); // fee > 2%
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, PERIOD, REVEAL, 0, 4_999); // coverage < 50%
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, PERIOD, REVEAL, 0, 10_001); // coverage > 100%
    }

    /// @dev Nilai tepat di batas harus DITERIMA. Menangkap kesalahan < lawan <=.
    function test_createGroup_acceptsBoundaryValues() public {
        kocok.createGroup(3, C, C, PERIOD, REVEAL, 0, FULL); // anggota minimal, jaminan = setoran
        kocok.createGroup(20, C, G, PERIOD, REVEAL, 200, FULL); // anggota maksimal, fee tepat 2%
        uint256 id = kocok.createGroup(SIZE, C, G, PERIOD, REVEAL, 0, 6_400); // coverage tepat di batas 5 anggota
        assertEq(id, 3);
        assertEq(kocok.groupCount(), 3);
    }

    function test_createGroup_emitsEventInDeclaredOrder() public {
        vm.expectEmit(true, true, false, true, address(kocok));
        emit Kocok.GroupCreated(1, people[0], SIZE, C, G, PERIOD, REVEAL, 100, PARTIAL);
        _createWith(100, PARTIAL);
    }

    // ============================================================ 3. join

    function test_join_locksCollateral() public {
        uint256 id = _create(0);
        vm.prank(people[1]);
        kocok.join(id, 150e6);
        assertEq(qusdc.balanceOf(address(kocok)), 150e6);
        assertEq(kocok.getMember(id, people[1]).collateral, 150e6);
        assertTrue(kocok.getMember(id, people[1]).joined);
    }

    function test_join_revertsWhenCollateralTooLow() public {
        uint256 id = _create(0);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.CollateralTooLow.selector);
        kocok.join(id, G - 1);
    }

    function test_join_revertsWhenJoiningTwice() public {
        uint256 id = _create(0);
        vm.startPrank(people[1]);
        kocok.join(id, G);
        vm.expectRevert(Kocok.AlreadyJoined.selector);
        kocok.join(id, G);
        vm.stopPrank();
    }

    function test_join_startsGroupWhenFull() public {
        uint256 id = _createAndFill(0);
        (,, uint8 round, uint8 unwon,, Kocok.Status status,,, uint64 cdl, uint64 rdl,) = kocok.getGroup(id);
        assertEq(uint8(status), uint8(Kocok.Status.Active));
        assertEq(round, 1);
        assertEq(unwon, SIZE);
        assertEq(cdl, block.timestamp + PERIOD);
        assertEq(rdl, cdl + REVEAL);
    }

    function test_join_revertsAfterGroupStarted() public {
        uint256 id = _createAndFill(0);
        address late = makeAddr("terlambat");
        vm.prank(late);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.join(id, G);
    }

    // ============================================================ 4. contribute

    function test_contribute_addsToPot() public {
        uint256 id = _createAndFill(0);
        bytes32 com = kocok.computeCommitment(_secret(people[1], 1), people[1], id, 1);
        vm.prank(people[1]);
        kocok.contribute(id, com);
        assertEq(_pot(id), C);
        assertEq(kocok.getMember(id, people[1]).lastPaidRound, 1);
        assertEq(kocok.getMember(id, people[1]).commitment, com);
    }

    function test_contribute_requiresCommitmentBeforeWinning() public {
        uint256 id = _createAndFill(0);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.MissingCommitment.selector);
        kocok.contribute(id, bytes32(0));
    }

    function test_contribute_revertsWhenPayingTwice() public {
        uint256 id = _createAndFill(0);
        bytes32 com = kocok.computeCommitment(_secret(people[1], 1), people[1], id, 1);
        vm.startPrank(people[1]);
        kocok.contribute(id, com);
        vm.expectRevert(Kocok.AlreadyPaid.selector);
        kocok.contribute(id, com);
        vm.stopPrank();
    }

    function test_contribute_revertsAfterDeadline() public {
        uint256 id = _createAndFill(0);
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.TooLate.selector);
        kocok.contribute(id, bytes32(uint256(1)));
    }

    function test_contribute_revertsForNonMember() public {
        uint256 id = _createAndFill(0);
        vm.prank(makeAddr("orangLain"));
        vm.expectRevert(Kocok.NotMember.selector);
        kocok.contribute(id, bytes32(uint256(1)));
    }

    // ============================================================ 5. reveal

    function test_reveal_acceptsCorrectSecret() public {
        uint256 id = _createAndFill(0);
        bytes32 s = _secret(people[1], 1);
        // hitung komitmen DULU: vm.prank hanya berlaku untuk satu panggilan eksternal berikutnya
        bytes32 com = kocok.computeCommitment(s, people[1], id, 1);
        vm.prank(people[1]);
        kocok.contribute(id, com);
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        vm.prank(people[1]);
        kocok.reveal(id, s);
        assertEq(kocok.getMember(id, people[1]).revealedRound, 1);
    }

    function test_reveal_rejectsWrongSecret() public {
        uint256 id = _createAndFill(0);
        bytes32 com = kocok.computeCommitment(_secret(people[1], 1), people[1], id, 1);
        vm.prank(people[1]);
        kocok.contribute(id, com);
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.BadReveal.selector);
        kocok.reveal(id, bytes32("tebakan"));
    }

    function test_reveal_revertsBeforeContributeDeadline() public {
        uint256 id = _createAndFill(0);
        bytes32 s = _secret(people[1], 1);
        vm.startPrank(people[1]);
        kocok.contribute(id, kocok.computeCommitment(s, people[1], id, 1));
        vm.expectRevert(Kocok.TooEarly.selector);
        kocok.reveal(id, s);
        vm.stopPrank();
    }

    /// @dev Komitmen orang lain tidak bisa dicuri: komitmen terikat ke alamat pemiliknya.
    function test_reveal_cannotCopySomeoneElsesCommitment() public {
        uint256 id = _createAndFill(0);
        bytes32 s = _secret(people[1], 1);
        bytes32 com = kocok.computeCommitment(s, people[1], id, 1);
        vm.prank(people[1]);
        kocok.contribute(id, com);
        vm.prank(people[2]);
        kocok.contribute(id, com); // menyalin komitmen orang lain
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        vm.prank(people[2]);
        vm.expectRevert(Kocok.BadReveal.selector);
        kocok.reveal(id, s);
    }

    // ============================================================ 6. draw

    function test_draw_revertsBeforeRevealDeadline() public {
        uint256 id = _createAndFill(0);
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        vm.expectRevert(Kocok.TooEarly.selector);
        kocok.draw(id);
    }

    function test_draw_firstWinnerGets200AndWithholds300() public {
        uint256 id = _createAndFill(0);
        address winner = _playRound(id, _allMask(), _allMask());
        vm.prank(winner);
        kocok.claim(id);
        Kocok.Member memory w = kocok.getMember(id, winner);
        assertTrue(w.won);
        assertEq(w.wonRound, 1);
        assertEq(w.withheld, 300e6, "tahanan H");
        // saldo: awal - jaminan - setoran + diterima langsung 200
        assertEq(qusdc.balanceOf(winner), START_BALANCE - G - C + 200e6);
        assertEq(_round(id), 2);
    }

    function test_draw_onlyRevealersCanWin() public {
        uint256 id = _createAndFill(0);
        uint256 onlyThird = 1 << 2;
        address winner = _playRound(id, _allMask(), onlyThird);
        assertEq(winner, people[2]);
    }

    function test_draw_paysFeeToKeeper() public {
        uint256 id = _createAndFill(100); // 1%
        _playRound(id, _allMask(), _allMask());
        assertEq(qusdc.balanceOf(keeper), 5e6, "1% dari pot 500");
    }

    function test_draw_fallbackWhenNobodyReveals() public {
        uint256 id = _createAndFill(0);
        address winner = _playRound(id, _allMask(), 0);
        assertTrue(winner != address(0));
        assertTrue(kocok.getMember(id, winner).won);
    }

    /// @dev Yang tidak setor di putaran 1 ditutup dari jaminannya, pot tetap utuh.
    function test_draw_coversMissedPaymentFromCollateral() public {
        uint256 id = _createAndFill(0);
        uint256 allButFirst = _allMask() & ~uint256(1);
        _playRound(id, allButFirst, allButFirst);
        Kocok.Member memory m = kocok.getMember(id, people[0]);
        assertEq(m.collateral, 0);
        assertEq(m.missCount, 1);
        assertFalse(m.expelled);
    }

    // ============================================================ 7. skenario

    function test_fullCycle_everyoneWinsOnceAndEndsEven() public {
        uint256 id = _createAndFill(0);
        address[] memory winners = new address[](SIZE);
        for (uint256 r; r < SIZE; ++r) {
            winners[r] = _playRound(id, _allMask(), _allMask());
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        for (uint256 i; i < SIZE; ++i) {
            for (uint256 j = i + 1; j < SIZE; ++j) assertTrue(winners[i] != winners[j], "pemenang ganda");
        }
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld > 0) {
                vm.prank(people[i]);
                kocok.withdraw(id);
            }
            assertEq(qusdc.balanceOf(people[i]), START_BALANCE, "tanpa fee, semua kembali impas");
        }
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    /// @dev Skenario utama di dokumen: pemenang pertama kabur, grup tetap utuh.
    function test_earlyWinnerRunsAway_groupStaysWhole() public {
        uint256 id = _createAndFill(0);
        address runner = _playRound(id, _allMask(), _allMask());
        vm.prank(runner);
        kocok.claim(id);
        uint256 runnerIdx;
        for (uint256 i; i < SIZE; ++i) if (people[i] == runner) runnerIdx = i;
        uint256 withoutRunner = _allMask() & ~(uint256(1) << runnerIdx);

        for (uint256 r = 1; r < SIZE; ++r) {
            _playRound(id, withoutRunner, withoutRunner);
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));

        // yang kabur tidak untung: sisa tahanan dan jaminannya habis
        Kocok.Member memory r_ = kocok.getMember(id, runner);
        assertEq(r_.collateral + r_.withheld, 0);
        assertEq(qusdc.balanceOf(runner), START_BALANCE - G - C + 200e6, "net kantong nol");

        // semua anggota lain kembali impas
        for (uint256 i; i < SIZE; ++i) {
            if (people[i] == runner) continue;
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld > 0) {
                vm.prank(people[i]);
                kocok.withdraw(id);
            }
            assertEq(qusdc.balanceOf(people[i]), START_BALANCE, "anggota jujur tidak rugi");
        }
    }

    /// @dev Edge paling serius: kabur sebelum pernah menang. Putaran 1 ditutup jaminan, putaran 2 masuk antrean terakhir.
    function test_preWinDefaulter_goesToQueue() public {
        uint256 id = _createAndFill(0);
        // pastikan anggota 1 tidak menang di putaran 1: hanya anggota 2 yang membuka angka
        uint256 allButFirst = _allMask() & ~uint256(1);
        _playRound(id, allButFirst, 1 << 1);
        assertEq(kocok.getMember(id, people[0]).deferredRound, 0, "putaran 1 masih tertutup jaminan");

        _playRound(id, allButFirst, allButFirst);
        Kocok.Member memory m = kocok.getMember(id, people[0]);
        assertFalse(m.expelled);
        assertEq(m.deferredRound, 2);
        assertEq(m.missCount, 2);
        (,,, uint8 unwon,,,,,,,) = kocok.getGroup(id);
        assertEq(unwon, 3, "5 - 2 pemenang, yang antre tetap dihitung");
    }

    /// @dev Antrean grup 5 orang maksimal 2. Orang ketiga yang kehabisan jaminan tetap dikeluarkan.
    function test_preWinDefaulter_overQueueLimitIsExpelled() public {
        uint256 id = _createAndFill(0);
        uint256 honest = (1 << 3) | (1 << 4);
        _playRound(id, _allMask(), 1 << 3);
        _playRound(id, honest, 1 << 4);
        _playRound(id, honest, honest);

        assertEq(kocok.getMember(id, people[0]).deferredRound, 3);
        assertEq(kocok.getMember(id, people[1]).deferredRound, 3);
        Kocok.Member memory third = kocok.getMember(id, people[2]);
        assertTrue(third.expelled);
        assertEq(third.deferredRound, 0);
        assertEq(third.collateral, 0);
        (,,, uint8 unwon,,,,,,,) = kocok.getGroup(id);
        assertEq(unwon, 1, "5 - 3 pemenang (termasuk 1 dari antrean) - 1 dikeluarkan");
    }

    /// @dev Coverage 70%: pemenang putaran 1 dapat kredit nyata, bukan hanya uangnya sendiri.
    function test_draw_partialCoverageGivesCredit() public {
        uint256 id = _createAndFillWith(0, PARTIAL);
        address winner = _playRound(id, _allMask(), _allMask());
        vm.prank(winner);
        kocok.claim(id);
        assertEq(kocok.getMember(id, winner).withheld, 180e6, "tahan 70% x 400 - 100");
        // sudah keluar 200 (setoran + jaminan), menerima 320: kredit bersih 120 = 30% x 400
        assertEq(qusdc.balanceOf(winner), START_BALANCE - G - C + 320e6);
    }

    /// @dev Coverage 70% dan pemenang pertama kabur: kerugian anggota jujur tidak melebihi kredit yang diberikan.
    function test_partialCoverage_runawayLossEqualsCreditGiven() public {
        uint256 id = _createAndFillWith(0, PARTIAL);
        address runner = _playRound(id, _allMask(), _allMask());
        vm.prank(runner);
        kocok.claim(id);
        uint256 runnerIdx;
        for (uint256 i; i < SIZE; ++i) if (people[i] == runner) runnerIdx = i;
        uint256 withoutRunner = _allMask() & ~(uint256(1) << runnerIdx);
        for (uint256 r = 1; r < SIZE; ++r) {
            _playRound(id, withoutRunner, withoutRunner);
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));

        int256 honestNet;
        for (uint256 i; i < SIZE; ++i) {
            if (people[i] == runner) continue;
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld > 0) {
                vm.prank(people[i]);
                kocok.withdraw(id);
            }
            honestNet += int256(qusdc.balanceOf(people[i])) - int256(START_BALANCE);
        }
        assertEq(honestNet, -120e6, "rugi anggota jujur = kredit 30% x 400 yang tidak dijamin");
        assertEq(int256(qusdc.balanceOf(runner)) - int256(START_BALANCE), 120e6, "yang kabur membawa kreditnya");
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    function test_withdraw_revertsBeforeCompleted() public {
        uint256 id = _createAndFill(0);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.withdraw(id);
    }

    function test_withdraw_cannotWithdrawTwice() public {
        uint256 id = _createAndFill(0);
        for (uint256 r; r < SIZE; ++r) {
            _playRound(id, _allMask(), _allMask());
        }
        vm.startPrank(people[0]);
        kocok.withdraw(id);
        vm.expectRevert(Kocok.NothingToWithdraw.selector);
        kocok.withdraw(id);
        vm.stopPrank();
    }
}

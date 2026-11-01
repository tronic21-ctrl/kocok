// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Vm} from "forge-std/Vm.sol";
import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";
import {MockQUSDC} from "../mocks/MockQUSDC.sol";

/// @dev Token yang memotong 1% setiap transfer, untuk menguji asumsi "yang diterima kontrak = yang dicatat".
contract FeeOnTransferQUSDC is MockQUSDC {
    address internal constant SINK = address(0xFEE);

    function _update(address from, address to, uint256 value) internal override {
        if (from == address(0) || to == address(0)) {
            super._update(from, to, value);
            return;
        }
        uint256 cut = value / 100;
        super._update(from, SINK, cut);
        super._update(from, to, value - cut);
    }
}

/// @notice Tes pembuktian audit. Setiap tes di kontrak ini menegaskan perilaku yang AMAN,
///         jadi tes yang GAGAL berarti celahnya ada. Angkanya tercetak di log (-vvv).
contract KocokAuditFindingsTest is KocokBase {
    // ---------------------------------------------------------------- urutan buka amplop

    function _secretOf(uint256 nonce, uint256 i) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("audit", nonce, i));
    }

    /// @dev Seed kalau penyerang (indeks 4) membuka di posisi tertentu di antara 4 anggota jujur (indeks 0 sampai 3).
    function _seedAt(uint256 nonce, uint256 position) internal pure returns (bytes32 seed) {
        uint256 honest;
        for (uint256 slot; slot < 5; ++slot) {
            uint256 who = slot == position ? 4 : honest++;
            seed = keccak256(abi.encodePacked(seed, _secretOf(nonce, who)));
        }
    }

    /// @dev Satu alamat saja, tanpa sybil, tanpa menahan amplop, dan tanpa denda: penyerang menyisip sebelum
    ///      transaksi buka amplop terakhir yang ia lihat di mempool, dan undian berbalik ke dirinya.
    function test_audit_revealOrder_singleAddressSteersToItself() public {
        uint256 id = _createAndFillWith(0, 6_400);
        address attacker = people[4];

        uint256 nonce;
        bool found;
        for (; nonce < 5_000 && !found; ++nonce) {
            found = uint256(_seedAt(nonce, 4)) % 5 != 4 && uint256(_seedAt(nonce, 3)) % 5 == 4;
        }
        assertTrue(found, "kombinasi angka harus ada");
        nonce--;

        for (uint256 i; i < 5; ++i) {
            bytes32 com = kocok.computeCommitment(_secretOf(nonce, i), people[i], id, 1);
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(cdl + 1);
        for (uint256 i; i < 3; ++i) {
            vm.prank(people[i]);
            kocok.reveal(id, _secretOf(nonce, i));
        }

        // tanpa serangan: anggota 3 membuka lebih dulu, penyerang terakhir, penyerang kalah
        uint256 snap = vm.snapshotState();
        vm.prank(people[3]);
        kocok.reveal(id, _secretOf(nonce, 3));
        vm.prank(attacker);
        kocok.reveal(id, _secretOf(nonce, 4));
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        address honestOrderWinner = _lastWinner();
        vm.revertToState(snap);

        // dengan serangan: amplop yang sama persis, hanya urutannya ditukar
        vm.prank(attacker);
        kocok.reveal(id, _secretOf(nonce, 4));
        vm.prank(people[3]);
        kocok.reveal(id, _secretOf(nonce, 3));
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        address attackOrderWinner = _lastWinner();

        Kocok.Member memory a = kocok.getMember(id, attacker);
        emit log_named_address("pemenang urutan normal", honestOrderWinner);
        emit log_named_address("pemenang urutan ditukar", attackOrderWinner);
        emit log_named_uint("hadiah bisa diklaim penyerang", a.claimable);
        emit log_named_uint("uang penyerang yang sudah keluar", C + G);
        assertEq(attackOrderWinner, honestOrderWinner, "amplop sama, urutan beda, pemenang berubah");
    }

    /// @dev Peluang menang satu alamat di grup 5 orang, semua anggota membuka amplop.
    function test_audit_revealOrder_winRateOfSingleAddress() public {
        uint256 trials = 400;
        uint256 base;
        uint256 seesLastTx;
        uint256 seesAllTx;
        for (uint256 nonce; nonce < trials; ++nonce) {
            bool[5] memory wins;
            for (uint256 p; p < 5; ++p) {
                wins[p] = uint256(_seedAt(nonce, p)) % 5 == 4;
            }
            if (wins[4]) base++;
            if (wins[4] || wins[3]) seesLastTx++;
            if (wins[0] || wins[1] || wins[2] || wins[3] || wins[4]) seesAllTx++;
        }
        emit log_named_uint("menang tanpa memilih urutan, dari 400", base);
        emit log_named_uint("menang kalau melihat 1 transaksi terakhir, dari 400", seesLastTx);
        emit log_named_uint("menang kalau melihat semua transaksi, dari 400", seesAllTx);
        assertLe(seesLastTx, base * 12 / 10, "memilih urutan menaikkan peluang menang");
    }

    // ---------------------------------------------------------------- batas waktu

    /// @dev Ketua memasang fase setor 1 detik dan bergabung paling akhir. Hanya ia yang sempat menyetor.
    ///      Berlaku di coverage 100%, yaitu default yang direkomendasikan.
    function test_audit_tinyPeriod_soleContributorTakesVictimsMoney() public {
        address attacker = people[0];
        address victim1 = people[1];
        address victim2 = people[2];
        vm.prank(attacker);
        uint256 id = kocok.createGroup(3, C, G, 1, 1 hours, 200, FULL);
        vm.prank(victim1);
        kocok.join(id, G);
        vm.prank(victim2);
        kocok.join(id, G);

        bytes32 secret = keccak256("penyerang");
        vm.startPrank(attacker);
        kocok.join(id, G); // grup mulai di sini, tenggat setor = sekarang + 1 detik
        kocok.contribute(id, kocok.computeCommitment(secret, attacker, id, 1));
        vm.stopPrank();

        vm.warp(block.timestamp + 2);
        vm.prank(victim1);
        vm.expectRevert(Kocok.TooLate.selector);
        kocok.contribute(id, bytes32(uint256(1)));

        vm.prank(attacker);
        kocok.reveal(id, secret);
        (, uint64 rdl) = _deadlines(id);
        vm.warp(rdl + 1);
        vm.prank(attacker);
        kocok.draw(id);
        assertTrue(kocok.getMember(id, attacker).won, "penyerang satu-satunya kandidat");
        vm.prank(attacker);
        kocok.claim(id);

        // putaran berikutnya sama: tenggat 1 detik, korban tidak sempat, penyerang langsung memanggil draw
        while (_status(id) == Kocok.Status.Active) {
            (, rdl) = _deadlines(id);
            vm.warp(rdl + 1);
            vm.prank(attacker);
            kocok.draw(id);
        }

        for (uint256 i; i < 3; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld + m.claimable == 0) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
        }

        int256 attackerNet = int256(qusdc.balanceOf(attacker)) - int256(START_BALANCE);
        emit log_named_int("hasil bersih penyerang", attackerNet);
        emit log_named_int("hasil bersih korban 1", int256(qusdc.balanceOf(victim1)) - int256(START_BALANCE));
        emit log_named_int("hasil bersih korban 2", int256(qusdc.balanceOf(victim2)) - int256(START_BALANCE));
        emit log_named_string("korban 2 dikeluarkan", kocok.getMember(id, victim2).expelled ? "ya" : "tidak");
        assertLe(attackerNet, 0, "penyerang untung dari tenggat 1 detik di coverage 100%");
    }

    /// @dev Periode maksimal uint32: uang anggota tidak bisa keluar lewat jalur apa pun selama 136 tahun per putaran.
    function test_audit_hugePeriod_locksMoneyForDecades() public {
        vm.prank(people[0]);
        uint256 id = kocok.createGroup(SIZE, C, G, type(uint32).max, type(uint32).max, 0, FULL);
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.join(id, G);
        }

        vm.warp(block.timestamp + 100 * 365 days);
        emit log_named_uint("uang terkunci setelah 100 tahun", qusdc.balanceOf(address(kocok)));

        vm.startPrank(people[1]);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.leave(id);
        vm.expectRevert(Kocok.WrongStatus.selector);
        kocok.withdraw(id);
        vm.stopPrank();

        bool drawWorks;
        try kocok.draw(id) {
            drawWorks = true;
        } catch {}
        assertTrue(drawWorks, "setelah 100 tahun grup tetap tidak bisa bergerak");
    }

    /// @dev Fase buka 1 detik di coverage di bawah 100%. Anggota lain sudah menyetor tapi tidak sempat membuka.
    ///      Penyerang menjadi satu-satunya pembuka, jadi ia menang dan menerima SEMUA denda (cabang receivers == 0).
    function test_audit_tinyRevealWindow_soleRevealerCollectsAllFines() public {
        address attacker = people[0];
        vm.prank(attacker);
        uint256 id = kocok.createGroup(SIZE, C, G, PERIOD, 1, 0, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.join(id, G);
        }
        for (uint256 i; i < SIZE; ++i) {
            bytes32 com = kocok.computeCommitment(_secret(people[i], 1), people[i], id, 1);
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(cdl + 1); // satu-satunya detik yang sah untuk membuka
        vm.prank(attacker);
        kocok.reveal(id, _secret(attacker, 1));
        vm.warp(rdl + 1);
        vm.prank(attacker);
        kocok.draw(id);

        Kocok.Member memory a = kocok.getMember(id, attacker);
        emit log_named_uint("jaminan penyerang setelah menerima denda", a.collateral);
        emit log_named_uint("hadiah yang bisa langsung diklaim", a.claimable);
        emit log_named_uint("jaminan korban setelah denda", kocok.getMember(id, people[1]).collateral);
        vm.prank(attacker);
        kocok.claim(id);

        // sisa putaran: korban tertib menyetor, penyerang tidak menyetor lagi
        while (_status(id) == Kocok.Status.Active) {
            uint8 round = _round(id);
            for (uint256 i = 1; i < SIZE; ++i) {
                Kocok.Member memory m = kocok.getMember(id, people[i]);
                if (m.expelled) continue;
                bytes32 com;
                if (!m.won && m.deferredRound == 0) com = kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
                vm.prank(people[i]);
                kocok.contribute(id, com);
            }
            (, rdl) = _deadlines(id);
            vm.warp(rdl + 1);
            vm.prank(keeper);
            kocok.draw(id);
        }
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld + m.claimable == 0) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
        }

        int256 attackerNet = int256(qusdc.balanceOf(attacker)) - int256(START_BALANCE);
        emit log_named_int("hasil bersih penyerang", attackerNet);
        for (uint256 i = 1; i < SIZE; ++i) {
            emit log_named_int("hasil bersih korban", int256(qusdc.balanceOf(people[i])) - int256(START_BALANCE));
        }
        assertLe(attackerNet, 0, "penyerang untung dari fase buka 1 detik");
    }

    /// @dev Tanpa trik tenggat: fase buka normal 30 menit, 4 anggota lupa atau agent mereka mati.
    ///      SPEC menyebut denda dibagi ke anggota lain "kecuali pemenang putaran itu", tapi di sini pemenang menerima semuanya.
    function test_audit_soleRevealer_winnerShouldNotReceiveFines() public {
        uint256 id = _createAndFillWith(0, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            bytes32 com = kocok.computeCommitment(_secret(people[i], 1), people[i], id, 1);
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(rdl); // detik terakhir: penyerang melihat belum ada yang membuka
        assertGt(rdl, cdl);
        vm.prank(people[0]);
        kocok.reveal(id, _secret(people[0], 1));
        vm.warp(rdl + 1);
        vm.prank(keeper);
        kocok.draw(id);

        Kocok.Member memory winner = kocok.getMember(id, people[0]);
        emit log_named_uint("jaminan pemenang", winner.collateral);
        assertTrue(winner.won);
        assertEq(winner.collateral, G, "pemenang menerima denda semua anggota lain");
    }

    // ---------------------------------------------------------------- kursi grup

    /// @dev Orang asing mengisi kursi terakhir tepat sebelum transaksi leave korban, jadi korban terkunci di grup.
    function test_audit_strangerFillsLastSeat_blocksVictimLeave() public {
        uint256 id = _create(0);
        for (uint256 i; i < SIZE - 1; ++i) {
            vm.prank(people[i]);
            kocok.join(id, G);
        }
        address stranger = makeAddr("orangAsing");
        qusdc.mint(stranger, G);
        vm.startPrank(stranger);
        qusdc.approve(address(kocok), G);
        kocok.join(id, G);
        vm.stopPrank();

        vm.prank(people[1]);
        bool leaveWorks;
        try kocok.leave(id) {
            leaveWorks = true;
        } catch {}
        assertTrue(leaveWorks, "korban tidak bisa keluar karena orang asing mengisi kursi");
    }

    // ---------------------------------------------------------------- token

    /// @dev Kalau token memotong biaya transfer, kontrak mencatat lebih dari yang diterima.
    ///      Grup A keluar utuh memakai uang grup B, dan orang terakhir di grup B tidak bisa keluar.
    function test_audit_feeOnTransfer_oneGroupPaysWithAnotherGroupsMoney() public {
        FeeOnTransferQUSDC token = new FeeOnTransferQUSDC();
        qusdc = token;
        kocok = new Kocok(token);
        for (uint256 i; i < 4; ++i) {
            token.mint(people[i], START_BALANCE);
            vm.prank(people[i]);
            token.approve(address(kocok), type(uint256).max);
        }
        uint256 groupA = _createWith(0, FULL);
        uint256 groupB = _createWith(0, FULL);
        for (uint256 i; i < 4; ++i) {
            vm.prank(people[i]);
            kocok.join(i < 2 ? groupA : groupB, G);
        }

        uint256 balance = token.balanceOf(address(kocok));
        uint256 owed = kocok.groupLiabilities(groupA) + kocok.groupLiabilities(groupB);
        emit log_named_uint("saldo kontrak", balance);
        emit log_named_uint("kewajiban tercatat", owed);

        for (uint256 i; i < 3; ++i) {
            vm.prank(people[i]);
            kocok.leave(i < 2 ? groupA : groupB);
        }
        vm.prank(people[3]);
        bool lastLeaveWorks;
        try kocok.leave(groupB) {
            lastLeaveWorks = true;
        } catch {}
        emit log_named_uint("saldo sebelum orang terakhir keluar", token.balanceOf(address(kocok)));
        assertTrue(lastLeaveWorks, "orang terakhir tidak bisa mengambil jaminannya");
    }

    /// @dev Janji 1 di SPEC memakai kata "selalu sama". Kiriman langsung ke kontrak mematahkannya,
    ///      dan uang itu tidak bisa diambil siapa pun.
    function test_audit_donation_breaksBalanceEqualsLiabilities() public {
        uint256 id = _createAndFill(0);
        qusdc.mint(address(this), 1e6);
        qusdc.transfer(address(kocok), 1e6);
        emit log_named_uint("saldo kontrak", qusdc.balanceOf(address(kocok)));
        emit log_named_uint("kewajiban tercatat", kocok.groupLiabilities(id));
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id), "saldo tidak sama dengan kewajiban");
    }
}

/// @notice Upaya menyerang yang hasilnya NEGATIF. Tes ini diharapkan LULUS, dan menjadi penjaga regresi.
contract KocokAuditDefensesTest is KocokBase {
    /// @dev Kalau ada yang membuka amplop, pemanggil draw dan waktu pemanggilan tidak bisa mengubah pemenang.
    function test_audit_keeperCannotChangeWinnerWhenSomeoneRevealed() public {
        uint256 id = _createAndFillWith(200, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            bytes32 com = kocok.computeCommitment(_secret(people[i], 1), people[i], id, 1);
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(cdl + 1);
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.reveal(id, _secret(people[i], 1));
        }

        address first;
        for (uint256 attempt; attempt < 30; ++attempt) {
            uint256 snap = vm.snapshotState();
            vm.warp(rdl + 1 + attempt * 13 hours);
            vm.roll(block.number + 1 + attempt * 7);
            vm.recordLogs();
            vm.prank(address(uint160(0xBEEF + attempt)));
            kocok.draw(id);
            address winner = _lastWinner();
            if (attempt == 0) first = winner;
            assertEq(winner, first, "pemanggil atau waktu mengubah pemenang");
            vm.revertToState(snap);
        }
    }

    /// @dev Komitmen orang lain tidak bisa disalin, dan komitmen putaran atau grup lain tidak berlaku.
    function test_audit_commitmentCannotBeCopiedOrReplayed() public {
        uint256 idA = _createAndFill(0);
        uint256 idB = _createAndFill(0);
        bytes32 secret = keccak256("rahasia korban");
        bytes32 victimCommit = kocok.computeCommitment(secret, people[0], idA, 1);

        vm.prank(people[0]);
        kocok.contribute(idA, victimCommit);
        vm.prank(people[1]);
        kocok.contribute(idA, victimCommit); // penyalin
        vm.prank(people[0]);
        kocok.contribute(idB, victimCommit); // pakai ulang di grup lain

        (uint64 cdl,) = _deadlines(idA);
        vm.warp(cdl + 1);
        vm.prank(people[1]);
        vm.expectRevert(Kocok.BadReveal.selector);
        kocok.reveal(idA, secret);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.BadReveal.selector);
        kocok.reveal(idB, secret);
        vm.prank(people[0]);
        kocok.reveal(idA, secret);
    }

    /// @dev Kekacauan di satu grup tidak mengubah kewajiban grup lain.
    function test_audit_groupsAreIsolated() public {
        uint256 idA = _createAndFillWith(200, 6_400);
        uint256 idB = _createAndFill(100);
        uint256 beforeB = kocok.groupLiabilities(idB);
        Kocok.Member memory memberB = kocok.getMember(idB, people[0]);

        while (_status(idA) == Kocok.Status.Active) {
            _playRound(idA, 0, 0);
        }
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(idA, people[i]);
            if (m.collateral + m.withheld + m.claimable == 0) continue;
            vm.prank(people[i]);
            kocok.withdraw(idA);
        }

        assertEq(kocok.groupLiabilities(idA), 0);
        assertEq(kocok.groupLiabilities(idB), beforeB);
        assertEq(kocok.getMember(idB, people[0]).collateral, memberB.collateral);
        assertEq(qusdc.balanceOf(address(kocok)), beforeB, "uang grup B utuh");
    }
}

/// @notice Fuzz yang lebih liar dari tes lama: yang tidak tertib menyetor dan membuka amplop secara acak per putaran
///         (termasuk berhenti lalu menyetor lagi saat antre), coverage acak, jaminan acak, dan fee acak.
///         Diharapkan LULUS. Kalau gagal, berarti ada jalur uang yang belum diketahui.
contract KocokAuditChaosTest is KocokBase {
    uint256 internal gameId;
    address[] internal players;
    uint256 internal honestMask;
    bytes32 internal chaos;
    uint256[] internal feeBorne;
    uint256 internal creditGiven;

    function testFuzz_audit_chaos_fullCoverage(uint8 sizeRaw, uint16 feeRaw, uint256 mask, bytes32 entropy) public {
        uint8 size = uint8(bound(sizeRaw, 3, 20));
        _run(size, uint16(bound(feeRaw, 0, 200)), FULL, mask, entropy);

        for (uint256 i; i < size; ++i) {
            if (!_isHonest(i)) continue;
            int256 net = int256(qusdc.balanceOf(players[i])) - int256(START_BALANCE);
            assertGe(net, -int256(feeBorne[i]), "anggota tertib rugi lebih dari fee");
        }
        assertEq(kocok.getUncoveredDebt(gameId), 0, "piutang tidak tertutup di coverage 100%");
    }

    function testFuzz_audit_chaos_partialCoverage(uint8 sizeRaw, uint16 coverageRaw, uint256 mask, bytes32 entropy) public {
        uint8 size = uint8(bound(sizeRaw, 3, 20));
        uint16 coverage = uint16(bound(coverageRaw, kocok.minCoverageBps(size), FULL - 1));
        _run(size, 0, coverage, mask, entropy);

        for (uint256 i; i < size; ++i) {
            if (!_isHonest(i)) continue;
            int256 net = int256(qusdc.balanceOf(players[i])) - int256(START_BALANCE);
            assertGe(net + int256(uint256(size)), -int256(creditGiven), "anggota tertib rugi melebihi total kredit");
        }
    }

    function _isHonest(uint256 i) internal view returns (bool) {
        return (honestMask >> i) & 1 == 1;
    }

    function _roll(string memory tag, uint256 round, uint256 i, uint256 odds) internal view returns (bool) {
        return uint256(keccak256(abi.encode(chaos, tag, round, i))) % odds == 0;
    }

    function _run(uint8 size, uint16 fee, uint16 coverage, uint256 mask, bytes32 entropy) internal {
        honestMask = mask | 1;
        chaos = entropy;
        vm.prank(people[0]);
        gameId = kocok.createGroup(size, C, G, PERIOD, REVEAL, fee, coverage);
        feeBorne = new uint256[](size);
        for (uint256 i; i < size; ++i) {
            address p = makeAddr(string.concat("kacau", vm.toString(i)));
            players.push(p);
            qusdc.mint(p, START_BALANCE);
            vm.startPrank(p);
            qusdc.approve(address(kocok), type(uint256).max);
            kocok.join(gameId, G + uint256(keccak256(abi.encode(entropy, "jaminan", i))) % (2 * C + 1));
            vm.stopPrank();
        }

        for (uint256 r; r < size && _status(gameId) == Kocok.Status.Active; ++r) {
            _playChaosRound();
            assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(gameId), "saldo beda dengan kewajiban");
        }
        assertEq(uint8(_status(gameId)), uint8(Kocok.Status.Completed), "grup harus selesai");

        uint256 total = qusdc.balanceOf(keeper);
        for (uint256 i; i < size; ++i) {
            Kocok.Member memory m = kocok.getMember(gameId, players[i]);
            assertEq(m.debt + m.credit, 0, "utang atau piutang tersisa");
            if (m.collateral + m.withheld + m.claimable > 0) {
                vm.prank(players[i]);
                kocok.withdraw(gameId);
            }
            total += qusdc.balanceOf(players[i]);
        }
        assertEq(qusdc.balanceOf(address(kocok)), 0, "ada uang tertinggal");
        assertEq(total, START_BALANCE * size, "uang hilang atau tercipta");
    }

    function _playChaosRound() internal {
        uint8 round = _round(gameId);
        for (uint256 i; i < players.length; ++i) {
            Kocok.Member memory m = kocok.getMember(gameId, players[i]);
            if (m.expelled) continue;
            if (!_isHonest(i) && _roll("setor", round, i, 2)) continue;
            bytes32 com;
            if (!m.won && m.deferredRound == 0) {
                com = kocok.computeCommitment(_secret(players[i], round), players[i], gameId, round);
            }
            vm.prank(players[i]);
            kocok.contribute(gameId, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(gameId);
        vm.warp(cdl + 1);
        for (uint256 i; i < players.length; ++i) {
            Kocok.Member memory m = kocok.getMember(gameId, players[i]);
            if (m.won || m.expelled || m.deferredRound != 0 || m.commitRound != round) continue;
            if (!_isHonest(i) && _roll("buka", round, i, 3)) continue;
            vm.prank(players[i]);
            kocok.reveal(gameId, _secret(players[i], round));
        }
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(gameId);
        _account(round);
        _claimAsap();
    }

    function _account(uint8 round) internal {
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 sig = keccak256("Drawn(uint256,uint8,address,uint256,uint256,uint256,address,bool)");
        (,,, uint8 unwon,,,,,,,) = kocok.getGroup(gameId);
        for (uint256 l; l < logs.length; ++l) {
            if (logs[l].topics[0] != sig) continue;
            address winner = address(uint160(uint256(logs[l].topics[3])));
            (,, uint256 fee,,) = abi.decode(logs[l].data, (uint256, uint256, uint256, address, bool));
            for (uint256 i; i < players.length; ++i) {
                if (players[i] != winner) continue;
                feeBorne[i] += fee;
                Kocok.Member memory m = kocok.getMember(gameId, winner);
                uint256 owed = uint256(unwon) * C;
                uint256 secured = m.withheld + m.collateral;
                if (m.wonRound == round && m.deferredRound == 0 && !_isHonest(i) && owed > secured) {
                    creditGiven += owed - secured;
                }
            }
        }
    }

    function _claimAsap() internal {
        for (uint256 i; i < players.length; ++i) {
            if (_isHonest(i)) continue;
            Kocok.Member memory m = kocok.getMember(gameId, players[i]);
            if (m.claimable == 0) continue;
            if ((m.deferredRound != 0 || m.debt > 0) && _status(gameId) != Kocok.Status.Completed) continue;
            vm.prank(players[i]);
            kocok.claim(gameId);
        }
    }
}

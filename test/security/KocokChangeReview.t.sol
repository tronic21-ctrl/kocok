// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";
import {MockQUSDC} from "../mocks/MockQUSDC.sol";

/// @notice Review keamanan commit 0d09950: fase minimal immutable, aturan denda batal, seed di-hash sebelum modulo.
///         Tes di sini LULUS dan mengunci perilaku sekarang. Kalau aturannya diperbaiki, tes temuan akan gagal
///         dan perlu diganti dengan tes yang memeriksa perilaku baru.
contract KocokChangeReviewTest is KocokBase {
    uint16 internal constant MIN_COV_5 = 6_400;

    function _sec(address who, uint8 round, uint256 salt) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("change-review", who, round, salt));
    }

    function _h(bytes32 secret, address who) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(secret, who));
    }

    /// @dev Sama dengan _pickWinner jalur utama.
    function _pick(bytes32 seed, uint256 count) internal pure returns (uint256) {
        return uint256(keccak256(abi.encode(seed))) % count;
    }

    function _commitAs(uint256 id, address who, bytes32 secret) internal {
        bytes32 com = kocok.computeCommitment(secret, who, id, _round(id));
        vm.prank(who);
        kocok.contribute(id, com);
    }

    function _openAs(uint256 id, address who, bytes32 secret) internal {
        vm.prank(who);
        kocok.reveal(id, secret);
    }

    function _drawAs(uint256 id) internal returns (address winner) {
        (, uint64 rdl) = _deadlines(id);
        vm.warp(rdl + 1);
        vm.prank(keeper);
        kocok.draw(id);
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.won && m.wonRound == _roundBefore) return people[i];
        }
    }

    uint8 internal _roundBefore;

    // ================================================================ temuan 1

    /// @dev Penyerang dua alamat A dan B (people[3], people[4]). H0 membuka, H1 dan H2 lupa.
    ///      Penyerang menggiling salt rahasianya sendiri hanya untuk menyusun skenario yang bisa diulang. Di dunia
    ///      nyata ia tidak perlu menggiling: ia cukup menunggu sampai akhir fase buka, lalu memilih membuka B atau tidak.
    ///      Hasil: B menahan amplop, A menang pasti, dan B tidak didenda karena pembuka (H0, A) = 2 < penahan (H1, H2, B) = 3.
    function test_openRisk_twoAddr_freeWithholdWhenHonestForget() public {
        uint256 id = _createAndFillWith(0, MIN_COV_5);
        address h0 = people[0];
        address a = people[3];
        address b = people[4];

        bytes32 sH0 = _sec(h0, 1, 0);
        uint256 salt = 1;
        for (;; ++salt) {
            bytes32 withB = _h(sH0, h0) ^ _h(_sec(a, 1, salt), a) ^ _h(_sec(b, 1, salt), b);
            bytes32 withoutB = _h(sH0, h0) ^ _h(_sec(a, 1, salt), a);
            // kandidat urut gabung: [H0, A, B] dan [H0, A]
            if (_pick(withB, 3) == 0 && _pick(withoutB, 2) == 1) break;
        }

        _commitAs(id, h0, sH0);
        _commitAs(id, people[1], _sec(people[1], 1, 0));
        _commitAs(id, people[2], _sec(people[2], 1, 0));
        _commitAs(id, a, _sec(a, 1, salt));
        _commitAs(id, b, _sec(b, 1, salt));
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);

        _openAs(id, h0, sH0);
        _openAs(id, a, _sec(a, 1, salt));

        // jalur jujur untuk perbandingan: kalau B ikut membuka, H0 yang menang
        uint256 snap = vm.snapshotState();
        _openAs(id, b, _sec(b, 1, salt));
        _roundBefore = 1;
        assertEq(_drawAs(id), h0, "kalau B membuka, H0 menang");
        vm.revertToState(snap);

        // jalur penyerang: B menahan amplop
        _roundBefore = 1;
        assertEq(_drawAs(id), a, "B menahan, A menang");
        assertEq(kocok.getMember(id, b).collateral, G, "B tidak didenda");
        assertEq(kocok.getMember(id, b).debt, 0, "B tidak berutang denda");
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id), "saldo tetap sama dengan kewajiban");
    }

    /// @dev Pembanding: kalau H1 ikut membuka (pembuka 3, penahan 2), langkah B yang sama didenda 1 setoran.
    ///      Jadi biaya menahan amplop bagi penyerang bergantung pada berapa anggota jujur yang lupa, bukan pada dirinya.
    function test_change_finding1_sameMoveIsFinedWhenHonestOpen() public {
        uint256 id = _createAndFillWith(0, MIN_COV_5);
        address b = people[4];
        for (uint256 i; i < SIZE; ++i) {
            _commitAs(id, people[i], _sec(people[i], 1, 7));
        }
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        _openAs(id, people[0], _sec(people[0], 1, 7));
        _openAs(id, people[1], _sec(people[1], 1, 7));
        _openAs(id, people[3], _sec(people[3], 1, 7));
        _roundBefore = 1;
        _drawAs(id);
        Kocok.Member memory mb = kocok.getMember(id, b);
        assertEq(G - mb.collateral + mb.debt, C, "B didenda 1 setoran");
    }

    /// @dev Peluang menang penyerang dua alamat di putaran 1 grup 5 orang, H0 membuka, H1 dan H2 lupa.
    ///      Ini perhitungan murni dengan rumus pemilihan yang sama dengan kontrak (bukan simulasi on-chain);
    ///      mekanismenya sudah dibuktikan on-chain di test_openRisk_twoAddr_freeWithholdWhenHonestForget.
    ///      Pilihan gratis bagi penyerang: buka keduanya (pembuka 3 >= penahan 2, yang didenda hanya H1 dan H2),
    ///      hanya A (pembuka 2 < penahan 3, batal), hanya B (batal). Dasar tanpa memilih: 2/3.
    function test_openRisk_twoAddr_winProbabilityWithFreeOptions() public pure {
        uint256 trials = 3_000;
        uint256 baseline;
        uint256 withOptions;
        for (uint256 t; t < trials; ++t) {
            bytes32 hh = keccak256(abi.encode("jujur", t));
            bytes32 ha = keccak256(abi.encode("A", t));
            bytes32 hb = keccak256(abi.encode("B", t));
            bool both = _pick(hh ^ ha ^ hb, 3) != 0; // [H0, A, B]
            bool onlyA = _pick(hh ^ ha, 2) == 1; // [H0, A]
            bool onlyB = _pick(hh ^ hb, 2) == 1; // [H0, B]
            if (both) baseline++;
            if (both || onlyA || onlyB) withOptions++;
        }
        // teori: 2/3 = 66,7% dan 1 - (1/3)(1/2)(1/2) = 91,7%
        assertApproxEqAbs(baseline * 1000 / trials, 667, 30);
        assertApproxEqAbs(withOptions * 1000 / trials, 917, 20);
    }

    // ================================================================ temuan 2

    /// @dev Penjaga 24 jam / 12 jam hanya ada di skrip. Siapa pun bisa men-deploy bytecode Kocok yang sama di chain 1990
    ///      dengan fase minimal 1 detik, dan kode sumbernya tetap cocok saat diverifikasi di explorer.
    function test_openRisk_mainnetFloorOnlyInScript() public {
        vm.chainId(1990);
        MockQUSDC token = new MockQUSDC();
        Kocok k = new Kocok(token, 1, 1);
        assertEq(k.MIN_PERIOD(), 1);
        assertEq(k.MIN_REVEAL_WINDOW(), 1);
        assertEq(k.createGroup(5, 100e6, 100e6, 1, 1, 200, MIN_COV_5), 1, "grup dengan fase 1 detik diterima");
    }

    // ================================================================ yang diperiksa dan aman

    /// @dev Anggota antrean, yang dikeluarkan, yang tidak menyetor, dan pemenang lama tidak dihitung sebagai pembuka
    ///      maupun penahan. Putaran 2: people[0] sudah menang, people[1] tidak menyetor sendiri (ditutup jaminan),
    ///      people[2] membuka, people[3] dan people[4] menahan. Pembuka 1 < penahan 2, jadi batal. Kalau pemenang lama
    ///      atau yang antre ikut terhitung sebagai pembuka, denda akan ditagih.
    function test_change_check_countsIgnoreNonCandidates() public {
        uint256 id = _createAndFillWith(0, MIN_COV_5);
        // putaran 1: semua menyetor, people[0] satu-satunya pembuka, jadi pasti menang
        for (uint256 i; i < SIZE; ++i) {
            _commitAs(id, people[i], _sec(people[i], 1, 3));
        }
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        _openAs(id, people[0], _sec(people[0], 1, 3));
        _roundBefore = 1;
        assertEq(_drawAs(id), people[0]);

        // putaran 2
        vm.prank(people[0]);
        kocok.contribute(id, bytes32(0));
        for (uint256 i = 2; i < SIZE; ++i) {
            _commitAs(id, people[i], _sec(people[i], 2, 3));
        }
        (cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
        _openAs(id, people[2], _sec(people[2], 2, 3));
        uint256 c3 = kocok.getMember(id, people[3]).collateral;
        uint256 c4 = kocok.getMember(id, people[4]).collateral;
        _roundBefore = 2;
        assertEq(_drawAs(id), people[2]);
        assertTrue(kocok.getMember(id, people[1]).commitRound != 2, "people[1] tidak menyetor sendiri");
        assertEq(kocok.getMember(id, people[3]).collateral, c3, "denda batal");
        assertEq(kocok.getMember(id, people[4]).collateral, c4, "denda batal");
        assertEq(kocok.getMember(id, people[3]).debt + kocok.getMember(id, people[4]).debt, 0);
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }
}

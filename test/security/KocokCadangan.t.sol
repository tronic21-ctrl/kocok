// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Vm} from "forge-std/Vm.sol";
import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";

/// @notice Risiko yang diakui (bukan bug yang diperbaiki, kontrak beku): kalau tidak ada calon yang membuka amplop,
///         _pickWinner memakai cara cadangan dengan seed keccak256(blockhash(block.number - 1), groupId, round).
///         Tes ini mendokumentasikan perilakunya:
///         1. Di jaringan dengan blockhash sungguhan, pemanggil draw bisa memilih pemenang dengan memilih blok.
///         2. Di QIE testnet blockhash bernilai 0 (docs/bukti-blockhash.md), jadi pemenang bisa dihitung sejak grup dibuat.
///         3. Draw yang sangat terlambat tidak revert, karena acuannya selalu blok tepat sebelum blok draw.
///         Penanganannya di luar kontrak: teks yang jujur dan ajakan membuka amplop (cukup satu orang).
contract KocokCadanganTest is KocokBase {
    bytes32 private constant DRAWN = keccak256("Drawn(uint256,uint8,address,uint256,uint256,uint256,address,bool)");

    /// @dev Semua yang belum menang setor, tidak ada yang membuka, lalu waktu buka amplop habis.
    function _putaranTanpaBuka(uint256 id) internal returns (uint64 rdl) {
        uint8 round = _round(id);
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            bytes32 commitment = m.won ? bytes32(0) : kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
            vm.prank(people[i]);
            kocok.contribute(id, commitment);
        }
        uint64 cdl;
        (cdl, rdl) = _deadlines(id);
        vm.warp(rdl + 1);
    }

    function _draw(uint256 id) internal returns (address winner, bool fallbackSeed) {
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        for (uint256 i = logs.length; i > 0; --i) {
            if (logs[i - 1].topics[0] != DRAWN) continue;
            winner = address(uint160(uint256(logs[i - 1].topics[3])));
            (,,,, fallbackSeed) = abi.decode(logs[i - 1].data, (uint256, uint256, uint256, address, bool));
            break;
        }
    }

    /// @dev Calon cara cadangan, urut g.members, sama dengan _collectCandidates(onlyRevealed = false).
    function _calon(uint256 id) internal view returns (address[] memory daftar) {
        address[] memory anggota = kocok.getMembers(id);
        uint256 n;
        daftar = new address[](anggota.length);
        for (uint256 i; i < anggota.length; ++i) {
            Kocok.Member memory m = kocok.getMember(id, anggota[i]);
            if (!m.won && !m.expelled && m.deferredRound == 0) daftar[n++] = anggota[i];
        }
        assembly { mstore(daftar, n) }
    }

    /// @dev Rumus _pickWinner jalur cadangan, bisa dihitung siapa pun sebelum mengirim draw.
    function _ramal(bytes32 hashSebelum, uint256 id, uint8 round, address[] memory calon) internal pure returns (address) {
        return calon[uint256(keccak256(abi.encodePacked(hashSebelum, id, round))) % calon.length];
    }

    /// @notice Dua calon, tidak ada yang membuka. Dalam 5 blok sesudah batas (sekitar 20 detik di QIE, 4,3 detik per
    ///         blok; keeper grup 3 baru mengirim draw sekitar 20 detik sesudah batas), pemenang berbeda-beda menurut blok,
    ///         dan hasil setiap blok bisa dihitung sebelum mengirim. Jadi pemanggil draw yang menunggu blok yang cocok
    ///         bisa memilih pemenang. Risiko yang diakui di SPEC.md (cadangan blockhash lemah).
    function test_fallback_twoCandidates_callerPicksWinnerByBlock() public {
        uint256 id = _createAndFill(0);
        for (uint256 r; r < SIZE - 2; ++r) {
            _playRound(id, _allMask(), _allMask());
        }
        _putaranTanpaBuka(id);
        uint8 round = _round(id);
        address[] memory calon = _calon(id);
        assertEq(calon.length, 2, "dua calon tersisa");

        bool[2] memory pernahMenang;
        uint256 dasar = block.number;
        for (uint256 k = 1; k <= 5; ++k) {
            uint256 snap = vm.snapshotState();
            bytes32 hashSebelum = keccak256(abi.encode("blok", k));
            vm.roll(dasar + k);
            vm.setBlockhash(dasar + k - 1, hashSebelum);
            address ramalan = _ramal(hashSebelum, id, round, calon);
            (address pemenang, bool cadangan) = _draw(id);
            assertTrue(cadangan, "cara cadangan");
            assertEq(pemenang, ramalan, "pemenang bisa dihitung sebelum mengirim draw");
            pernahMenang[pemenang == calon[0] ? 0 : 1] = true;
            vm.revertToState(snap);
        }
        assertTrue(pernahMenang[0] && pernahMenang[1], "dalam 5 blok, kedua calon bisa dijadikan pemenang dengan memilih blok");
    }

    /// @notice Di QIE testnet blockhash(block.number - 1) bernilai 0 di transaksi asli (docs/bukti-blockhash.md). Seed
    ///         cadangan lalu hanya bergantung pada groupId dan putaran: pemenangnya sama di blok mana pun dan bisa
    ///         dihitung sejak grup dibuat, sebelum ada yang menyetor.
    function test_fallback_blockhashZero_winnerKnownFromStart() public {
        uint256 id = _createAndFill(0);
        // dihitung sejak awal: semua anggota calon di putaran 1, urut g.members
        address ramalanAwal = _ramal(bytes32(0), id, 1, _calon(id));

        _putaranTanpaBuka(id);
        uint256 dasar = block.number;
        for (uint256 k = 1; k <= 5; ++k) {
            uint256 snap = vm.snapshotState();
            vm.roll(dasar + k * 37);
            vm.setBlockhash(dasar + k * 37 - 1, bytes32(0));
            (address pemenang, bool cadangan) = _draw(id);
            assertTrue(cadangan, "cara cadangan");
            assertEq(pemenang, ramalanAwal, "blockhash 0: pemenang sama di blok mana pun, sesuai hitungan sejak awal");
            vm.revertToState(snap);
        }
    }

    /// @notice Draw yang terlambat jauh lebih dari 256 blok (keeper grup 3 terlambat sekitar 6 jam) tidak revert, dan
    ///         seed tidak menjadi 0 karena blok acuan terlalu tua: acuannya selalu blok tepat sebelum blok draw.
    function test_draw_lateBeyond256Blocks_doesNotRevert() public {
        uint256 id = _createAndFill(0);
        uint64 rdl = _putaranTanpaBuka(id);
        uint256 nanti = block.number + 5_000;
        vm.roll(nanti);
        vm.warp(rdl + 6 hours);
        bytes32 hashSebelum = keccak256("blok sebelum draw yang terlambat");
        vm.setBlockhash(nanti - 1, hashSebelum);
        address ramalan = _ramal(hashSebelum, id, 1, _calon(id));
        (address pemenang, bool cadangan) = _draw(id);
        assertTrue(cadangan, "cara cadangan");
        assertEq(pemenang, ramalan, "acuan = blok tepat sebelum draw, bukan blok di sekitar batas");
        assertEq(_round(id), 2, "grup lanjut ke putaran 2");
    }
}

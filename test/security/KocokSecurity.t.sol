// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";
import {MockQUSDC} from "../mocks/MockQUSDC.sol";

/// @dev Token dengan daftar hitam penerima, meniru token stablecoin yang bisa memblokir alamat.
contract BlacklistQUSDC is MockQUSDC {
    mapping(address => bool) public blocked;

    function setBlocked(address who) external {
        blocked[who] = true;
    }

    function _update(address from, address to, uint256 value) internal override {
        require(!blocked[to], "alamat diblokir");
        super._update(from, to, value);
    }
}

/// @notice Tes ini MENDOKUMENTASIKAN perilaku kontrak saat ini, termasuk yang merugikan.
///         Tes lulus berarti perilakunya memang seperti yang tertulis, bukan berarti perilakunya sudah baik.
contract KocokSecurityTest is KocokBase {
    /// @dev Batas ukuran grup harus tetap bisa dijalankan sampai selesai.
    function test_maxMembers_fullCycleCompletes() public {
        uint8 size = 20;
        vm.prank(people[0]);
        uint256 id = kocok.createGroup(size, C, G, PERIOD, REVEAL, 200, FULL);
        address[] memory all = new address[](size);
        for (uint256 i; i < size; ++i) {
            all[i] = makeAddr(string.concat("besar", vm.toString(i)));
            qusdc.mint(all[i], START_BALANCE);
            vm.startPrank(all[i]);
            qusdc.approve(address(kocok), type(uint256).max);
            kocok.join(id, G);
            vm.stopPrank();
        }

        uint256 maxDrawGas;
        for (uint8 round = 1; round <= size; ++round) {
            for (uint256 i; i < size; ++i) {
                Kocok.Member memory m = kocok.getMember(id, all[i]);
                bytes32 com = m.won ? bytes32(0) : kocok.computeCommitment(_secret(all[i], round), all[i], id, round);
                vm.prank(all[i]);
                kocok.contribute(id, com);
            }
            (uint64 cdl, uint64 rdl) = _deadlines(id);
            vm.warp(cdl + 1);
            for (uint256 i; i < size; ++i) {
                if (kocok.getMember(id, all[i]).won) continue;
                vm.prank(all[i]);
                kocok.reveal(id, _secret(all[i], round));
            }
            vm.warp(rdl + 1);
            uint256 before = gasleft();
            vm.prank(keeper);
            kocok.draw(id);
            uint256 used = before - gasleft();
            if (used > maxDrawGas) maxDrawGas = used;
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        emit log_named_uint("gas draw terbesar, 20 anggota", maxDrawGas);
        assertLt(maxDrawGas, 2_000_000);
    }

    /// @dev Kalau semua berhenti menyetor, grup tetap selesai dan tidak ada uang yang tertinggal di kontrak.
    function test_nobodyPays_groupEndsAndContractEmpties() public {
        uint256 id = _createAndFill(0);
        for (uint256 r; r < SIZE && _status(id) == Kocok.Status.Active; ++r) {
            _playRound(id, 0, 0);
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));

        uint256 total;
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld + m.claimable > 0) {
                vm.prank(people[i]);
                kocok.withdraw(id);
            }
            total += qusdc.balanceOf(people[i]);
        }
        assertEq(qusdc.balanceOf(address(kocok)), 0);
        assertEq(total, START_BALANCE * SIZE, "uang tidak hilang dan tidak bertambah");
    }

    /// @dev Perilaku baru temuan ekonomi: anggota yang rajin menyetor 3 kali lalu macet di 2 putaran terakhir
    ///      masuk antrean terakhir dan hanya rugi sebesar denda. Uang lain kembali kepadanya.
    function test_lateDefaulter_onlyLosesFine() public {
        uint256 id = _createAndFill(0);
        uint256 allButFirst = _allMask() & ~uint256(1);
        for (uint256 r; r < 3; ++r) {
            _playRound(id, _allMask(), allButFirst); // setor, tapi belum beruntung (tidak ikut undian)
        }
        _playRound(id, allButFirst, allButFirst); // putaran 4: macet, ditutup jaminan
        assertEq(_playRound(id, allButFirst, allButFirst), people[0], "putaran 5: macet lagi, menang dari antrean");

        Kocok.Member memory m = kocok.getMember(id, people[0]);
        assertFalse(m.expelled);
        assertEq(m.deferredRound, 5);
        assertEq(m.missCount, 2);
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));

        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.withdraw(id);
        }
        assertEq(qusdc.balanceOf(people[0]), START_BALANCE - 20e6, "rugi 2 x 10% setoran");
        for (uint256 i = 1; i < SIZE; ++i) {
            assertEq(qusdc.balanceOf(people[i]), START_BALANCE + 5e6, "denda dibagi rata karena tidak ada piutang");
        }
        assertEq(qusdc.balanceOf(address(kocok)), 0);
    }

    /// @dev TEMUAN UNDIAN. Satu orang dengan dua alamat bisa mengubah hasil undian ke alamatnya sendiri
    ///      dengan memilih alamat mana yang membuka angka. Kalimat di SPEC "menahan angka tidak pernah bisa
    ///      membuat diri sendiri menang" hanya benar kalau satu orang memegang satu alamat.
    function test_sybilPair_steersWinnerToItselfByWithholding() public {
        uint256 id = _createAndFill(0);
        bytes32 honestSeed;
        for (uint256 i; i < 3; ++i) {
            honestSeed ^= _revealHash(_secret(people[i], 1), people[i]);
        }

        // Cari angka dua alamat penyerang yang menunjukkan pilihannya: buka semua = orang jujur menang,
        // tahan alamat kedua = alamat pertama penyerang menang.
        bytes32 first;
        bytes32 second;
        bool found;
        for (uint256 i; i < 500 && !found; ++i) {
            first = keccak256(abi.encodePacked("alamat pertama", i));
            second = keccak256(abi.encodePacked("alamat kedua", i));
            bytes32 withheld = honestSeed ^ _revealHash(first, people[3]);
            found = _pick(withheld ^ _revealHash(second, people[4])) % 5 < 3 && _pick(withheld) % 4 == 3;
        }
        assertTrue(found, "kombinasi angka tes harus menyediakan pilihan");

        for (uint256 i; i < SIZE; ++i) {
            bytes32 s = i == 4 ? second : i == 3 ? first : _secret(people[i], 1);
            bytes32 com = kocok.computeCommitment(s, people[i], id, 1);
            vm.prank(people[i]);
            kocok.contribute(id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        vm.warp(cdl + 1);
        for (uint256 i; i < 4; ++i) {
            vm.prank(people[i]);
            kocok.reveal(id, i == 3 ? first : _secret(people[i], 1));
        }
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        assertEq(_lastWinner(), people[3], "penyerang menang setelah menahan alamat keduanya");
    }

    function _revealHash(bytes32 secret, address who) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(secret, who));
    }

    /// @dev Sama dengan _pickWinner: seed hasil XOR di-hash sekali lagi sebelum modulo.
    function _pick(bytes32 seed) internal pure returns (uint256) {
        return uint256(keccak256(abi.encode(seed)));
    }

    /// @dev Pemenang yang diblokir token tidak boleh menghentikan grup. Hanya penarikannya sendiri yang gagal.
    function test_blockedWinner_groupKeepsRunning() public {
        BlacklistQUSDC token = new BlacklistQUSDC();
        qusdc = token;
        kocok = new Kocok(token, 1 hours, 30 minutes);
        for (uint256 i; i < SIZE; ++i) {
            token.mint(people[i], START_BALANCE);
            vm.prank(people[i]);
            token.approve(address(kocok), type(uint256).max);
        }
        uint256 id = _createAndFill(0);
        token.setBlocked(people[2]);

        assertEq(_playRound(id, _allMask(), 1 << 2), people[2], "yang diblokir menang putaran 1");
        assertEq(_round(id), 2, "grup lanjut ke putaran 2");
        for (uint256 r = 1; r < SIZE; ++r) {
            _playRound(id, _allMask(), _allMask());
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));

        for (uint256 i; i < SIZE; ++i) {
            if (i == 2) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
            assertEq(token.balanceOf(people[i]), START_BALANCE, "anggota lain tetap impas");
        }

        vm.startPrank(people[2]);
        vm.expectRevert("alamat diblokir");
        kocok.claim(id);
        vm.expectRevert("alamat diblokir");
        kocok.withdraw(id);
        vm.stopPrank();
        assertEq(token.balanceOf(address(kocok)), 600e6, "uang yang diblokir tersimpan: hadiah 200, tahanan 300, jaminan 100");
        assertEq(token.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }
}

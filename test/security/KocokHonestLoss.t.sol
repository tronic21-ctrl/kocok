// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Vm} from "forge-std/Vm.sol";
import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";
import {KocokQueueHandler} from "../KocokQueueInvariant.t.sol";

/// @notice Coverage 100%: anggota yang selalu menyetor dan selalu membuka amplop tidak pernah rugi lebih dari fee
///         saat ia menang. Pemain lain: kabur setelah menang, berhenti di putaran tertentu, atau lupa membuka amplop.
contract KocokHonestLossTest is KocokBase {
    struct Game {
        uint256 id;
        address[] all;
        uint256 runners;
        uint256 stoppers;
        bytes32 entropy;
        uint256[] feeBorne;
        bool earlyStop; // yang berhenti selalu berhenti setelah putaran 1, dan pemain lain selalu membuka amplop
    }

    bool internal earlyStopMode;
    bool internal randomCollateralMode;

    function testFuzz_honestLosesAtMostFee(uint8 sizeRaw, uint16 feeRaw, uint256 runners, uint256 stoppers, bytes32 entropy)
        public
    {
        _play(uint8(bound(sizeRaw, 3, 20)), uint16(bound(feeRaw, 0, 200)), runners, stoppers, entropy);
    }

    /// @dev Banyak yang berhenti, supaya antrean sering penuh dan ada yang dikeluarkan.
    function testFuzz_honestLosesAtMostFee_crowdedQueue(uint8 sizeRaw, uint16 feeRaw, uint256 runners, bytes32 entropy) public {
        uint8 size = uint8(bound(sizeRaw, 3, 20));
        // 3 dari 4 anggota berhenti, sisanya jujur atau kabur setelah menang
        uint256 stoppers = uint256(keccak256(abi.encode(entropy, "a"))) | uint256(keccak256(abi.encode(entropy, "b")));
        _play(size, uint16(bound(feeRaw, 0, 200)), runners, stoppers, entropy);
    }

    /// @dev Menyasar tahanan yang terpotong: antrean penuh sejak awal, lalu pemenang berikutnya kabur saat pot kecil.
    function testFuzz_honestLosesAtMostFee_lateRunners(uint8 sizeRaw, uint16 feeRaw, uint256 picks, bytes32 entropy) public {
        uint8 size = uint8(bound(sizeRaw, 6, 20));
        uint256 stopping = uint256(size) * 2 / 3;
        uint256 stoppers = (uint256(1) << stopping) - 1;
        // yang tidak berhenti: sebagian kabur setelah menang, minimal satu tetap jujur
        uint256 runners = (picks << stopping) & (((uint256(1) << size) - 1) >> 1);
        earlyStopMode = true;
        _play(size, uint16(bound(feeRaw, 0, 200)), runners, stoppers, entropy);
    }

    /// @dev Setiap anggota mengunci jaminan acak, dari minimal sampai 5 kali setoran.
    function testFuzz_honestLosesAtMostFee_randomCollateral(
        uint8 sizeRaw,
        uint16 feeRaw,
        uint256 runners,
        uint256 stoppers,
        bytes32 entropy
    ) public {
        randomCollateralMode = true;
        _play(uint8(bound(sizeRaw, 3, 20)), uint16(bound(feeRaw, 0, 200)), runners, stoppers, entropy);
    }

    /// @dev Jaminan acak pada jalur tahanan terpotong: banyak yang berhenti, lalu pemenang berikutnya kabur.
    function testFuzz_honestLosesAtMostFee_randomCollateral_lateRunners(
        uint8 sizeRaw,
        uint16 feeRaw,
        uint256 picks,
        bytes32 entropy
    ) public {
        uint8 size = uint8(bound(sizeRaw, 6, 20));
        uint256 stopping = uint256(size) * 2 / 3;
        uint256 stoppers = (uint256(1) << stopping) - 1;
        uint256 runners = (picks << stopping) & (((uint256(1) << size) - 1) >> 1);
        earlyStopMode = true;
        randomCollateralMode = true;
        _play(size, uint16(bound(feeRaw, 0, 200)), runners, stoppers, entropy);
    }

    /// @dev Contoh terkecil yang ditemukan: 12 orang berhenti setelah putaran 1, 5 kabur setelah menang, 1 jujur.
    ///      Sebelum perbaikan: anggota jujur rugi 9,73 QUSDC walaupun fee 0.
    function test_repro_honestLosesMoreThanFee_18members() public {
        earlyStopMode = true;
        _play(18, 0, 253_952, 4_095, bytes32(uint256(1)));
    }

    /// @dev Contoh piutang tidak tertutup. Sebelum perbaikan: 100 QUSDC tidak tertagih.
    function test_repro_uncoveredDebt_14members() public {
        earlyStopMode = true;
        _play(14, 0, 13_824, 511, bytes32(uint256(1)));
    }

    /// @dev Urutan yang ditemukan invariant: 6 anggota, fee 1%, jaminan minimal, coverage 100%.
    ///      Pemenang putaran 2 seharusnya ditahan 300, tapi pot hanya cukup untuk 198.
    ///      Sebelum perbaikan: 3 QUSDC tidak tertagih. Tidak ada anggota yang selalu tertib di urutan ini.
    function test_repro_uncoveredDebt_6members() public {
        vm.prank(people[0]);
        uint256 id = kocok.createGroup(6, C, C, 1 hours, 30 minutes, 100, FULL);
        address[] memory all = new address[](6);
        for (uint256 i; i < 6; ++i) {
            all[i] = makeAddr(string.concat("anggota", vm.toString(i + 1)));
            qusdc.mint(all[i], START_BALANCE);
            vm.startPrank(all[i]);
            qusdc.approve(address(kocok), type(uint256).max);
            kocok.join(id, C);
            vm.stopPrank();
        }
        KocokQueueHandler handler = new KocokQueueHandler(kocok, id, all);
        handler.playRound(1, 13048, 1800);
        handler.playRound(0, 429559944667932325467653928311241482385083088986228468700473208900388763556, 6262268782663389563522861726889878178777218055061535559135215);
        handler.playRound(2334242702416470903224746419719365011494, 420690734069845988103446070565494381463565672729726646499, 343204801427079516944710339742259194632070446582049021139563584);
        handler.playRound(0, 9835, 100000000);
        handler.playRound(14025443404274493902, 1061259669120908311035678137244402741760740829230262, 462714686392607026294812043);
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        assertEq(kocok.getUncoveredDebt(id), 0, "piutang tidak tertutup");
    }

    /// @dev Kasus pasti untuk semua ukuran grup: lebih dari separuh grup berhenti sejak putaran 2, sebagian dikeluarkan.
    function test_honestLosesAtMostFee_overQueueLimit_everySize() public {
        for (uint8 size = 3; size <= 20; ++size) {
            uint256 snap = vm.snapshotState();
            uint256 stopping = uint256(size) / 2 + 1;
            uint256 stoppers = (uint256(1) << stopping) - 1;
            (uint256 queued, uint256 expelled) = _play(size, 200, 0, stoppers, bytes32(0));
            assertLe(queued, uint256(size) / 2);
            // pemenang putaran 1 bisa salah satu yang berhenti, jadi yang dikeluarkan minimal stopping - 1 - batas
            if (size >= 6) assertGt(expelled + queued, 0);
            vm.revertToState(snap);
        }
    }

    function _play(uint8 size, uint16 fee, uint256 runners, uint256 stoppers, bytes32 entropy)
        internal
        returns (uint256 queued, uint256 expelled)
    {
        Game memory game;
        vm.prank(people[0]);
        game.id = kocok.createGroup(size, C, G, PERIOD, REVEAL, fee, FULL);
        game.all = new address[](size);
        game.runners = runners;
        game.stoppers = stoppers;
        game.entropy = entropy;
        game.feeBorne = new uint256[](size);
        game.earlyStop = earlyStopMode;
        for (uint256 i; i < size; ++i) {
            game.all[i] = makeAddr(string.concat("jujur", vm.toString(i)));
            qusdc.mint(game.all[i], START_BALANCE);
            vm.startPrank(game.all[i]);
            qusdc.approve(address(kocok), type(uint256).max);
            kocok.join(game.id, randomCollateralMode ? _randomCollateral(entropy, i) : G);
            vm.stopPrank();
        }

        for (uint256 r; r < size && _status(game.id) == Kocok.Status.Active; ++r) {
            _round(game);
        }
        assertEq(uint8(_status(game.id)), uint8(Kocok.Status.Completed));

        for (uint256 i; i < size; ++i) {
            Kocok.Member memory m = kocok.getMember(game.id, game.all[i]);
            if (m.deferredRound != 0) queued++;
            if (m.expelled) expelled++;
            if (m.collateral + m.withheld + m.claimable > 0) {
                vm.prank(game.all[i]);
                kocok.withdraw(game.id);
            }
            if (!_isHonest(game, i)) continue;
            int256 net = int256(qusdc.balanceOf(game.all[i])) - int256(START_BALANCE);
            assertGe(net, -int256(game.feeBorne[i]), "anggota jujur rugi lebih dari fee");
        }
        assertEq(kocok.getUncoveredDebt(game.id), 0, "piutang tidak tertutup");
    }

    function _randomCollateral(bytes32 entropy, uint256 i) internal pure returns (uint256) {
        return G + uint256(keccak256(abi.encode(entropy, "jaminan", i))) % (4 * C + 1);
    }

    function _isHonest(Game memory game, uint256 i) internal pure returns (bool) {
        return (game.runners >> i) & 1 == 0 && (game.stoppers >> i) & 1 == 0;
    }

    function _pays(Game memory game, uint256 i, uint8 round, Kocok.Member memory m) internal pure returns (bool) {
        if (m.expelled) return false;
        if ((game.runners >> i) & 1 == 1 && m.won) return false;
        if ((game.stoppers >> i) & 1 == 0) return true;
        // putaran 1 selalu setor, lalu berhenti di putaran yang ditentukan entropy (entropy 0: mulai putaran 2)
        if (game.earlyStop) return round <= 1;
        uint256 stopAfter = game.entropy == bytes32(0) ? 1 : 1 + uint256(keccak256(abi.encode(game.entropy, i))) % game.all.length;
        return round <= stopAfter;
    }

    function _round(Game memory game) internal {
        uint8 round = _roundOf(game.id);
        for (uint256 i; i < game.all.length; ++i) {
            Kocok.Member memory m = kocok.getMember(game.id, game.all[i]);
            if (!_pays(game, i, round, m)) continue;
            bytes32 com;
            if (!m.won && m.deferredRound == 0) {
                com = kocok.computeCommitment(_secret(game.all[i], round), game.all[i], game.id, round);
            }
            vm.prank(game.all[i]);
            kocok.contribute(game.id, com);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(game.id);
        vm.warp(cdl + 1);
        for (uint256 i; i < game.all.length; ++i) {
            Kocok.Member memory m = kocok.getMember(game.id, game.all[i]);
            if (m.won || m.expelled || m.deferredRound != 0 || m.commitRound != round) continue;
            // yang tidak jujur kadang menahan amplopnya
            bool holds = !game.earlyStop && !_isHonest(game, i);
            if (holds && uint256(keccak256(abi.encode(game.entropy, round, i))) % 3 == 0) continue;
            vm.prank(game.all[i]);
            kocok.reveal(game.id, _secret(game.all[i], round));
        }
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(game.id);
        _recordFee(game);
        _claimIfDishonest(game);
    }

    /// @dev Yang tidak tertib menarik hadiahnya secepat mungkin, supaya uang itu tidak bisa menutup utangnya nanti.
    function _claimIfDishonest(Game memory game) internal {
        for (uint256 i; i < game.all.length; ++i) {
            if (_isHonest(game, i)) continue;
            Kocok.Member memory m = kocok.getMember(game.id, game.all[i]);
            if (m.claimable == 0) continue;
            if ((m.deferredRound != 0 || m.debt > 0) && _status(game.id) != Kocok.Status.Completed) continue;
            vm.prank(game.all[i]);
            kocok.claim(game.id);
        }
    }

    function _roundOf(uint256 id) internal view returns (uint8) {
        return _round(id);
    }

    function _recordFee(Game memory game) internal {
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 sig = keccak256("Drawn(uint256,uint8,address,uint256,uint256,uint256,address,bool)");
        for (uint256 l; l < logs.length; ++l) {
            if (logs[l].topics[0] != sig) continue;
            address winner = address(uint160(uint256(logs[l].topics[3])));
            (,, uint256 fee,,) = abi.decode(logs[l].data, (uint256, uint256, uint256, address, bool));
            for (uint256 i; i < game.all.length; ++i) {
                if (game.all[i] == winner) game.feeBorne[i] += fee;
            }
        }
    }
}

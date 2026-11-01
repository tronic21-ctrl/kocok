// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";

/// @notice Menguji batas kerugian di SPEC, fee 0. Kredit = R x c - H - g saat menang, milik yang berhenti menyetor.
///         Pemain: jujur (selalu menyetor), kabur (berhenti setelah menang), dan macet (berhenti di putaran tertentu).
///         Anggota jujur yang lupa membuka amplop boleh rugi lebih dari kredit, tapi tidak lebih dari kredit + dendanya.
contract KocokCreditLossTest is KocokBase {
    bool internal randomCollateralMode;

    struct Game {
        uint256 id;
        address[] all;
        uint256 runners;
        uint256 stoppers;
        uint256 forgetful;
        bytes32 entropy;
        uint256[] fines; // batas atas denda amplop per anggota
    }

    /// @dev Semua anggota jujur selalu membuka amplop, coverage di batas tabel, ada kabur dan antrean.
    function testFuzz_honestLossWithinCredit(uint8 sizeRaw, uint256 runners, uint256 stoppers, bytes32 entropy) public {
        _check(uint8(bound(sizeRaw, 3, 20)), runners, stoppers, 0, entropy);
    }

    /// @dev Sama, tapi anggota jujur kadang lupa membuka amplop. Yang tidak pernah lupa tetap terlindungi.
    function testFuzz_honestLossWithForgetting(
        uint8 sizeRaw,
        uint256 runners,
        uint256 stoppers,
        uint256 forgetful,
        bytes32 entropy
    ) public {
        _check(uint8(bound(sizeRaw, 3, 20)), runners, stoppers, forgetful, entropy);
    }

    /// @dev Setiap anggota mengunci jaminan acak, dari minimal sampai 5 kali setoran.
    function testFuzz_honestLossWithinCredit_randomCollateral(uint8 sizeRaw, uint256 runners, uint256 stoppers, bytes32 entropy)
        public
    {
        randomCollateralMode = true;
        _check(uint8(bound(sizeRaw, 3, 20)), runners, stoppers, 0, entropy);
    }

    function _check(uint8 size, uint256 runners, uint256 stoppers, uint256 forgetful, bytes32 entropy) internal {
        Game memory game;
        vm.prank(people[0]);
        game.id = kocok.createGroup(size, C, G, PERIOD, REVEAL, 0, uint16(kocok.minCoverageBps(size)));
        game.all = new address[](size);
        game.runners = runners;
        game.stoppers = stoppers;
        game.forgetful = forgetful;
        game.entropy = entropy;
        game.fines = new uint256[](size);
        for (uint256 i; i < size; ++i) {
            game.all[i] = makeAddr(string.concat("kredit", vm.toString(i)));
            qusdc.mint(game.all[i], START_BALANCE);
            vm.startPrank(game.all[i]);
            qusdc.approve(address(kocok), type(uint256).max);
            uint256 collateral = G;
            if (randomCollateralMode) collateral += uint256(keccak256(abi.encode(entropy, "jaminan", i))) % (4 * C + 1);
            kocok.join(game.id, collateral);
            vm.stopPrank();
        }

        uint256 creditGiven;
        for (uint256 r; r < size && _status(game.id) == Kocok.Status.Active; ++r) {
            creditGiven += _playAndMeasureCredit(game);
        }
        assertEq(uint8(_status(game.id)), uint8(Kocok.Status.Completed));

        int256 honestNet;
        int256 worstCareful;
        uint256 totalFines;
        for (uint256 i; i < size; ++i) {
            Kocok.Member memory m = kocok.getMember(game.id, game.all[i]);
            if (m.collateral + m.withheld + m.claimable > 0) {
                vm.prank(game.all[i]);
                kocok.withdraw(game.id);
            }
            if (!_isHonest(game, i)) continue;
            int256 net = int256(qusdc.balanceOf(game.all[i])) - int256(START_BALANCE);
            honestNet += net;
            totalFines += game.fines[i];
            assertGe(net + int256(uint256(size)), -int256(creditGiven + game.fines[i]), "rugi melebihi kredit + denda sendiri");
            if (game.fines[i] == 0 && net < worstCareful) worstCareful = net;
        }
        // sisa pembulatan bisa membuat selisih beberapa satuan terkecil
        assertGe(honestNet + int256(uint256(size)), -int256(creditGiven + totalFines), "rugi bersama melebihi kredit + denda");
        assertGe(worstCareful + int256(uint256(size)), -int256(creditGiven), "yang tidak pernah lupa rugi melebihi kredit");
    }

    function _isHonest(Game memory game, uint256 i) internal pure returns (bool) {
        return (game.runners >> i) & 1 == 0 && (game.stoppers >> i) & 1 == 0;
    }

    /// @return credit kredit yang diterima pemenang putaran ini, kalau ia bukan anggota jujur
    function _playAndMeasureCredit(Game memory game) internal returns (uint256 credit) {
        uint8 round = _round(game.id);
        for (uint256 i; i < game.all.length; ++i) {
            Kocok.Member memory m = kocok.getMember(game.id, game.all[i]);
            if (m.expelled) continue;
            if ((game.stoppers >> i) & 1 == 1 && round > (uint256(keccak256(abi.encode(game.entropy, i))) % game.all.length)) continue;
            if ((game.runners >> i) & 1 == 1 && m.won) continue;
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
            bool forgets = (game.forgetful >> i) & 1 == 1 && uint256(keccak256(abi.encode(game.entropy, round, i))) % 3 == 0;
            if (forgets) {
                game.fines[i] += C;
                continue;
            }
            vm.prank(game.all[i]);
            kocok.reveal(game.id, _secret(game.all[i], round));
        }
        vm.warp(rdl + 1);
        vm.prank(keeper);
        kocok.draw(game.id);

        (,,, uint8 unwon,,,,,,,) = kocok.getGroup(game.id);
        for (uint256 i; i < game.all.length; ++i) {
            Kocok.Member memory m = kocok.getMember(game.id, game.all[i]);
            if (!m.won || m.wonRound != round || m.deferredRound != 0) continue;
            uint256 owed = uint256(unwon) * C;
            uint256 secured = m.withheld + m.collateral;
            if (!_isHonest(game, i) && owed > secured) credit = owed - secured;
        }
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
}

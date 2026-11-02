// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Vm} from "forge-std/Vm.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Kocok} from "../../src/Kocok.sol";
import {KocokBase} from "../KocokBase.t.sol";
import {MockQUSDC} from "../mocks/MockQUSDC.sol";

/// @notice Pembantu bersama untuk review commit 82fbbee.
abstract contract ReviewHelpers is KocokBase {
    function _sec(address who, uint8 round, uint256 salt) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("review", who, round, salt));
    }

    function _h(bytes32 secret, address who) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(secret, who));
    }

    function _commit(uint256 id, address who, bytes32 secret) internal {
        bytes32 com = kocok.computeCommitment(secret, who, id, _round(id));
        vm.prank(who);
        kocok.contribute(id, com);
    }

    function _open(uint256 id, address who, bytes32 secret) internal {
        vm.prank(who);
        kocok.reveal(id, secret);
    }

    function _toRevealPhase(uint256 id) internal {
        (uint64 cdl,) = _deadlines(id);
        vm.warp(cdl + 1);
    }

    function _drawNow(uint256 id) internal returns (address winner, bool fallbackSeed) {
        (, uint64 rdl) = _deadlines(id);
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 sig = keccak256("Drawn(uint256,uint8,address,uint256,uint256,uint256,address,bool)");
        for (uint256 i = logs.length; i > 0; --i) {
            if (logs[i - 1].topics[0] != sig) continue;
            winner = address(uint160(uint256(logs[i - 1].topics[3])));
            (,,,, fallbackSeed) = abi.decode(logs[i - 1].data, (uint256, uint256, uint256, address, bool));
            break;
        }
    }

    /// @dev Sama dengan _pickWinner: seed hasil XOR di-hash sekali lagi sebelum modulo.
    function _pick(bytes32 seed, uint256 count) internal pure returns (uint256) {
        return uint256(keccak256(abi.encode(seed))) % count;
    }

    /// @dev Salt supaya seed dari `openers` memilih indeks `target` di antara mereka.
    function _saltFor(address[] memory openers, uint8 round, uint256 target) internal pure returns (uint256 salt) {
        for (salt = 1;; ++salt) {
            bytes32 seed;
            for (uint256 i; i < openers.length; ++i) {
                seed ^= _h(_sec(openers[i], round, salt), openers[i]);
            }
            if (_pick(seed, openers.length) == target) return salt;
        }
    }

    /// @dev Putaran pertama: semua membuka amplop, dan people[0] menang.
    function _people0WinsRoundOne(uint256 id) internal {
        address[] memory all = new address[](SIZE);
        for (uint256 i; i < SIZE; ++i) {
            all[i] = people[i];
        }
        uint256 salt = _saltFor(all, 1, 0);
        for (uint256 i; i < SIZE; ++i) {
            _commit(id, people[i], _sec(people[i], 1, salt));
        }
        _toRevealPhase(id);
        for (uint256 i; i < SIZE; ++i) {
            _open(id, people[i], _sec(people[i], 1, salt));
        }
        (address winner,) = _drawNow(id);
        assertEq(winner, people[0], "persiapan: people[0] harus menang");
    }

    /// @dev Anggota di luar `attackerMask` tertib menyetor dan membuka. Penyerang berhenti dan menarik hadiah secepatnya.
    function _playOut(uint256 id, uint256 attackerMask) internal {
        while (_status(id) == Kocok.Status.Active) {
            uint8 round = _round(id);
            for (uint256 i; i < SIZE; ++i) {
                if ((attackerMask >> i) & 1 == 1) continue;
                Kocok.Member memory m = kocok.getMember(id, people[i]);
                if (m.expelled) continue;
                bytes32 com;
                if (!m.won && m.deferredRound == 0) {
                    com = kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
                }
                vm.prank(people[i]);
                kocok.contribute(id, com);
            }
            _toRevealPhase(id);
            for (uint256 i; i < SIZE; ++i) {
                Kocok.Member memory m = kocok.getMember(id, people[i]);
                if ((attackerMask >> i) & 1 == 1 || m.won || m.expelled || m.deferredRound != 0) continue;
                _open(id, people[i], _secret(people[i], round));
            }
            _drawNow(id);
            _attackerClaims(id, attackerMask);
        }
        _withdrawAll(id);
    }

    function _attackerClaims(uint256 id, uint256 attackerMask) internal {
        for (uint256 i; i < SIZE; ++i) {
            if ((attackerMask >> i) & 1 == 0) continue;
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            bool locked = (m.deferredRound != 0 || m.debt > 0) && _status(id) != Kocok.Status.Completed;
            if (m.claimable == 0 || locked) continue;
            vm.prank(people[i]);
            kocok.claim(id);
        }
    }

    function _withdrawAll(uint256 id) internal {
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.collateral + m.withheld + m.claimable == 0) continue;
            vm.prank(people[i]);
            kocok.withdraw(id);
        }
    }

    function _net(address who) internal view returns (int256) {
        return int256(qusdc.balanceOf(who)) - int256(START_BALANCE);
    }
}

/// @dev Token yang memotong biaya tambahan dari saldo pengirim, hanya kalau pengirimnya kontrak Kocok.
contract OutboundDebitToken is MockQUSDC {
    address public target;

    function setTarget(address t) external {
        target = t;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from == target && target != address(0)) super._update(from, address(0xFEE), value / 100);
        super._update(from, to, value);
    }
}

/// @notice Tes pembuktian. Setiap tes menegaskan perilaku yang AMAN, jadi tes yang GAGAL berarti celahnya ada.
contract KocokAuditReviewFindingsTest is ReviewHelpers {
    // ---------------------------------------------------------------- pembuka tunggal

    /// @dev Dua alamat, keduanya membuka. Tiga korban lupa. Tidak ada pembatalan, dan alamat yang kalah undian mengambil
    ///      semua denda. Aturan baru hanya menutup pembuka yang persis tunggal.
    function test_review_twoOpeners_collectAllFinesInRoundOne() public {
        uint256 id = _createAndFillWith(0, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 1));
        }
        _toRevealPhase(id);
        _open(id, people[0], _secret(people[0], 1));
        _open(id, people[1], _secret(people[1], 1));
        (address winner,) = _drawNow(id);
        address other = winner == people[0] ? people[1] : people[0];

        uint256 received = kocok.getMember(id, other).collateral - G;
        emit log_named_uint("denda diterima alamat kedua penyerang", received);

        _attackerClaims(id, 3);
        _playOut(id, 3);
        emit log_named_int("hasil bersih dua alamat penyerang", _net(people[0]) + _net(people[1]));
        for (uint256 i = 2; i < SIZE; ++i) {
            emit log_named_int("hasil bersih korban", _net(people[i]));
        }
        assertEq(received, 0, "alamat kedua penyerang mengambil denda semua korban");
    }

    /// @dev Alamat kedua bahkan tidak perlu menyetor atau membuka: setorannya ditutup jaminan, ia tidak didenda, dan
    ///      karena itu menjadi penerima tunggal.
    function test_review_nonCommitterAddress_collectsAllFines() public {
        uint256 id = _createAndFillWith(0, 6_400);
        _commit(id, people[0], _secret(people[0], 1));
        for (uint256 i = 2; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 1));
        }
        _toRevealPhase(id);
        _open(id, people[0], _secret(people[0], 1));
        (address winner,) = _drawNow(id);
        assertEq(winner, people[0]);

        Kocok.Member memory second = kocok.getMember(id, people[1]);
        emit log_named_uint("jaminan alamat kedua sesudah bayar setoran dan terima denda", second.collateral);
        assertEq(second.collateral, 0, "alamat tanpa amplop mengambil denda semua korban");
    }

    /// @dev Putaran 2 dan seterusnya selalu punya pemenang lama sebagai penerima, jadi pembuka tunggal tidak pernah
    ///      membatalkan denda. Kalau pemenang lama itu alamat penyerang, semua denda jatuh kepadanya.
    function test_review_soleOpener_afterRoundOne_priorWinnerTakesAllFines() public {
        uint256 id = _createAndFillWith(0, 6_400);
        _people0WinsRoundOne(id);
        uint256 before = kocok.getMember(id, people[0]).collateral;

        for (uint256 i = 1; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 2));
        }
        _toRevealPhase(id);
        _open(id, people[1], _secret(people[1], 2));
        (address winner,) = _drawNow(id);
        assertEq(winner, people[1]);

        uint256 received = kocok.getMember(id, people[0]).collateral - before;
        emit log_named_uint("denda diterima pemenang lama (alamat penyerang)", received);

        _attackerClaims(id, 3);
        _playOut(id, 3);
        emit log_named_int("hasil bersih pemenang lama", _net(people[0]));
        emit log_named_int("hasil bersih dua alamat penyerang", _net(people[0]) + _net(people[1]));
        for (uint256 i = 2; i < SIZE; ++i) {
            emit log_named_int("hasil bersih korban", _net(people[i]));
        }
        assertEq(received, 0, "pembuka tunggal plus pemenang lama mengambil denda semua korban");
    }

    // ---------------------------------------------------------------- tabel minCoverageBps

    /// @dev Tiga alamat, dua membuka dan satu menahan. Sepertiga denda masuk ke alamat kedua yang belum menang, dan saat
    ///      alamat itu menang, tahanannya turun sebesar itu, jadi hadiah yang bisa ditariknya naik. Model tabel menghitung denda penuh.
    /// @dev RISIKO TERBUKA (tiga alamat atau lebih, roadmap QIE ID). Mengunci perilaku yang diterima.
    function test_openRisk_threeAddresses_fineReturnsAsRealCash() public {
        uint16 cov = 6_400;
        uint256 id = _createAndFillWith(0, cov);

        // people[0], [1], [2] penyerang. people[2] menahan, supaya people[0] menang.
        address[] memory openers = new address[](4);
        openers[0] = people[0];
        openers[1] = people[1];
        openers[2] = people[3];
        openers[3] = people[4];
        uint256 salt = _saltFor(openers, 1, 0);
        for (uint256 i; i < SIZE; ++i) {
            _commit(id, people[i], _sec(people[i], 1, salt));
        }
        _toRevealPhase(id);
        for (uint256 i; i < 4; ++i) {
            _open(id, openers[i], _sec(openers[i], 1, salt));
        }
        (address first,) = _drawNow(id);
        assertEq(first, people[0]);

        uint256 share = kocok.getMember(id, people[1]).collateral - G;

        // putaran 2: people[1] menang sendirian di antara yang membuka
        _commit(id, people[1], _sec(people[1], 2, 1));
        for (uint256 i = 2; i < SIZE; ++i) {
            _commit(id, people[i], _sec(people[i], 2, 1));
        }
        _toRevealPhase(id);
        address[] memory second = new address[](4);
        second[0] = people[1];
        second[1] = people[2];
        second[2] = people[3];
        second[3] = people[4];
        for (uint256 i; i < 4; ++i) {
            _open(id, second[i], _sec(second[i], 2, 1));
        }
        (address winner,) = _drawNow(id);
        emit log_named_uint("denda dibayar alamat ketiga", C);
        emit log_named_uint("kembali ke alamat kedua", share);
        emit log_named_address("pemenang putaran 2", winner);

        if (winner == people[1]) {
            uint256 hWithoutShare = kocok.computeWithholding(3, C, G, cov);
            uint256 hActual = kocok.getMember(id, people[1]).withheld;
            emit log_named_uint("tahanan kalau tanpa bagian denda", hWithoutShare);
            emit log_named_uint("tahanan sebenarnya", hActual);
        }
        assertEq(share, C / 3, "sepertiga denda kembali ke alamat kedua penyerang");
    }

    /// @dev Port model simulasi_denda.py, dengan satu beda: denda yang kembali ke alamat penyerang yang belum menang
    ///      tidak dihitung sebagai biaya. Bagian untuk alamat yang sudah menang sengaja tidak dihitung, jadi ini batas bawah.
    ///      RISIKO TERBUKA (tiga alamat atau lebih). Tabel sengaja tidak diubah, jadi tes ini mengunci bahwa tiga alamat
    ///      masih untung di coverage minimal. Kalau tes ini gagal, perilakunya berubah dan SPEC perlu ditinjau.
    function test_openRisk_table_threeAddresses_5members_profitableAtMinCoverage() public {
        _assertTable(5, 6_400);
    }

    function test_openRisk_table_threeAddresses_4members_profitableAtMinCoverage() public {
        _assertTable(4, 5_800);
    }

    struct Model {
        uint256 n;
        uint256 k;
        uint256 cov;
        uint256 mode; // 0 semua dibuka, 1 denda penuh seperti model tabel, 2 denda bersih menurut kontrak
    }

    function _assertTable(uint256 n, uint256 cov) internal {
        assertEq(kocok.minCoverageBps(n), cov);
        int256 fair = _ev(Model(n, 3, cov, 0), 3, n - 3);
        int256 model = _ev(Model(n, 3, cov, 1), 3, n - 3) - fair;
        int256 real = _ev(Model(n, 3, cov, 2), 3, n - 3) - fair;
        emit log_named_int("nilai adil, 3 alamat", fair);
        emit log_named_int("keuntungan tambahan menurut model tabel", model);
        emit log_named_int("keuntungan tambahan dengan pembagian denda kontrak", real);
        assertApproxEqAbs(model, int256(0), 1e3, "port tidak cocok dengan model tabel");
        assertGt(real, int256(1e6), "tiga alamat masih untung di coverage minimal");
    }

    function _credit(uint256 n, uint256 cov, uint256 round) internal view returns (int256) {
        uint256 r = n - round;
        uint256 h = kocok.computeWithholding(r, C, G, cov);
        return r * C > h + G ? int256(r * C - h - G) : int256(0);
    }

    function _ev(Model memory x, uint256 own, uint256 honest) internal view returns (int256 total) {
        if (own == 0) return 0;
        uint256 round = x.n - own - honest + 1;
        if (honest == 0) return _credit(x.n, x.cov, round) + _ev(x, own - 1, 0);

        int256 win = _credit(x.n, x.cov, round) + _ev(x, own - 1, honest);
        int256 lose = _ev(x, own, honest - 1);
        if (x.mode == 0) {
            return (win * int256(own) + lose * int256(honest)) / int256(own + honest);
        }
        for (uint256 outcome; outcome < (1 << (1 << own)); ++outcome) {
            total += _outcome(x, own, honest, win, lose, outcome);
        }
    }

    /// @dev Nilai harapan satu kombinasi hasil: peluangnya dikali payoff terbaik yang bisa dipilih penyerang.
    function _outcome(Model memory x, uint256 own, uint256 honest, int256 win, int256 lose, uint256 outcome)
        internal
        pure
        returns (int256)
    {
        uint256 prob = 1e18;
        int256 best = type(int256).min;
        for (uint256 j; j < (1 << own) && prob > 0; ++j) {
            uint256 s = _popcount(j);
            bool isOwn = (outcome >> j) & 1 == 1;
            uint256 p = s * 1e18 / (honest + s);
            prob = prob * (isOwn ? p : 1e18 - p) / 1e18;
            if (prob == 0) return 0; // kombinasi mustahil, misalnya menang tanpa alamat yang dibuka
            int256 fine;
            if (honest + s >= own - s) {
                // denda batal kalau yang membuka lebih sedikit dari yang menahan
                fine = x.mode == 1 ? int256((own - s) * C) : _netFine(x.n, x.k, own, honest, s, isOwn);
            }
            int256 payoff = (isOwn ? win : lose) - fine;
            if (payoff > best) best = payoff;
        }
        return int256(prob) * best / 1e18;
    }

    /// @dev Sama dengan _receivesFine: bukan yang didenda, bukan pemenang putaran ini, tidak dikeluarkan.
    function _netFine(uint256 n, uint256 k, uint256 own, uint256 honest, uint256 s, bool ownWon)
        internal
        pure
        returns (int256)
    {
        uint256 fine = (own - s) * C;
        if (fine == 0) return 0;
        k; // bagian untuk alamat yang sudah menang tidak dihitung: kalau ia kabur, bagian itu termakan setorannya sendiri
        uint256 prior = n - own - honest;
        uint256 mine = ownWon ? s - 1 : s;
        uint256 all = ownWon ? prior + honest + s - 1 : prior + honest - 1 + s;
        if (all == 0) return 0; // denda batal
        return int256(fine - fine * mine / all);
    }

    function _popcount(uint256 x) internal pure returns (uint256 c) {
        for (; x > 0; x >>= 1) {
            c += x & 1;
        }
    }

    // ---------------------------------------------------------------- XOR: bit rendah bisa dipilih lebih dulu

    function _hash(bytes32 a, bytes32 b) internal pure returns (bytes32 out) {
        assembly {
            mstore(0x00, a)
            mstore(0x20, b)
            out := keccak256(0x00, 0x40)
        }
    }

    /// @dev Menggiling rahasia sampai bit rendah hash-nya sama dengan `low`. Hanya butuh beberapa percobaan.
    function _grind(bytes32 tag, uint256 mask, uint256 low) internal pure returns (bytes32 h) {
        for (uint256 i;; ++i) {
            h = _hash(tag, bytes32(i));
            if (uint256(h) & mask == low) return h;
        }
    }

    /// @dev SPEC menyebut sekitar 66% dengan model hasil saling lepas. Sebelum perbaikan, rahasia yang digiling sebelum
    ///      setor membuat dua opsi buka satu alamat tidak pernah kalah bersamaan, sehingga peluangnya 70%. Sekarang seed
    ///      di-hash sekali lagi sebelum modulo, jadi penggilingan bit rendah tidak berguna lagi.
    function test_review_xorGrinding_raisesWinRate_5members() public {
        uint256 trials = 10_000;
        uint256 wins;
        for (uint256 t; t < trials; ++t) {
            bytes32 honest;
            for (uint256 i; i < 3; ++i) {
                honest ^= _hash(_hash("jujur", bytes32(t)), bytes32(i));
            }
            bytes32 a1 = _grind(_hash("a1", bytes32(t)), 3, 0);
            bytes32 a2 = _grind(_hash("a2", bytes32(t)), 3, 1);
            // kandidat: tiga anggota jujur dulu, lalu alamat penyerang
            bool both = _pick(honest ^ a1 ^ a2, 5) >= 3;
            bool only1 = _pick(honest ^ a1, 4) >= 3;
            bool only2 = _pick(honest ^ a2, 4) >= 3;
            if (both || only1 || only2) wins++;
        }
        emit log_named_uint("peluang menang dengan penggilingan (bps), SPEC: 6625", wins * 10_000 / trials);
        assertLe(wins * 10_000 / trials, 6_625 + 150, "penggilingan menaikkan peluang di atas angka SPEC");
    }

    /// @dev Kontrak sungguhan, grup 3 orang. Tanpa penggilingan peluangnya 11/12, dengan penggilingan selalu menang.
    function test_review_xorGrinding_threeMembers_alwaysWinsOnchain() public {
        address h = people[0];
        address a1 = people[1];
        address a2 = people[2];
        uint256 trials = 40;
        uint256 wins;
        bytes32 secret1 = _grindSecret(a1, 0);
        bytes32 secret2 = _grindSecret(a2, 1);

        for (uint256 t; t < trials; ++t) {
            uint256 snap = vm.snapshotState();
            vm.prank(h);
            uint256 id = kocok.createGroup(3, C, G, PERIOD, REVEAL, 0, 5_000);
            vm.prank(h);
            kocok.join(id, G);
            vm.prank(a1);
            kocok.join(id, G);
            vm.prank(a2);
            kocok.join(id, G);

            bytes32 hs = keccak256(abi.encode("jujur", t));
            _commit(id, h, hs);
            _commit(id, a1, secret1);
            _commit(id, a2, secret2);
            _toRevealPhase(id);
            _open(id, h, hs);

            bytes32 base = _h(hs, h);
            bytes32 x1 = _h(secret1, a1);
            bytes32 x2 = _h(secret2, a2);
            // penyerang memakai rumus kontrak yang benar dan memilih kombinasi terbaik
            if (_pick(base ^ x1 ^ x2, 3) >= 1) {
                _open(id, a1, secret1);
                _open(id, a2, secret2);
            } else if (_pick(base ^ x1, 2) == 1) {
                _open(id, a1, secret1);
            } else {
                _open(id, a2, secret2);
            }
            (address winner,) = _drawNow(id);
            if (winner != h) wins++;
            vm.revertToState(snap);
        }
        emit log_named_uint("penyerang menang, dari 40", wins);
        assertLt(wins, trials, "penyerang selalu menang di grup 3 orang");
    }

    function _grindSecret(address who, uint256 lowBit) internal pure returns (bytes32 secret) {
        for (uint256 i;; ++i) {
            secret = keccak256(abi.encode("giling", who, i));
            if (uint256(_h(secret, who)) & 1 == lowBit) return secret;
        }
    }

    // ---------------------------------------------------------------- batas fase minimal

    /// @dev Perbaikan temuan A: fase minimal ditetapkan saat deploy, dan mainnet memakai minimal 24 jam dan 12 jam.
    ///      Dengan batas mainnet, tidak ada draw selama korban tidur satu malam, jadi korban masih sempat menyetor
    ///      dan membuka amplop. Di coverage 100% penyerang tidak untung. Di coverage di bawah 100% penyerang hanya bisa
    ///      membawa kreditnya (144), yaitu risiko kredit yang memang diterima grup.
    function test_review_minPhases_wholeCycleDuringSleep_partialCoverage() public {
        _sleepAttack(6_400);
    }

    function test_review_minPhases_wholeCycleDuringSleep_fullCoverage() public {
        _sleepAttack(FULL);
    }

    function _sleepAttack(uint16 coverage) internal {
        kocok = new Kocok(qusdc, 24 hours, 12 hours);
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            qusdc.approve(address(kocok), type(uint256).max);
        }
        address attacker = people[0];
        vm.prank(attacker);
        uint256 id = kocok.createGroup(SIZE, C, G, uint32(kocok.MIN_PERIOD()), uint32(kocok.MIN_REVEAL_WINDOW()), 0, coverage);
        for (uint256 i = 1; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.join(id, G);
        }
        vm.prank(attacker); // mengisi kursi terakhir saat korban tidur
        kocok.join(id, G);
        _commit(id, attacker, _secret(attacker, 1));

        // korban tidur 12 jam: belum ada yang bisa diundi
        vm.warp(block.timestamp + 12 hours);
        vm.expectRevert(Kocok.TooEarly.selector);
        kocok.draw(id);

        // korban bangun, menyetor, dan membuka amplop seperti biasa
        for (uint256 i = 1; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 1));
        }
        _toRevealPhase(id);
        for (uint256 i; i < SIZE; ++i) {
            _open(id, people[i], _secret(people[i], 1));
        }
        _drawNow(id);
        _attackerClaims(id, 1);
        _playOut(id, 1);

        emit log_named_int("hasil bersih penyerang", _net(attacker));
        for (uint256 i = 1; i < SIZE; ++i) {
            assertFalse(kocok.getMember(id, people[i]).expelled, "korban tidak boleh dikeluarkan");
            emit log_named_int("hasil bersih korban", _net(people[i]));
        }
        int256 creditLimit = coverage == FULL ? int256(0) : int256(144e6);
        assertLe(_net(attacker), creditLimit, "penyerang untung dari korban yang tidur satu malam");
    }

    // ---------------------------------------------------------------- jalur keluar token

    /// @dev RISIKO TERBUKA (kontrak hanya untuk token tanpa potongan, yaitu QUSDC). Cek hanya di uang masuk, jadi token
    ///      yang memotong tambahan dari saldo pengirim saat keluar lolos dari _pull. Mengunci perilaku yang diterima.
    function test_openRisk_outboundDebitToken_passesPullThenInsolvent() public {
        OutboundDebitToken token = new OutboundDebitToken();
        Kocok k = new Kocok(token, 1 hours, 30 minutes);
        token.setTarget(address(k));
        for (uint256 i; i < 2; ++i) {
            token.mint(people[i], START_BALANCE);
            vm.prank(people[i]);
            token.approve(address(k), type(uint256).max);
        }
        vm.prank(people[0]);
        uint256 id = k.createGroup(SIZE, C, G, PERIOD, REVEAL, 0, FULL);
        vm.prank(people[0]);
        k.join(id, G);
        vm.prank(people[1]);
        k.join(id, G);
        vm.prank(people[1]);
        k.leave(id);
        emit log_named_uint("saldo kontrak", token.balanceOf(address(k)));
        emit log_named_uint("kewajiban", k.groupLiabilities(id));
        assertLt(token.balanceOf(address(k)), k.groupLiabilities(id), "token aneh tetap bisa membuat saldo kurang");
    }
}

// ================================================================ token uji untuk _pull

/// @dev Token bergaya USDT: transfer dan transferFrom tidak mengembalikan nilai.
contract NoReturnToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external {
        allowance[msg.sender][spender] = amount;
    }

    function transfer(address to, uint256 amount) external {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
    }

    function transferFrom(address from, address to, uint256 amount) external {
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
    }
}

/// @dev Token yang mengembalikan false tanpa memindahkan uang.
contract FalseReturnToken {
    function balanceOf(address) external pure returns (uint256) {
        return 0;
    }

    function transferFrom(address, address, uint256) external pure returns (bool) {
        return false;
    }
}

/// @dev Token dengan kait ke penerima atau pengirim, seperti ERC777, untuk menguji reentrancy.
contract HookToken is MockQUSDC {
    address public hook;

    function setHook(address h) external {
        hook = h;
    }

    function _update(address from, address to, uint256 value) internal override {
        address h = hook;
        if (h != address(0) && from == h) ReentryAttacker(h).onMove();
        super._update(from, to, value);
        if (h != address(0) && to == h) ReentryAttacker(h).onMove();
    }
}

contract ReentryAttacker {
    Kocok internal immutable kocok;
    bool public armed;
    uint256 public targetGroup;
    bytes[] public results;
    uint256 public attempts;

    constructor(Kocok k) {
        kocok = k;
    }

    function arm(uint256 groupId) external {
        armed = true;
        targetGroup = groupId;
    }

    function approve(IERC20 token) external {
        token.approve(address(kocok), type(uint256).max);
    }

    function enter(uint256 groupId, uint256 collateral) external {
        kocok.join(groupId, collateral);
    }

    function pay(uint256 groupId) external {
        kocok.contribute(groupId, keccak256("amplop"));
    }

    function onMove() external {
        if (!armed) return;
        armed = false;
        uint256 id = targetGroup;
        _try(abi.encodeCall(Kocok.join, (id, 100e6)));
        _try(abi.encodeCall(Kocok.contribute, (id, keccak256("x"))));
        _try(abi.encodeCall(Kocok.leave, (id)));
        _try(abi.encodeCall(Kocok.draw, (id)));
        _try(abi.encodeCall(Kocok.claim, (id)));
        _try(abi.encodeCall(Kocok.withdraw, (id)));
    }

    function _try(bytes memory data) internal {
        attempts++;
        (bool ok, bytes memory ret) = address(kocok).call(data);
        results.push(ok ? bytes("") : ret);
        require(!ok, "reentrancy berhasil");
    }

    function resultCount() external view returns (uint256) {
        return results.length;
    }
}

/// @notice Upaya menyerang yang hasilnya NEGATIF. Tes ini diharapkan LULUS.
contract KocokAuditReviewDefensesTest is ReviewHelpers {
    // ---------------------------------------------------------------- pembatalan denda

    /// @dev Grup 3 orang, dua alamat penyerang. Menahan keduanya memang membatalkan denda dan membuat si jujur menang,
    ///      tapi hasilnya sama dengan membuka keduanya saat si jujur memang menang. Tidak ada uang tambahan.
    function test_review_deliberateCancel_noExtraMoney() public {
        address h = people[0];
        address a1 = people[1];
        address a2 = people[2];
        vm.prank(h);
        uint256 id = kocok.createGroup(3, C, G, PERIOD, REVEAL, 0, 5_000);
        vm.prank(h);
        kocok.join(id, G);
        vm.prank(a1);
        kocok.join(id, G);
        vm.prank(a2);
        kocok.join(id, G);

        // cari rahasia supaya si jujur menang juga kalau semua membuka
        bytes32 s1 = _secret(a1, 1);
        bytes32 s2 = _secret(a2, 1);
        bytes32 hs;
        for (uint256 i;; ++i) {
            hs = keccak256(abi.encode("jujur", i));
            if (_pick(_h(hs, h) ^ _h(s1, a1) ^ _h(s2, a2), 3) == 0) break;
        }
        _commit(id, h, hs);
        _commit(id, a1, s1);
        _commit(id, a2, s2);
        _toRevealPhase(id);
        _open(id, h, hs);

        uint256 snap = vm.snapshotState();
        (address winnerWithheld,) = _drawNow(id);
        uint256 withheldA1 = kocok.getMember(id, a1).collateral;
        uint256 withheldA2 = kocok.getMember(id, a2).collateral;
        vm.revertToState(snap);

        _open(id, a1, s1);
        _open(id, a2, s2);
        (address winnerOpened,) = _drawNow(id);

        assertEq(winnerWithheld, h);
        assertEq(winnerOpened, h);
        assertEq(withheldA1, G);
        assertEq(withheldA2, G);
        assertEq(kocok.getMember(id, a1).collateral, G);
        assertEq(kocok.getMember(id, a2).collateral, G);
    }

    /// @dev Aturan sesudah perbaikan temuan B: denda batal kalau yang membuka lebih sedikit dari yang menahan, di
    ///      putaran berapa pun. Sebelumnya tes ini bernama test_review_cancelOnlyPossibleInRoundOne dan memeriksa bahwa
    ///      pembatalan hanya terjadi di putaran 1. Kasus denda tetap ditagih ada di test_review_priorWinnerShare_absorbedWhenRunningAway.
    function test_review_fineCancelledWhenOpenersAreMinority_anyRound() public {
        uint256 id = _createAndFillWith(0, 6_400);

        // putaran 1: tidak ada yang menyetor kecuali pembuka, dan tidak ada yang antre
        _commit(id, people[0], _secret(people[0], 1));
        _toRevealPhase(id);
        _open(id, people[0], _secret(people[0], 1));
        _drawNow(id);
        assertEq(kocok.getDeferredCount(id), 0);
        for (uint256 i; i < SIZE; ++i) {
            assertFalse(kocok.getMember(id, people[i]).expelled);
        }

        // putaran 2 dan 3: satu pembuka, sisanya menahan, jadi denda batal walaupun ada pemenang lama sebagai penerima
        for (uint8 round = 2; round <= 3; ++round) {
            uint256 debtBefore;
            uint256 openerIndex;
            uint256 withholders;
            for (uint256 i = 1; i < SIZE; ++i) {
                Kocok.Member memory m = kocok.getMember(id, people[i]);
                debtBefore += m.debt;
                if (m.won) continue;
                _commit(id, people[i], _secret(people[i], round));
                if (openerIndex == 0) openerIndex = i;
                else withholders++;
            }
            assertGt(withholders, 1, "persiapan: yang menahan harus lebih banyak dari pembuka");
            _toRevealPhase(id);
            _open(id, people[openerIndex], _secret(people[openerIndex], round));
            _drawNow(id);
            uint256 debtAfter;
            for (uint256 i = 1; i < SIZE; ++i) {
                debtAfter += kocok.getMember(id, people[i]).debt;
            }
            assertEq(debtAfter, debtBefore, "denda seharusnya batal");
        }
    }

    /// @dev Pemenang yang kabur tidak mendapat uang dari bagian denda kecil: bagian itu menutup setoran yang ia lewatkan,
    ///      jadi yang diuntungkan adalah pemilik piutang. Hasil bersihnya tetap sebesar kredit, 144.
    function test_review_priorWinnerShare_absorbedWhenRunningAway() public {
        uint256 id = _createAndFillWith(0, 6_400);
        _people0WinsRoundOne(id);
        vm.prank(people[0]);
        kocok.claim(id);
        uint256 before = kocok.getMember(id, people[0]).collateral;

        for (uint256 i = 1; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 2));
        }
        _toRevealPhase(id);
        for (uint256 i = 1; i < SIZE - 1; ++i) {
            _open(id, people[i], _secret(people[i], 2));
        }
        _drawNow(id); // people[4] menahan, dendanya dibagi ke pemenang lama dan pembuka yang kalah
        assertEq(kocok.getMember(id, people[0]).collateral - before, C / 3, "pemenang lama mendapat sepertiga");

        _playOut(id, 1);
        assertEq(_net(people[0]), 144e6, "hasil bersih tetap sebesar kredit");
    }

    /// @dev Dengan dua alamat, tabel masih benar: denda tidak pernah kembali ke penyerang di keputusan yang penting.
    function test_review_table_twoAddresses_stillHolds() public {
        KocokAuditReviewTwoAddressModel model = new KocokAuditReviewTwoAddressModel(kocok);
        for (uint256 n = 3; n <= 20; ++n) {
            assertLe(model.gain(n, kocok.minCoverageBps(n)), 1e3, "dua alamat untung di coverage minimal");
        }
    }

    // ---------------------------------------------------------------- akuntansi denda

    /// forge-config: default.fuzz.runs = 256
    function testFuzz_review_fineAccounting(uint16 covRaw, bytes32 entropy) public {
        uint16 cov = uint16(bound(covRaw, kocok.minCoverageBps(SIZE), FULL - 1));
        uint256 id = _createAndFillWith(0, cov);
        uint256 guard;
        while (_status(id) == Kocok.Status.Active && guard++ < SIZE) {
            uint8 round = _round(id);
            for (uint256 i; i < SIZE; ++i) {
                Kocok.Member memory m = kocok.getMember(id, people[i]);
                if (m.expelled || uint256(keccak256(abi.encode(entropy, "setor", round, i))) % 3 == 0) continue;
                bytes32 com;
                if (!m.won && m.deferredRound == 0) com = kocok.computeCommitment(_secret(people[i], round), people[i], id, round);
                vm.prank(people[i]);
                kocok.contribute(id, com);
            }
            _toRevealPhase(id);
            for (uint256 i; i < SIZE; ++i) {
                Kocok.Member memory m = kocok.getMember(id, people[i]);
                if (m.won || m.expelled || m.deferredRound != 0 || m.commitRound != round) continue;
                if (uint256(keccak256(abi.encode(entropy, "buka", round, i))) % 2 == 0) continue;
                _open(id, people[i], _secret(people[i], round));
            }
            _drawNow(id);

            uint256 debts;
            uint256 credits;
            for (uint256 i; i < SIZE; ++i) {
                Kocok.Member memory m = kocok.getMember(id, people[i]);
                debts += m.debt;
                credits += m.credit;
            }
            assertEq(debts, credits, "utang dan piutang tidak seimbang");
            assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id), "saldo beda dengan kewajiban");
        }
        assertEq(uint8(_status(id)), uint8(Kocok.Status.Completed));
        _withdrawAll(id);
        assertEq(qusdc.balanceOf(address(kocok)), 0, "ada uang tertinggal");
        uint256 total;
        for (uint256 i; i < SIZE; ++i) {
            total += qusdc.balanceOf(people[i]);
        }
        assertEq(total, START_BALANCE * SIZE, "uang hilang atau tercipta");
    }

    /// @dev Pembulatan: denda 1 satuan terkecil ke 3 penerima. Sisa pembagian jatuh ke penerima terakhir, tidak hilang.
    function test_review_fineRoundingKeepsEveryUnit() public {
        vm.prank(people[0]);
        uint256 id = kocok.createGroup(SIZE, 1, 1, PERIOD, REVEAL, 0, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.join(id, 1);
        }
        for (uint256 i; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 1));
        }
        _toRevealPhase(id);
        for (uint256 i; i < SIZE - 1; ++i) {
            _open(id, people[i], _secret(people[i], 1));
        }
        (address winner,) = _drawNow(id);

        uint256 sumCollateral;
        for (uint256 i; i < SIZE; ++i) {
            sumCollateral += kocok.getMember(id, people[i]).collateral;
        }
        assertEq(kocok.getMember(id, people[4]).collateral, 0, "yang lupa didenda");
        assertTrue(winner != people[4]);
        assertEq(sumCollateral, SIZE, "total jaminan tidak berubah oleh denda");
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }

    /// @dev Pembatalan benar-benar tidak mengubah apa pun: saldo, kewajiban, utang, dan piutang.
    function test_review_cancelledFineLeavesNoResidue() public {
        uint256 id = _createAndFillWith(0, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 1));
        }
        _toRevealPhase(id);
        _open(id, people[2], _secret(people[2], 1));

        (, uint64 rdl) = _deadlines(id);
        vm.warp(rdl + 1);
        vm.recordLogs();
        vm.prank(keeper);
        kocok.draw(id);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 fineSig = keccak256("RevealFined(uint256,uint8,address,uint256,uint256)");
        for (uint256 i; i < logs.length; ++i) {
            assertTrue(logs[i].topics[0] != fineSig, "tidak boleh ada event denda");
        }
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            assertEq(m.collateral, G);
            assertEq(m.debt + m.credit, 0);
        }
        assertEq(qusdc.balanceOf(address(kocok)), kocok.groupLiabilities(id));
    }

    // ---------------------------------------------------------------- XOR

    function _seedSlot(uint256 id) internal pure returns (bytes32) {
        return bytes32(uint256(keccak256(abi.encode(id, uint256(2)))) + 5);
    }

    function _seedOf(uint256 id) internal view returns (bytes32) {
        return vm.load(address(kocok), _seedSlot(id));
    }

    /// @dev Rahasia sama di dua alamat tidak saling menghapus. Seed cocok dengan rumus SPEC.
    function test_review_sameSecret_doesNotCancel() public {
        uint256 id = _createAndFillWith(0, 6_400);
        bytes32 same = keccak256("rahasia kembar");
        for (uint256 i; i < 2; ++i) {
            _commit(id, people[i], same);
        }
        _toRevealPhase(id);
        _open(id, people[0], same);
        _open(id, people[1], same);
        bytes32 expected = _h(same, people[0]) ^ _h(same, people[1]);
        assertEq(_seedOf(id), expected);
        assertTrue(expected != bytes32(0));
    }

    /// @dev Membuka dua kali tidak bisa mengembalikan seed.
    function test_review_doubleReveal_cannotUndoXor() public {
        uint256 id = _createAndFillWith(0, 6_400);
        bytes32 s = _secret(people[0], 1);
        _commit(id, people[0], s);
        _toRevealPhase(id);
        _open(id, people[0], s);
        vm.prank(people[0]);
        vm.expectRevert(Kocok.AlreadyRevealed.selector);
        kocok.reveal(id, s);
    }

    /// @dev Seed direset di setiap jalur undian: jalur normal dan cadangan blockhash.
    function test_review_seedResetEveryRound_includingFallback() public {
        uint256 id = _createAndFillWith(0, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 1));
        }
        _toRevealPhase(id);
        for (uint256 i; i < SIZE; ++i) {
            _open(id, people[i], _secret(people[i], 1));
        }
        assertTrue(_seedOf(id) != bytes32(0));
        _drawNow(id);
        assertEq(_seedOf(id), bytes32(0), "seed putaran 1 tertinggal");

        (, bool fallbackSeed) = _drawNow(id); // putaran 2: tidak ada yang membuka
        assertTrue(fallbackSeed);
        assertEq(_seedOf(id), bytes32(0), "seed tertinggal setelah cadangan");
    }

    /// @dev Pendeteksian "ada yang membuka" memakai revealedRound, bukan seed == 0. Seed yang kebetulan nol tidak bisa
    ///      memindahkan undian ke cadangan blockhash yang bisa dipengaruhi pemanggil draw.
    function test_review_zeroSeed_doesNotTriggerFallback() public {
        uint256 id = _createAndFillWith(0, 6_400);
        for (uint256 i; i < SIZE; ++i) {
            _commit(id, people[i], _secret(people[i], 1));
        }
        _toRevealPhase(id);
        _open(id, people[1], _secret(people[1], 1));
        _open(id, people[3], _secret(people[3], 1));
        vm.store(address(kocok), _seedSlot(id), bytes32(0));
        (address winner, bool fallbackSeed) = _drawNow(id);
        assertFalse(fallbackSeed);
        address expected = _pick(bytes32(0), 2) == 0 ? people[1] : people[3];
        assertEq(winner, expected, "seed nol tetap diundi di antara yang membuka");
    }

    /// @dev Yang antre tidak bisa ikut mengubah seed.
    function test_review_deferredCannotTouchSeed() public {
        uint256 id = _createAndFillWith(0, 6_400);
        _people0WinsRoundOne(id);
        _drawNow(id); // putaran 2: tidak ada yang menyetor, setoran diambil dari jaminan sampai habis
        _drawNow(id); // putaran 3: jaminan sudah habis, jadi ada yang masuk antrean
        address deferred;
        for (uint256 i; i < SIZE; ++i) {
            Kocok.Member memory m = kocok.getMember(id, people[i]);
            if (m.deferredRound != 0 && !m.won) deferred = people[i];
        }
        assertTrue(deferred != address(0), "persiapan: harus ada yang antre");
        uint8 round = _round(id);
        bytes32 com = kocok.computeCommitment(bytes32(uint256(1)), deferred, id, round);
        vm.prank(deferred);
        kocok.contribute(id, com);
        _toRevealPhase(id);
        vm.prank(deferred);
        vm.expectRevert(Kocok.NotCandidate.selector);
        kocok.reveal(id, bytes32(uint256(1)));
    }

    // ---------------------------------------------------------------- _pull

    function _joinWith(Kocok k, address who, uint256 id, uint256 amount) internal {
        vm.prank(who);
        k.join(id, amount);
    }

    function test_review_pull_noReturnTokenWorks() public {
        NoReturnToken token = new NoReturnToken();
        Kocok k = new Kocok(IERC20(address(token)), 1 hours, 30 minutes);
        for (uint256 i; i < 3; ++i) {
            token.mint(people[i], START_BALANCE);
            vm.prank(people[i]);
            token.approve(address(k), type(uint256).max);
        }
        vm.prank(people[0]);
        uint256 id = k.createGroup(3, C, G, PERIOD, REVEAL, 0, FULL);
        for (uint256 i; i < 3; ++i) {
            _joinWith(k, people[i], id, G);
        }
        vm.prank(people[0]);
        k.contribute(id, keccak256("amplop"));
        assertEq(token.balanceOf(address(k)), 3 * G + C);
    }

    function test_review_pull_falseReturnRejected() public {
        FalseReturnToken token = new FalseReturnToken();
        Kocok k = new Kocok(IERC20(address(token)), 1 hours, 30 minutes);
        vm.prank(people[0]);
        uint256 id = k.createGroup(3, C, G, PERIOD, REVEAL, 0, FULL);
        vm.prank(people[0]);
        vm.expectRevert(abi.encodeWithSelector(SafeERC20.SafeERC20FailedOperation.selector, address(token)));
        k.join(id, G);
    }

    function _assertAllReentrancyBlocked(ReentryAttacker attacker) internal view {
        assertEq(attacker.resultCount(), 6, "semua jalur dicoba");
        for (uint256 i; i < 6; ++i) {
            assertEq(
                bytes4(attacker.results(i)),
                ReentrancyGuard.ReentrancyGuardReentrantCall.selector,
                "harus ditolak penjaga reentrancy"
            );
        }
    }

    /// @dev Kait token saat _pull di join dan contribute. Enam fungsi uang semuanya ditolak penjaga.
    function test_review_pull_reentrancyBlocked() public {
        HookToken token = new HookToken();
        Kocok k = new Kocok(token, 1 hours, 30 minutes);
        ReentryAttacker attacker = new ReentryAttacker(k);
        token.mint(address(attacker), START_BALANCE);
        attacker.approve(token);
        token.setHook(address(attacker));

        vm.prank(people[0]);
        uint256 id = k.createGroup(3, C, G, PERIOD, REVEAL, 0, FULL);
        attacker.arm(id);
        attacker.enter(id, G);
        _assertAllReentrancyBlocked(attacker);
    }

    function test_review_pull_reentrancyBlocked_contribute() public {
        HookToken token = new HookToken();
        Kocok k = new Kocok(token, 1 hours, 30 minutes);
        ReentryAttacker attacker = new ReentryAttacker(k);
        token.mint(address(attacker), START_BALANCE);
        attacker.approve(token);
        for (uint256 i; i < 2; ++i) {
            token.mint(people[i], START_BALANCE);
            vm.prank(people[i]);
            token.approve(address(k), type(uint256).max);
        }
        token.setHook(address(attacker));

        vm.prank(people[0]);
        uint256 id = k.createGroup(3, C, G, PERIOD, REVEAL, 0, FULL);
        _joinWith(k, people[0], id, G);
        _joinWith(k, people[1], id, G);
        attacker.enter(id, G);
        attacker.arm(id);
        attacker.pay(id);
        _assertAllReentrancyBlocked(attacker);
        assertEq(token.balanceOf(address(k)), k.groupLiabilities(id));
    }

    // ---------------------------------------------------------------- batas fase

    function testFuzz_review_phaseBounds(uint32 period, uint32 window) public {
        bool valid = period >= 1 hours && period <= 90 days && window >= 30 minutes && window <= 90 days;
        vm.prank(people[0]);
        if (!valid) vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, period, window, 0, FULL);
    }

    function test_review_phaseBounds_exactEdges() public {
        vm.startPrank(people[0]);
        kocok.createGroup(SIZE, C, G, 1 hours, 30 minutes, 0, FULL);
        kocok.createGroup(SIZE, C, G, 90 days, 90 days, 0, FULL);
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, 1 hours - 1, 30 minutes, 0, FULL);
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, 1 hours, 30 minutes - 1, 0, FULL);
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, 90 days + 1, 30 minutes, 0, FULL);
        vm.expectRevert(Kocok.InvalidParams.selector);
        kocok.createGroup(SIZE, C, G, 1 hours, 90 days + 1, 0, FULL);
        vm.stopPrank();
    }

    /// @dev Penjumlahan tenggat memakai uint64 dengan pemeriksaan overflow, dan fase maksimal jauh dari batasnya.
    function test_review_deadlineMath_noOverflowAtMaxPhase() public {
        vm.prank(people[0]);
        uint256 id = kocok.createGroup(SIZE, C, G, 90 days, 90 days, 0, FULL);
        vm.warp(type(uint32).max); // tahun 2106
        for (uint256 i; i < SIZE; ++i) {
            vm.prank(people[i]);
            kocok.join(id, G);
        }
        (uint64 cdl, uint64 rdl) = _deadlines(id);
        assertEq(uint256(cdl), uint256(type(uint32).max) + 90 days);
        assertEq(uint256(rdl), uint256(type(uint32).max) + 180 days);
    }
}

/// @dev Model tabel untuk dua alamat dengan pembagian denda menurut kontrak. Terpisah supaya bisa dipanggil tanpa memori bersama.
contract KocokAuditReviewTwoAddressModel {
    uint256 internal constant C = 100e6;
    uint256 internal constant G = 100e6;
    Kocok internal immutable kocok;

    constructor(Kocok k) {
        kocok = k;
    }

    function gain(uint256 n, uint256 cov) external view returns (int256) {
        return _ev(n, cov, 2, n - 2, true) - _ev(n, cov, 2, n - 2, false);
    }

    function _credit(uint256 n, uint256 cov, uint256 round) internal view returns (int256) {
        uint256 r = n - round;
        uint256 h = kocok.computeWithholding(r, C, G, cov);
        return r * C > h + G ? int256(r * C - h - G) : int256(0);
    }

    function _ev(uint256 n, uint256 cov, uint256 own, uint256 honest, bool attack) internal view returns (int256) {
        if (own == 0) return 0;
        uint256 round = n - own - honest + 1;
        if (honest == 0) return _credit(n, cov, round) + _ev(n, cov, own - 1, 0, attack);
        int256 win = _credit(n, cov, round) + _ev(n, cov, own - 1, honest, attack);
        int256 lose = _ev(n, cov, own, honest - 1, attack);
        if (!attack) return (win * int256(own) + lose * int256(honest)) / int256(own + honest);

        int256 total;
        for (uint256 outcome; outcome < (1 << (1 << own)); ++outcome) {
            total += _outcome(n, own, honest, win, lose, outcome);
        }
        return total;
    }

    function _outcome(uint256 n, uint256 own, uint256 honest, int256 win, int256 lose, uint256 outcome)
        internal
        pure
        returns (int256)
    {
        uint256 prob = 1e18;
        int256 best = type(int256).min;
        for (uint256 j; j < (1 << own) && prob > 0; ++j) {
            uint256 s = (j & 1) + (j >> 1);
            bool isOwn = (outcome >> j) & 1 == 1;
            uint256 p = s * 1e18 / (honest + s);
            prob = prob * (isOwn ? p : 1e18 - p) / 1e18;
            if (prob == 0) return 0;
            int256 payoff = (isOwn ? win : lose) - _netFine(n, own, honest, s, isOwn);
            if (payoff > best) best = payoff;
        }
        return int256(prob) * best / 1e18;
    }

    function _netFine(uint256 n, uint256 own, uint256 honest, uint256 s, bool ownWon) internal pure returns (int256) {
        uint256 fine = (own - s) * C;
        if (fine == 0) return 0;
        if (honest + s < own - s) return 0; // denda batal kalau yang membuka lebih sedikit dari yang menahan
        uint256 prior = n - own - honest;
        uint256 ownPrior = 2 - own;
        uint256 mine = ownWon ? ownPrior + s - 1 : ownPrior + s;
        uint256 all = ownWon ? prior + honest + s - 1 : prior + honest - 1 + s;
        if (all == 0) return 0;
        return int256(fine - fine * mine / all);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";

/// @notice Simulasi peluang menang satu orang yang memegang beberapa alamat dan membuka amplop paling akhir.
///         Rumus seed dan pemilihan pemenang sama dengan reveal dan draw: seed ^= hash rahasia dan alamat, lalu
///         keccak256(seed) % kandidat.
///         Setiap kombinasi alamat yang dibuka dicoba, dan penyerang menang kalau ada satu kombinasi yang memilih alamatnya.
///         Jalankan: forge test --mc KocokSybilSimulationTest -vv
contract KocokSybilSimulationTest is Test {
    uint256 internal constant TRIALS = 10_000;
    uint256 internal constant TOLERANCE_BPS = 150; // 1,5 poin persen
    bytes32 internal constant HONEST = keccak256("jujur");
    bytes32 internal constant ATTACKER = keccak256("penyerang");

    function test_oneAddress_noAdvantage_5members() public {
        _run(5, 1, 2_000, 2_000);
    }

    function test_twoAddresses_5members() public {
        _run(5, 2, 4_000, 6_625);
    }

    function test_threeAddresses_5members() public {
        _run(5, 3, 6_000, 9_852);
    }

    function test_twoAddresses_10members() public {
        _run(10, 2, 2_000, 3_679);
    }

    function test_twoAddresses_20members() public {
        _run(20, 2, 1_000, 1_922);
    }

    /// @param fairBps peluang kalau semua membuka amplop, attackBps peluang hitungan rumus kalau memilih kombinasi
    function _run(uint256 members, uint256 attackers, uint256 fairBps, uint256 attackBps) internal {
        uint256 fairWins;
        uint256 attackWins;
        for (uint256 t; t < TRIALS; ++t) {
            (bool fair, bool attack) = _trial(members, attackers, t);
            if (fair) fairWins++;
            if (attack) attackWins++;
        }
        uint256 measuredFair = fairWins * 10_000 / TRIALS;
        uint256 measuredAttack = attackWins * 10_000 / TRIALS;
        emit log_named_uint("anggota", members);
        emit log_named_uint("alamat penyerang", attackers);
        emit log_named_uint("peluang adil terukur (bps)", measuredFair);
        emit log_named_uint("peluang menyerang terukur (bps)", measuredAttack);
        assertApproxEqAbs(measuredFair, fairBps, TOLERANCE_BPS);
        assertApproxEqAbs(measuredAttack, attackBps, TOLERANCE_BPS);
    }

    /// @return fair penyerang menang kalau semua alamatnya dibuka
    /// @return attack ada kombinasi alamat yang membuat penyerang menang
    function _trial(uint256 members, uint256 attackers, uint256 t) internal pure returns (bool fair, bool attack) {
        uint256 honest = members - attackers;
        uint256 scenario = members * 100 + attackers;
        bytes32 seed;
        for (uint256 i; i < honest; ++i) {
            seed ^= _secret(HONEST, scenario, t, i);
        }
        for (uint256 mask; mask < (1 << attackers); ++mask) {
            bytes32 s = seed;
            uint256 revealed;
            for (uint256 a; a < attackers; ++a) {
                if ((mask >> a) & 1 == 0) continue;
                s ^= _secret(ATTACKER, scenario, t, a);
                revealed++;
            }
            // alamat penyerang berada setelah anggota jujur di daftar kandidat
            if (uint256(_hashOne(s)) % (honest + revealed) < honest) continue;
            attack = true;
            if (mask == (1 << attackers) - 1) fair = true;
        }
    }

    /// @dev Angka rahasia tiruan untuk satu percobaan, tanpa alokasi memori supaya simulasi tidak kehabisan gas.
    function _secret(bytes32 tag, uint256 scenario, uint256 trial, uint256 index) internal pure returns (bytes32) {
        return _hash(_hash(tag, bytes32(scenario)), _hash(bytes32(trial), bytes32(index)));
    }

    /// @dev Sama dengan keccak256(abi.encode(a)), tanpa alokasi memori.
    function _hashOne(bytes32 a) internal pure returns (bytes32 out) {
        assembly {
            mstore(0x00, a)
            out := keccak256(0x00, 0x20)
        }
    }

    function _hash(bytes32 a, bytes32 b) internal pure returns (bytes32 out) {
        assembly {
            mstore(0x00, a)
            mstore(0x20, b)
            out := keccak256(0x00, 0x40)
        }
    }
}

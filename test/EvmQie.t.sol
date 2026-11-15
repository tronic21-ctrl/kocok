// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Kocok} from "../src/Kocok.sol";

/// @notice Node QIE mainnet menolak opcode Cancun (dicek 15 November 2026 dengan eth_call ke rpc1mainnet: MCOPY 0x5e,
///         TSTORE 0x5d, TLOAD 0x5c, BLOBHASH 0x49 menjawab "invalid opcode"), tapi menerima PUSH0 (Shanghai).
///         Kocok dikompilasi dengan target cancun (foundry.toml), jadi tes ini memastikan bytecode-nya tidak memuat
///         opcode itu. Kalau gagal: jangan deploy ke mainnet; ganti evm_version ke shanghai dan cek ulang.
contract EvmQieTest is Test {
    function test_kocok_tanpaOpcodeCancun() public {
        Kocok k = new Kocok(IERC20(makeAddr("token")), 86_400, 43_200);
        bytes memory code = address(k).code;
        uint256 end = code.length - _metadataLength(code);
        uint256 push0;
        for (uint256 i = 0; i < end; i++) {
            uint8 op = uint8(code[i]);
            if (op >= 0x60 && op <= 0x7f) {
                i += op - 0x5f; // lewati data PUSH1..PUSH32, itu bukan opcode
                continue;
            }
            if (op == 0x5f) push0++;
            assertTrue(op != 0x5e, "MCOPY (Cancun) tidak didukung QIE mainnet");
            assertTrue(op != 0x5d && op != 0x5c, "TSTORE/TLOAD (Cancun) tidak didukung QIE mainnet");
            assertTrue(op != 0x49 && op != 0x4a, "BLOBHASH/BLOBBASEFEE (Cancun) tidak didukung QIE mainnet");
        }
        assertGt(push0, 0, "kontrol: pemindai memang membaca opcode (PUSH0 dipakai solc 0.8.24)");
    }

    /// @dev Dua byte terakhir bytecode solc = panjang metadata CBOR; metadata bukan kode dan bisa memuat byte apa pun.
    function _metadataLength(bytes memory code) internal pure returns (uint256) {
        uint256 n = code.length;
        return (uint256(uint8(code[n - 2])) << 8 | uint256(uint8(code[n - 1]))) + 2;
    }
}

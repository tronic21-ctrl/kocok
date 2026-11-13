// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
contract UjiBlockhash {
    event Hash(uint256 indexed nomor, bytes32 sebelum, bytes32 duaSebelum);
    function catat() external { emit Hash(block.number, blockhash(block.number - 1), blockhash(block.number - 2)); }
    function lihat() external view returns (bytes32) { return blockhash(block.number - 1); }
}

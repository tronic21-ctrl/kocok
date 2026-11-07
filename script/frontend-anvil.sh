#!/usr/bin/env bash
# Menjalankan anvil, kontrak, dan frontend lokal untuk uji manual dengan Rabby.
# Cara pakai (dari folder repo):
#   bash script/frontend-anvil.sh 0xAlamatRabby1 0xAlamatRabby2 0xAlamatRabby3
#   CONTOH=1 bash script/frontend-anvil.sh       sekalian membuat grup contoh yang sedang di fase buka amplop
# Alamat Rabby diberi 100 ETH anvil untuk biaya dan 10.000 MockQUSDC. Tidak ada private key yang dipakai atau dicetak:
# akun bawaan anvil dipakai lewat mode --unlocked, dan dompetmu tetap dompet Rabby-mu sendiri.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
source scripts/dev-env.sh

# Browser di Windows tidak bisa menjangkau 127.0.0.1 milik WSL, jadi anvil dan frontend mendengar di IP internal WSL.
IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
PORT="${PORT:-8547}"
FE_PORT="${FE_PORT:-5174}"
RPC="http://$IP:$PORT"

anvil --host "$IP" --port "$PORT" --silent &
PIDS=($!)
trap 'for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done' EXIT
for _ in $(seq 1 50); do cast chain-id --rpc-url "$RPC" >/dev/null 2>&1 && break; sleep 0.2; done

mapfile -t AKUN < <(cast rpc eth_accounts --rpc-url "$RPC" | tr -d '[]" ' | tr ',' '\n')
send() { local from="$1" to="$2"; shift 2; cast send --rpc-url "$RPC" --unlocked --from "$from" "$to" "$@" >/dev/null; }
deploy() {
  local target="$1"; shift
  local args=(); if [ "$#" -gt 0 ]; then args=(--constructor-args "$@"); fi
  forge create --rpc-url "$RPC" --unlocked --from "${AKUN[0]}" --broadcast "$target" "${args[@]}" 2>/dev/null | awk '/Deployed to:/ {print $3}'
}

TOKEN=$(deploy test/mocks/MockQUSDC.sol:MockQUSDC)
KOCOK=$(deploy src/Kocok.sol:Kocok "$TOKEN" 3600 1800)

for alamat in "$@"; do
  cast rpc --rpc-url "$RPC" anvil_setBalance "$alamat" 0x56BC75E2D63100000 >/dev/null # 100 ETH anvil
  send "${AKUN[0]}" "$TOKEN" "mint(address,uint256)" "$alamat" 10000000000
  echo "Diberi 100 ETH anvil dan 10.000 MockQUSDC: $alamat"
done

if [ "${CONTOH:-0}" = "1" ]; then
  C=100000000
  send "${AKUN[0]}" "$KOCOK" "createGroup(uint8,uint256,uint256,uint32,uint32,uint16,uint16)" 3 "$C" "$C" 3600 1800 100 10000
  for i in 1 2 3; do
    m="${AKUN[$i]}"
    send "$m" "$TOKEN" "mint(address,uint256)" "$m" 1000000000
    send "$m" "$TOKEN" "approve(address,uint256)" "$KOCOK" 200000000
    send "$m" "$KOCOK" "join(uint256,uint256)" 1 "$C"
  done
  for i in 1 2 3; do
    m="${AKUN[$i]}"
    r=$(cast keccak "contoh-$i")
    k=$(cast call --rpc-url "$RPC" "$KOCOK" "computeCommitment(bytes32,address,uint256,uint8)(bytes32)" "$r" "$m" 1 1)
    send "$m" "$KOCOK" "contribute(uint256,bytes32)" 1 "$k"
  done
  cast rpc --rpc-url "$RPC" evm_increaseTime 3601 >/dev/null
  cast rpc --rpc-url "$RPC" evm_mine >/dev/null
  send "${AKUN[1]}" "$KOCOK" "reveal(uint256,bytes32)" 1 "$(cast keccak "contoh-1")"
  echo "Grup contoh 1 dibuat: fase buka amplop, 1 dari 3 sudah buka."
fi

cat <<EOF

Anvil   : $RPC (chain 31337)
Kocok   : $KOCOK
Token   : $TOKEN
Frontend: http://$IP:$FE_PORT

Di Rabby, tambahkan jaringan kustom: RPC $RPC, chain ID 31337, simbol ETH.
Tekan Ctrl+C untuk berhenti.
EOF

cd frontend
VITE_JARINGAN=anvil VITE_KOCOK_ANVIL="$KOCOK" VITE_TOKEN_ANVIL="$TOKEN" VITE_RPC_ANVIL="$RPC" \
  npx vite --host "$IP" --port "$FE_PORT" --strictPort &
PIDS+=($!)
wait

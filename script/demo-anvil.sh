#!/usr/bin/env bash
# Demo satu siklus penuh Kocok di anvil: 5 anggota, setoran 100, jaminan 100, fee 1%, coverage 100% (default yang direkomendasikan).
# Cara pakai: bash script/demo-anvil.sh
# Tidak memakai private key. Akun bawaan anvil dipakai lewat mode --unlocked.
set -euo pipefail

export PATH="$PATH:$HOME/.foundry/bin"
cd "$(dirname "$0")/.."

PORT="${PORT:-8546}"
RPC="http://127.0.0.1:$PORT"
SIZE=5
C=100000000 # 100 QUSDC, 6 desimal
G=100000000
PERIOD=3600
REVEAL=1800
FEE_BPS=100
COVERAGE_BPS=10000

anvil --port "$PORT" --silent &
ANVIL_PID=$!
trap 'kill "$ANVIL_PID" 2>/dev/null || true' EXIT
for _ in $(seq 1 50); do
  cast chain-id --rpc-url "$RPC" >/dev/null 2>&1 && break
  sleep 0.2
done

mapfile -t ACCOUNTS < <(cast rpc eth_accounts --rpc-url "$RPC" | tr -d '[]" ' | tr ',' '\n')
CREATOR="${ACCOUNTS[0]}"
KEEPER="${ACCOUNTS[9]}"
MEMBERS=("${ACCOUNTS[@]:1:$SIZE}")

send() { # send <pengirim> <kontrak> <fungsi> [argumen...]
  local from="$1" to="$2"
  shift 2
  cast send --rpc-url "$RPC" --unlocked --from "$from" "$to" "$@" >/dev/null
}
deploy() { # deploy <kontrak> [argumen konstruktor...]
  local target="$1"
  shift
  local args=()
  if [ "$#" -gt 0 ]; then args=(--constructor-args "$@"); fi
  forge create --rpc-url "$RPC" --unlocked --from "$CREATOR" --broadcast "$target" "${args[@]}" 2>/dev/null \
    | awk '/Deployed to:/ {print $3}'
}
balance() { cast call --rpc-url "$RPC" "$TOKEN" "balanceOf(address)(uint256)" "$1" | awk '{print $1}'; }
qusdc() { awk -v v="$1" 'BEGIN { printf "%.2f", v / 1000000 }'; }
skip_time() {
  cast rpc --rpc-url "$RPC" evm_increaseTime "$1" >/dev/null
  cast rpc --rpc-url "$RPC" evm_mine >/dev/null
}
# Bagian ke-n dari keluaran getMember: 1 joined, 2 won, ...
member_field() {
  cast call --rpc-url "$RPC" "$KOCOK" \
    "getMember(uint256,address)((bool,bool,bool,uint8,uint8,uint8,uint8,uint8,uint16,uint256,uint256,uint256,uint256,uint256,bytes32))" \
    "$GROUP" "$1" | tr -d '() ' | cut -d, -f"$2" | awk '{print $1}'
}

echo "== Deploy =="
TOKEN=$(deploy test/mocks/MockQUSDC.sol:MockQUSDC)
KOCOK=$(deploy src/Kocok.sol:Kocok "$TOKEN" 3600 1800)
echo "MockQUSDC: $TOKEN"
echo "Kocok    : $KOCOK"

echo
echo "== Grup: 5 anggota, setoran 100, jaminan 100, fee 1% =="
START=2000000000
for m in "${MEMBERS[@]}"; do
  send "$m" "$TOKEN" "mint(address,uint256)" "$m" "$START"
  send "$m" "$TOKEN" "approve(address,uint256)" "$KOCOK" "$(( G + C * SIZE ))"
done
send "$CREATOR" "$KOCOK" "createGroup(uint8,uint256,uint256,uint32,uint32,uint16,uint16)" \
  "$SIZE" "$C" "$G" "$PERIOD" "$REVEAL" "$FEE_BPS" "$COVERAGE_BPS"
GROUP=1
for m in "${MEMBERS[@]}"; do
  send "$m" "$KOCOK" "join(uint256,uint256)" "$GROUP" "$G"
done
echo "Semua anggota sudah menitipkan jaminan. Saldo kontrak: $(qusdc "$(balance "$KOCOK")") QUSDC"

declare -A WON=()
for (( round = 1; round <= SIZE; round++ )); do
  echo
  echo "== Putaran $round =="
  for i in "${!MEMBERS[@]}"; do
    m="${MEMBERS[$i]}"
    if [ -n "${WON[$m]:-}" ]; then
      commitment=0x0000000000000000000000000000000000000000000000000000000000000000
    else
      secret=$(cast keccak "demo-$i-$round")
      commitment=$(cast call --rpc-url "$RPC" "$KOCOK" \
        "computeCommitment(bytes32,address,uint256,uint8)(bytes32)" "$secret" "$m" "$GROUP" "$round")
    fi
    send "$m" "$KOCOK" "contribute(uint256,bytes32)" "$GROUP" "$commitment"
  done
  echo "Semua menyetor. Amplop tertutup diserahkan."

  skip_time $(( PERIOD + 1 ))
  for i in "${!MEMBERS[@]}"; do
    m="${MEMBERS[$i]}"
    [ -n "${WON[$m]:-}" ] && continue
    send "$m" "$KOCOK" "reveal(uint256,bytes32)" "$GROUP" "$(cast keccak "demo-$i-$round")"
  done
  echo "Amplop dibuka."

  skip_time $(( REVEAL + 1 ))
  send "$KEEPER" "$KOCOK" "draw(uint256)" "$GROUP"

  for i in "${!MEMBERS[@]}"; do
    m="${MEMBERS[$i]}"
    if [ -z "${WON[$m]:-}" ] && [ "$(member_field "$m" 2)" = "true" ]; then
      WON[$m]=1
      prize=$(member_field "$m" 12)
      held=$(member_field "$m" 11)
      echo "Pemenang: anggota $(( i + 1 )). Bisa diklaim $(qusdc "$prize"), ditahan $(qusdc "$held") QUSDC."
      if [ "$prize" != "0" ]; then send "$m" "$KOCOK" "claim(uint256)" "$GROUP"; fi
    fi
  done
done

echo
echo "== Selesai, semua menarik sisa uangnya =="
for i in "${!MEMBERS[@]}"; do
  m="${MEMBERS[$i]}"
  send "$m" "$KOCOK" "withdraw(uint256)" "$GROUP"
  echo "Anggota $(( i + 1 )): saldo akhir $(qusdc "$(balance "$m")") QUSDC, dari awal $(qusdc "$START")"
done
echo "Keeper  : fee diterima $(qusdc "$(balance "$KEEPER")") QUSDC"
echo "Kontrak : sisa saldo $(qusdc "$(balance "$KOCOK")") QUSDC"

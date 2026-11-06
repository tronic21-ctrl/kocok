#!/usr/bin/env bash
# Demo satu siklus penuh Kocok di anvil: 5 anggota, setoran 100, jaminan 100, fee 1%, coverage 100% (default yang direkomendasikan).
# Cara pakai: bash script/demo-anvil.sh
#        AGENT=1 bash script/demo-anvil.sh   (draw dilakukan keeper agent, pengingat dan indexer ikut jalan)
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

AGENT="${AGENT:-0}"
API_PORT="${API_PORT:-8788}"
AGENT_DIR=""
PIDS=()

anvil --port "$PORT" --silent &
PIDS+=($!)
cleanup() {
  for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
  if [ -n "$AGENT_DIR" ]; then rm -rf "$AGENT_DIR"; fi
}
trap cleanup EXIT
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
group_round() {
  cast call --rpc-url "$RPC" "$KOCOK" \
    "getGroup(uint256)(address,uint8,uint8,uint8,uint16,uint8,uint256,uint256,uint64,uint64,uint256)" "$GROUP" \
    | sed -n 3p
}
group_status() {
  cast call --rpc-url "$RPC" "$KOCOK" \
    "getGroup(uint256)(address,uint8,uint8,uint8,uint16,uint8,uint256,uint256,uint64,uint64,uint256)" "$GROUP" \
    | sed -n 6p
}
# Menunggu keeper agent memanggil draw: putaran berganti atau grup selesai.
wait_for_keeper() {
  local before="$1"
  for _ in $(seq 1 120); do
    if [ "$(group_round)" != "$before" ] || [ "$(group_status)" = "3" ]; then return 0; fi
    sleep 0.5
  done
  echo "Keeper agent tidak memanggil draw dalam 60 detik. Log keeper:" >&2
  tail -20 "$AGENT_DIR/keeper.log" >&2
  exit 1
}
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

if [ "$AGENT" = "1" ]; then
  # agent butuh Node dari nvm; skrip ini tetap bisa jalan tanpa agent
  # shellcheck disable=SC1091
  source scripts/dev-env.sh
  AGENT_DIR=$(mktemp -d)
  (cd agent && exec node src/keeper/main.ts --network anvil --kocok "$KOCOK" --rpc "$RPC" --unlocked-from "$KEEPER" --max-gas-gwei 10) \
    >"$AGENT_DIR/keeper.log" 2>&1 &
  PIDS+=($!)
  # batas fee sengaja kecil (20 QUSDC) supaya peringatan fee keeper terlihat di demo
  (cd agent && exec node src/layanan.ts --network anvil --kocok "$KOCOK" --token "$TOKEN" --rpc "$RPC" --kanal konsol \
    --port "$API_PORT" --db "$AGENT_DIR/anvil.sqlite" --keeper "$KEEPER" --batas-fee-qusdc 20) >"$AGENT_DIR/layanan.log" 2>&1 &
  PIDS+=($!)
  echo "Agent    : keeper dan layanan berjalan, log di $AGENT_DIR"
fi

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
  if [ "$AGENT" = "1" ]; then sleep 2; fi # beri waktu layanan mengirim pengingat buka amplop
  for i in "${!MEMBERS[@]}"; do
    m="${MEMBERS[$i]}"
    [ -n "${WON[$m]:-}" ] && continue
    # mode agent: anggota 5 lupa membuka amplop di putaran 1, supaya pengingat buka amplop terlihat
    if [ "$AGENT" = "1" ] && [ "$round" = "1" ] && [ "$i" = "4" ]; then
      echo "Anggota 5 lupa membuka amplop."
      continue
    fi
    send "$m" "$KOCOK" "reveal(uint256,bytes32)" "$GROUP" "$(cast keccak "demo-$i-$round")"
  done
  echo "Amplop dibuka."

  skip_time $(( REVEAL + 1 ))
  if [ "$AGENT" = "1" ]; then
    wait_for_keeper "$round"
    echo "Keeper agent memanggil draw."
  else
    send "$KEEPER" "$KOCOK" "draw(uint256)" "$GROUP"
  fi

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

if [ "$AGENT" = "1" ]; then
  echo
  echo "== Pemeriksaan agent =="
  sleep 2
  (cd agent && node scripts/cek-indexer.ts --network anvil --kocok "$KOCOK" --rpc "$RPC" \
    --api "http://127.0.0.1:$API_PORT" --group "$GROUP")
  draws=$(grep -c '"draw berhasil"' "$AGENT_DIR/keeper.log" || true)
  echo "Draw oleh keeper agent: $draws dari $SIZE putaran"
  [ "$draws" = "$SIZE" ] || { echo "Jumlah draw keeper tidak sesuai" >&2; exit 1; }
  sleep 61 # pemeriksaan fee keeper di layanan berjalan paling sering sekali per menit
  health=$(curl -s "http://127.0.0.1:$API_PORT/health")
  echo "Health: draw terlambat $(echo "$health" | jq '.drawTerlambat | length') grup, fee keeper $(echo "$health" | jq -c '.feeKeeper')"
  [ "$(echo "$health" | jq '.drawTerlambat | length')" = "0" ] || { echo "Ada draw terlambat" >&2; exit 1; }
  [ "$(echo "$health" | jq '.feeKeeper.lewatBatas')" = "true" ] || { echo "Peringatan fee keeper tidak muncul" >&2; exit 1; }
  if grep -q 'amplopmu belum dibuka' "$AGENT_DIR/layanan.log"; then
    echo "Pengingat buka amplop terkirim:"
    grep 'amplopmu belum dibuka' "$AGENT_DIR/layanan.log" | head -1 | sed 's/.*"pesan":"\([^"]*\)".*/  \1/'
  else
    echo "Pengingat buka amplop tidak ditemukan" >&2
    exit 1
  fi
fi

echo
echo "== Selesai, semua menarik sisa uangnya =="
for i in "${!MEMBERS[@]}"; do
  m="${MEMBERS[$i]}"
  send "$m" "$KOCOK" "withdraw(uint256)" "$GROUP"
  echo "Anggota $(( i + 1 )): saldo akhir $(qusdc "$(balance "$m")") QUSDC, dari awal $(qusdc "$START")"
done
echo "Keeper  : fee diterima $(qusdc "$(balance "$KEEPER")") QUSDC"
echo "Kontrak : sisa saldo $(qusdc "$(balance "$KOCOK")") QUSDC"

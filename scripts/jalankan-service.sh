#!/usr/bin/env bash
# Dipanggil oleh unit systemd di deploy/systemd/. Memakai Node dari nvm dan cast dari ~/.foundry/bin lewat
# scripts/dev-env.sh, jadi tidak bergantung pada PATH bawaan systemd (yang tidak berisi nvm).
#
#   jalankan-service.sh keeper  <mainnet|testnet>
#   jalankan-service.sh layanan <mainnet|testnet>
#
# Pengaturan (bukan rahasia) dari ~/.config/kocok/<jaringan>.conf lewat EnvironmentFile:
#   KOCOK_REPO            folder repo, misalnya /home/riko/kocok-skeleton
#   KOCOK_KEEPER_AKUN     nama keystore Foundry keeper, misalnya kocok-keeper-mainnet
#   KOCOK_KEEPER_ALAMAT   alamat publik keeper (untuk layanan: fee, saldo QIE, alarm)
#   KOCOK_PORT            port API layanan di 127.0.0.1 (bawaan 8787)
#   KOCOK_KEEPER_OPSI     opsi tambahan keeper, misalnya --legacy (opsional)
# Password keystore dibaca keeper sendiri dari ~/.config/kocok/password-<akun> (izin 600). Skrip ini tidak
# membacanya, dan password tidak pernah muncul di argumen proses atau log.
set -eo pipefail

peran="${1:?pakai: jalankan-service.sh keeper|layanan mainnet|testnet}"
jaringan="${2:?pakai: jalankan-service.sh keeper|layanan mainnet|testnet}"
case "$jaringan" in mainnet | testnet) ;; *) echo "jaringan harus mainnet atau testnet" >&2; exit 2 ;; esac

repo="${KOCOK_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
# shellcheck source=/dev/null
source "$repo/scripts/dev-env.sh"
cd "$repo/agent"

case "$peran" in
  keeper)
    akun="${KOCOK_KEEPER_AKUN:?KOCOK_KEEPER_AKUN belum diisi di ~/.config/kocok/$jaringan.conf}"
    # shellcheck disable=SC2086
    exec node src/keeper/main.ts --network "$jaringan" --account "$akun" \
      --password-file "$HOME/.config/kocok/password-$akun" ${KOCOK_KEEPER_OPSI:-}
    ;;
  layanan)
    alamat="${KOCOK_KEEPER_ALAMAT:?KOCOK_KEEPER_ALAMAT belum diisi di ~/.config/kocok/$jaringan.conf}"
    exec node src/layanan.ts --network "$jaringan" --keeper "$alamat" --port "${KOCOK_PORT:-8787}"
    ;;
  *)
    echo "peran harus keeper atau layanan" >&2
    exit 2
    ;;
esac

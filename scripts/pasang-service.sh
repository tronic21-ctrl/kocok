#!/usr/bin/env bash
# Memasang unit systemd user Kocok untuk satu jaringan. Tidak menyentuh rahasia: password, token bot, dan chat ID
# admin dibuat Riko sendiri dengan editor (lihat docs/jalankan-server.md).
#
#   bash scripts/pasang-service.sh mainnet
set -euo pipefail

jaringan="${1:?pakai: pasang-service.sh mainnet|testnet}"
case "$jaringan" in mainnet | testnet) ;; *) echo "jaringan harus mainnet atau testnet" >&2; exit 2 ;; esac
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
conf="$HOME/.config/kocok/$jaringan.conf"

mkdir -p "$HOME/.config/kocok" "$HOME/.config/systemd/user"
chmod 700 "$HOME/.config/kocok"
install -m 644 "$repo/deploy/systemd/kocok-keeper@.service" "$repo/deploy/systemd/kocok-layanan@.service" "$HOME/.config/systemd/user/"

if [ ! -f "$conf" ]; then
  umask 077
  port=8787
  [ "$jaringan" = testnet ] && port=8788
  cat > "$conf" <<CONF
# Pengaturan service Kocok $jaringan. Bukan rahasia, tapi tetap pribadi (izin 600).
KOCOK_REPO=$repo
KOCOK_KEEPER_AKUN=ISI_NAMA_KEYSTORE_KEEPER
KOCOK_KEEPER_ALAMAT=ISI_ALAMAT_PUBLIK_KEEPER
KOCOK_PORT=$port
# KOCOK_KEEPER_OPSI=--legacy
CONF
  echo "Dibuat: $conf (isi nama keystore dan alamat keeper dengan editor)"
else
  echo "Sudah ada, tidak diubah: $conf"
fi

systemctl --user daemon-reload
echo "Unit terpasang. Langkah berikutnya di docs/jalankan-server.md:"
echo "  systemctl --user enable --now kocok-layanan@$jaringan kocok-keeper@$jaringan"

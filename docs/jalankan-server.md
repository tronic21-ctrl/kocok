# Menjalankan keeper dan layanan sebagai service

Dokumen ini untuk Riko. Tujuannya: keeper dan layanan (indexer, bot Telegram, pengingat, alarm) jalan sendiri tanpa
terminal terbuka, menyala lagi kalau crash, dan menyala lagi setelah komputer restart. Caranya sama di laptop (WSL) dan
di server Linux kecil.

## Pilihan: systemd user service, di WSL dan di server

| Cara | Restart kalau crash | Nyala lagi setelah reboot | Paket baru | Dipilih? |
|---|---|---|---|---|
| systemd user unit + `loginctl enable-linger` | ya (`Restart=always`) | ya | tidak ada | **ya** |
| pm2 | ya | butuh `pm2 startup` (pakai systemd juga) | ya (npm global) | tidak |
| `tmux` / `screen` | tidak | tidak | mungkin | tidak |
| cron `@reboot` | tidak | ya | tidak ada | tidak |

Alasannya: WSL di laptop ini sudah menjalankan systemd (`/etc/wsl.conf` berisi `systemd=true`, dan PID 1 adalah
`systemd`), dan semua server Ubuntu/Debian memakai systemd. Jadi satu set file unit dipakai di dua tempat, tanpa
memasang paket baru. Log masuk ke journald, jadi bisa dibaca dengan `journalctl`.

Unit memakai template `@`: `kocok-keeper@mainnet` dan `kocok-keeper@testnet` adalah dua service terpisah dari satu file.

## File yang terlibat

| File | Di repo? | Isi |
|---|---|---|
| `deploy/systemd/kocok-keeper@.service` | ya | unit keeper |
| `deploy/systemd/kocok-layanan@.service` | ya | unit layanan |
| `scripts/jalankan-service.sh` | ya | dipanggil unit: memuat Node dari nvm lalu menjalankan keeper atau layanan |
| `scripts/pasang-service.sh` | ya | menyalin unit ke `~/.config/systemd/user/` dan membuat file pengaturan kosong |
| `~/.config/kocok/<jaringan>.conf` | tidak | pengaturan, bukan rahasia: folder repo, nama keystore keeper, alamat keeper, port |
| `~/.config/kocok/password-<akun>` | tidak | **rahasia**: password keystore keeper, izin 600 |
| `~/.config/kocok/telegram_token` | tidak | **rahasia**: token bot (sudah ada sejak Lapisan 2) |
| `~/.config/kocok/admin_chat_id` | tidak | chat ID Telegram Riko untuk alarm |
| `~/.local/state/kocok/keeper-<jaringan>.json` | tidak | detak jantung keeper, ditulis keeper, dibaca layanan |

Keeper menolak jalan kalau file password bisa dibaca pengguna lain (izin selain 600) atau bukan milik pengguna ini.
Password tidak pernah ada di repo, di argumen proses (`ps` hanya menampilkan path file), atau di log (disamarkan
otomatis). Risiko yang diterima: password tersimpan di disk, dilindungi izin file. Karena itu wallet keeper harus
wallet khusus dengan sedikit QIE saja, dan fee QUSDC yang menumpuk dipindahkan berkala (README.id.md bagian 4).

## A. Laptop (WSL)

Semua perintah dari root repo.

### 1. Wallet keeper mainnet (sekali)

Pakai wallet baru, bukan `kocok-keeper` testnet dan bukan `qie-dev`:

```bash
source scripts/dev-env.sh && cast wallet new ~/.foundry/keystores kocok-keeper-mainnet
```

Catat alamat yang tercetak. Isi QIE-nya nanti, sesuai `docs/mainnet.md`.

### 2. File password (sekali per wallet)

Pakai editor, jangan `echo`, supaya password tidak masuk riwayat shell:

```bash
mkdir -p ~/.config/kocok && chmod 700 ~/.config/kocok
nano ~/.config/kocok/password-kocok-keeper-mainnet     # ketik password keystore, simpan
chmod 600 ~/.config/kocok/password-kocok-keeper-mainnet
```

### 3. Chat ID admin untuk alarm (sekali)

1. Jalankan layanan (testnet pun boleh), lalu di chat pribadi dengan bot kirim `/idchat`. Bot membalas
   `ID chat ini: <angka>`. Chat ID pribadi sama dengan ID akun Telegram Riko, jadi angkanya sama untuk bot mana pun.
2. Simpan angka itu:

   ```bash
   nano ~/.config/kocok/admin_chat_id      # hanya angkanya
   chmod 600 ~/.config/kocok/admin_chat_id
   ```

Alarm hanya dikirim ke chat ini, tidak pernah ke anggota. Tanpa file ini, layanan tetap jalan, tapi `/health`
menampilkan `"alarmAdmin": "mati"` dan log memberi peringatan.

### 4. Pasang unit

```bash
bash scripts/pasang-service.sh mainnet
nano ~/.config/kocok/mainnet.conf
```

Isi `mainnet.conf`:

```
KOCOK_REPO=/home/rikotronic/kocok-skeleton
KOCOK_KEEPER_AKUN=kocok-keeper-mainnet
KOCOK_KEEPER_ALAMAT=0x...alamat publik keeper mainnet...
KOCOK_PORT=8787
# KOCOK_KEEPER_OPSI=--legacy        (hanya kalau RPC menolak transaksi EIP-1559)
```

Untuk testnet: `bash scripts/pasang-service.sh testnet`, lalu isi `testnet.conf` dengan `kocok-keeper`, alamat keeper
testnet, dan port 8788 (dua layanan tidak boleh memakai port yang sama).

### 5. Nyala setelah reboot tanpa login

```bash
sudo loginctl enable-linger "$USER"
loginctl show-user "$USER" | grep Linger      # harus Linger=yes
```

Tanpa linger, service user hanya jalan selama ada sesi login.

### 6. Nyalakan

Agent mainnet menolak jalan sampai alamat Kocok mainnet diisi di `agent/src/config.ts` (`docs/mainnet.md` langkah 4).
Sebelum itu, coba dulu dengan testnet.

```bash
systemctl --user enable --now kocok-layanan@mainnet kocok-keeper@mainnet
systemctl --user status kocok-keeper@mainnet kocok-layanan@mainnet
journalctl --user -u kocok-keeper@mainnet -f          # log keeper, Ctrl+C untuk keluar
curl -s http://127.0.0.1:8787/health                  # alarmAdmin harus "aktif"
```

### 7. Uji yang harus Riko lakukan sekali

1. **Restart otomatis:** `systemctl --user kill -s KILL kocok-keeper@testnet`, tunggu 15 detik, lalu
   `systemctl --user status kocok-keeper@testnet` harus `active (running)` dengan PID baru. `NRestarts` bertambah:
   `systemctl --user show kocok-keeper@testnet -p NRestarts`.
2. **Password tidak terlihat:** `ps -eo args | grep keeper/main.ts` hanya menampilkan `--password-file <path>`.
   `journalctl --user -u kocok-keeper@testnet | grep -c "<password>"` harus 0 (ketik passwordnya di perintah grep,
   lalu hapus baris itu dari riwayat dengan `history -d`).
3. **Alarm keeper mati:** `systemctl --user stop kocok-keeper@testnet`, tunggu 4 menit. Telegram admin menerima
   `ALARM Kocok testnet - Keeper mati atau macet ...`. Restart layanan (`systemctl --user restart kocok-layanan@testnet`):
   alarm yang sama **tidak** dikirim lagi. Nyalakan keeper: datang satu pesan `Pulih ...`.
4. **Reboot:** restart Windows (lihat bagian B), jangan buka terminal WSL, tunggu 2 menit, lalu cek `/health` dari
   terminal: `lastSyncAt` harus baru.

### B. Supaya WSL ikut menyala setelah Windows restart

Linger membuat service menyala saat WSL menyala, tapi WSL sendiri tidak menyala sebelum ada yang memanggilnya. Dua hal:

1. **Task Scheduler Windows** (sekali): buat tugas baru
   - Trigger: *At log on* untuk user Windows Riko.
   - Action: program `C:\Windows\System32\wsl.exe`, argumen `-d Ubuntu --exec /bin/sleep infinity`.
     Cek nama distro dengan `wsl -l -v` di PowerShell; ganti `Ubuntu` kalau beda.
   - Centang *Run whether user is logged on or not* supaya tidak ada jendela.
   Proses `sleep infinity` menahan WSL tetap hidup, dan systemd di dalamnya menjalankan service.
2. **Laptop jangan tidur.** Saat laptop sleep atau hibernate, keeper ikut berhenti. Di Windows: Settings, Power, atur
   *When plugged in, put my device to sleep after* ke *Never*. Tutup layar juga jangan membuat sleep.

Batasan yang tetap ada di laptop: listrik padam, Windows Update yang me-restart, dan internet rumah putus. Alarm
`keeper mati` tidak bisa terkirim kalau seluruh laptop mati, karena alarm dikirim layanan di laptop yang sama. Untuk
mainnet, pindah ke server (bagian C) secepatnya.

## C. Server Linux baru (misalnya Google Cloud e2-micro, 1 GB RAM)

Ditulis untuk Ubuntu 24.04 LTS atau Debian 12, dan **belum dicoba di server sungguhan**. Semua langkah dijalankan Riko
lewat SSH.

### 1. Mesin

- Region dekat Indonesia (misalnya `asia-southeast2` Jakarta) supaya RPC dan Telegram cepat. Catatan: e2-micro
  gratis hanya di region tertentu di AS; kalau memilih Jakarta, ada biaya kecil. Keeper tetap jalan dari AS, hanya
  jeda RPC lebih panjang.
- Firewall: tidak perlu membuka port apa pun selain SSH. API layanan hanya mendengar 127.0.0.1.
- Swap 1 GB, karena RAM 1 GB sempit untuk `npm ci` dan Foundry:

  ```bash
  sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
  ```

### 2. Alat

```bash
sudo apt update && sudo apt install -y git curl
# Node 22 lewat nvm (sama dengan laptop, supaya scripts/dev-env.sh jalan apa adanya)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.nvm/nvm.sh && nvm install 22
# Foundry (cast dipakai keeper untuk menandatangani)
curl -L https://foundry.paradigm.xyz | bash && ~/.foundry/bin/foundryup
```

Perintah di atas mengunduh paket dari internet ke server Riko; jalankan hanya kalau setuju.

### 3. Kode

Repo masih private, jadi pakai deploy key baca-saja dari GitHub (Settings, Deploy keys) atau token yang hanya bisa membaca.

```bash
git clone git@github.com:<akun>/kocok-skeleton.git ~/kocok-skeleton
cd ~/kocok-skeleton
source scripts/dev-env.sh && cd agent && npm ci && npm run typecheck
```

### 4. Wallet keeper

Pilih salah satu:

- Impor kunci keeper yang sama dengan laptop: `cast wallet import kocok-keeper-mainnet --interactive` (tempel private
  key saat diminta; tidak masuk riwayat shell).
- Atau salin file keystore terenkripsi dari laptop:
  `scp ~/.foundry/keystores/kocok-keeper-mainnet server:~/.foundry/keystores/` (isinya terenkripsi password).

Lalu buat ulang `~/.config/kocok/password-kocok-keeper-mainnet`, `telegram_token`, dan `admin_chat_id` dengan `nano`
dan `chmod 600`, seperti bagian A.

### 5. Pasang dan nyalakan

```bash
bash scripts/pasang-service.sh mainnet && nano ~/.config/kocok/mainnet.conf   # KOCOK_REPO=/home/<user>/kocok-skeleton
sudo loginctl enable-linger "$USER"
```

### 6. Pindah dari laptop ke server, urutannya penting

1. Di laptop: `systemctl --user disable --now kocok-keeper@mainnet kocok-layanan@mainnet`.
   - Dua layanan dengan token bot yang sama saling berebut pesan Telegram (`getUpdates` menjawab 409 Conflict).
   - Dua keeper dengan wallet yang sama berebut nonce, dan salah satu draw membuang gas.
2. Salin database layanan supaya alarm dan pengingat yang sudah terkirim tidak dikirim ulang:
   `scp agent/data/mainnet.sqlite server:~/kocok-skeleton/agent/data/`
3. Di server: `systemctl --user enable --now kocok-layanan@mainnet kocok-keeper@mainnet`.
4. Ulangi uji di bagian A langkah 7, kecuali bagian Windows. Untuk uji reboot: `sudo reboot`, SSH lagi setelah 1
   menit, lalu `systemctl --user status kocok-keeper@mainnet`.

### Anggaran memori e2-micro

| Proses | RAM kira-kira |
|---|---|
| layanan (Node, SQLite) | 80 sampai 120 MB, dibatasi heap 256 MB |
| keeper (Node) | 60 sampai 90 MB, dibatasi heap 192 MB |
| `cast send` saat draw | sekitar 30 MB selama kurang dari 1 detik |
| sistem | sekitar 300 MB |

Muat di 1 GB. Jangan menjalankan `forge test` atau `npm run build` frontend di server ini.

## Perintah sehari-hari

```bash
systemctl --user status kocok-keeper@mainnet kocok-layanan@mainnet
journalctl --user -u kocok-keeper@mainnet --since "1 hour ago"
systemctl --user restart kocok-layanan@mainnet       # misalnya setelah git pull
systemctl --user stop kocok-keeper@mainnet           # sebelum memindahkan fee QUSDC keeper (README.id.md bagian 4)
```

Setelah `git pull` yang mengubah agent: `source scripts/dev-env.sh && (cd agent && npm ci)`, lalu restart kedua service.

## Alarm admin

Dikirim layanan ke `admin_chat_id`. Setiap kondisi dikirim sekali, dicatat di SQLite, dan tidak dikirim ulang saat
layanan restart. Saat kondisinya hilang, datang satu pesan `Pulih`.

| Alarm | Kapan |
|---|---|
| Keeper mati atau macet | detak jantung keeper lebih tua dari 3 menit (atau belum pernah ada 3 menit setelah layanan mulai) |
| RPC keeper gagal terus | keeper hidup tapi tidak ada putaran berhasil selama lebih dari 5 menit |
| Draw terlambat | grup belum dikocok lebih dari 2 menit setelah batas buka amplop, satu alarm per grup per putaran |
| Saldo QIE keeper rendah | di bawah 0,05 QIE (ubah dengan opsi layanan `--min-qie-keeper`) |
| RPC layanan gagal terus | layanan tidak bisa membaca chain lebih dari 5 menit |

Batasan: alarm berjalan di layanan. Kalau layanan sendiri mati, systemd menyalakannya lagi; kalau seluruh mesin mati,
tidak ada alarm. Pengiriman paling sedikit sekali: kalau Telegram menerima pesan tapi jawabannya hilang, alarm bisa
datang dua kali.

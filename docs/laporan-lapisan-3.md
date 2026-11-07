# Laporan Lapisan 3: Frontend

Status: aplikasi anggota sudah jadi di `frontend/` dan dites di anvil. Bagian yang hanya membaca juga sudah dicoba ke testnet lewat browser. Kontrak tidak berubah. Belum ada deploy, karena tempat deploy diputuskan Riko di akhir lapisan ini. Siklus testnet dengan 3 wallet Rabby dijalankan Riko, dan langkahnya ada di bagian 5. Security-reviewer menemukan 2 temuan sedang dan 3 rendah di `amplop.ts` dan `aksi.ts`, tanpa temuan tinggi. Semuanya dicatat di bagian 4 dan belum diperbaiki. `npm test` sekarang merah karena 5 tes bukti dari reviewer, sama seperti pola di lapisan sebelumnya. Keputusannya menunggu Riko. Lapisan 4 baru dimulai kalau Riko menulis "mulai lapisan 4".

Hasil terakhir:

| Yang diukur | Hasil |
|---|---|
| Tes frontend (`cd frontend && npm test`) | 24 dari 24 tes saya lulus, termasuk siklus penuh di anvil lewat `aksi.ts`. Tes reviewer (`test/security-review.test.ts`): 1 lulus, **5 sengaja gagal** sebagai bukti temuan |
| Cek tipe (`npm run typecheck`) | bersih, termasuk tes |
| Build (`npx vite build`) | file statis di `dist/`, JS sekitar 534 KB (155 KB terkompresi), sebagian besar viem |
| Render di Chrome, lebar HP 390 px | semua layar tampil. Halaman "Buat grup" membaca `MIN_PERIOD` (1 jam) dan `MIN_REVEAL_WINDOW` (30 menit) langsung dari testnet lewat browser |
| RPC dari browser | rpc1, rpc4, dan rpc5 mengizinkan CORS. rpc2 mati saat dicek, dan fallback menangani |
| Paket | react dan react-dom 19.1.10, viem 2.57.7, vite 8.3.5, @vitejs/plugin-react 6.1.2, typescript 6.0.3, @types/react dan @types/react-dom 19.3.0, @types/node 22.20.5. Semua dipin persis, `npm audit` 0 kerentanan |

## 1. Ringkasan bahasa awam

Aplikasi ini adalah wajah Kocok untuk anggota. Bentuknya sengaja mirip aplikasi yang sudah dipakai ibu-ibu setiap hari, seperti WhatsApp dan dompet digital: bilah atas biru, daftar dengan garis tipis, dan satu tombol besar berwarna koral untuk hal yang harus dilakukan sekarang.

- **Ketua** membuat grup, lalu membagikan tautan undangan lewat WhatsApp.
- **Anggota** membuka tautan itu. Mereka bisa melihat grup tanpa menyambung dompet. Dompet baru diminta saat menekan Gabung.
- **Setiap putaran** anggota menekan Setor. Aplikasi menyiapkan amplop rahasia dari tanda tangan dompet. Amplop itu bukan disimpan di server, tapi bisa dibuat ulang dari dompet yang sama.
- **Saat waktu buka amplop**, begitu anggota membuka aplikasi, tombol besar "Buka amplop" langsung muncul paling atas. Ini penangkal R3-1: makin sedikit anggota yang lupa, makin sulit orang curang mengatur undian.
- **Kalau bot kocok mati**, siapa pun bisa menekan "Kocok sekarang" setelah waktunya habis, dan penekan mendapat upah kocok.
- **Setelah dapat giliran**, pemenang menarik hadiahnya. Setelah grup selesai, semua menarik sisa uangnya.

Aplikasi membaca data langsung dari blockchain, tanpa server sendiri. Aplikasi hanya mengenali alamat kontrak Kocok resmi, dan izin QUSDC yang diminta selalu pas sejumlah yang dibutuhkan, tidak pernah tak terbatas.

## 2. Diagram alur

```mermaid
flowchart TD
  U[Anggota buka tautan #/grup/12] --> R[Baca grup dari chain<br/>tanpa dompet]
  R --> F{Fase grup menurut waktu blok}
  F -- menunggu anggota --> G[Gabung: izin pas, lalu join]
  F -- setor --> S{Dompet sudah diuji?}
  S -- belum --> S2[Tanda tangan 2x,<br/>bandingkan]
  S2 -- sama --> S3[Rahasia = keccak256 tanda tangan<br/>simpan di HP dulu]
  S2 -- beda --> X[! Peringatan dompet tidak stabil<br/>lanjut hanya dari HP ini, atau batal]
  S -- sudah --> S3
  S3 --> S4[Izin pas, lalu contribute dengan komitmen]
  F -- buka --> B[Tombol besar Buka amplop]
  B --> B1{Rahasia di HP cocok<br/>dengan komitmen di chain?}
  B1 -- ya --> B3[reveal]
  B1 -- tidak ada atau rusak --> B2[Tanda tangan ulang]
  B2 -- cocok --> B3
  B2 -- tidak cocok --> Y[! Amplop tidak bisa dibuka dari perangkat ini<br/>tidak ada yang dikirim]
  F -- siap dikocok --> K[Kocok sekarang: siapa pun]
  K --> T[Pemenang: Tarik hadiah]
  F -- selesai --> W[Tarik semua sisa uang]
```

## 3. Lima keputusan penting

1. **Rahasia amplop dari tanda tangan EIP-712 (keputusan Riko).**
   - Domainnya memuat chain ID dan alamat Kocok resmi, dengan kolom `tujuan` "Membuat rahasia amplop Kocok. Tidak memindahkan uang.".
   - Rahasia = keccak256(tanda tangan). Rahasia disimpan di HP sebelum setor dikirim, dan bisa dibuat ulang dari dompet yang sama.
   - Sebelum membuka amplop, komitmen dicocokkan dengan yang ada di chain. Kalau tidak cocok, tidak ada yang dikirim.
   - Tes membuktikan komitmen frontend sama dengan `computeCommitment` di kontrak.
2. **Uji dompet sekali, dengan dua tanda tangan (keputusan saya, disetujui Riko).**
   - Wallet biasa selalu membuat tanda tangan yang sama. Wallet kontrak pintar atau MPC bisa berbeda, dan kalau berbeda amplop tidak bisa dibuka dari HP lain.
   - Karena itu setoran pertama dengan sebuah dompet butuh 4 langkah: 2 tanda tangan uji, izin, dan setor.
   - Kalau tidak stabil, anggota diberi pilihan sadar: lanjut hanya dari HP ini, atau batal.
3. **Tanpa server dan tanpa indexer (keputusan Riko).**
   - Semua data dibaca dari chain dengan fallback rpc1, rpc2, rpc4, dan rpc5.
   - "Grupku" dicari dari event `Joined` yang difilter alamat sendiri, di latar belakang dengan tanda progres, jadi grup sampah orang lain tidak membanjiri daftar.
   - Jalan utama tetap tautan undangan dan nomor grup.
4. **Waktu dari blok, bukan jam HP (keputusan saya).**
   - Jam HP sering salah. Hitung mundur memakai waktu blok terakhir ditambah selisih sejak dibaca. Waktu ditampilkan dalam WIT.
   - Status tidak pernah dibedakan lewat warna saja: yang perlu perhatian selalu diawali "!".
5. **Nama panggilan hanya di HP ini (keputusan Riko).**
   - Di chain hanya ada alamat, jadi setiap HP boleh memberi nama untuk alamat anggota.
   - Nama tidak pernah dikirim ke chain, bot, atau penjelas AI. Alamat singkat selalu tampil, dan ada peringatan kalau dua alamat diberi nama yang sama.

## 4. Risiko yang diketahui

### Review keamanan amplop.ts dan aksi.ts

Security-reviewer hanya memeriksa `amplop.ts` dan `aksi.ts`. Tesnya ada di `frontend/test/security-review.test.ts`: 6 tes, dengan 5 gagal sebagai bukti celah dan 1 tes kontrol lulus. Setiap tes menuliskan perilaku yang aman, jadi tes yang gagal berarti celahnya ada. Saya sudah menjalankan ulang tesnya dan mencocokkan temuan R-FE-1 sampai R-FE-3 dengan kode.

| No | Temuan | Tingkat | Status |
|---|---|---|---|
| R-FE-3 | Rahasia amplop bisa dipanen sebelum putaran dimulai, karena semua isinya bisa ditebak: grup, putaran, alamat, dan domain resmi. Situs palsu cukup meminta tanda tangan yang sama persis, dan teks "Tidak memindahkan uang" membuat korban mudah setuju. Penyerang yang memegang rahasia **semua** kandidat lain bisa memilih rahasianya sendiri saat setor, lalu menang pasti. Tes membuktikannya dengan kurang dari 1.000 percobaan | sedang | Dicatat, belum diperbaiki |
| R-FE-1 | `setor` memakai rahasia dari cache tanpa mengeceknya ke dompet (`aksi.ts` baris 168 dan 176). Nilai sembarang di cache, misalnya dari skrip lain, sisa versi lama, atau data rusak, langsung dikomit. Akibatnya amplop tidak bisa dibuka dari HP lain: anggota tidak ikut undian, dan didenda kalau coverage di bawah 100% | sedang | Dicatat, belum diperbaiki |
| R-FE-2 | Setor yang dibatalkan di dompet (Cancel, yang diganti transaksi 0 QIE ke diri sendiri) dilaporkan "Berhasil", karena `kirim` hanya memeriksa `receipt.status` (baris 87). Muat ulang layar memang menampilkan "! Belum setor" lagi | rendah | Dicatat, belum diperbaiki |
| R-FE-4 | Tanda tangan yang sama bisa ditulis dengan v = 27/28 atau 0/1. Keduanya sah, tapi rahasianya berbeda. Kalau HP kedua memakai dompet yang menulis v dengan cara lain, amplop tidak bisa dibuka dari sana. Belum dicek apakah dompet yang dipakai pengguna sasaran memang begitu | rendah | Dicatat, belum diperbaiki |
| R-FE-5 | Penyerang bisa meminta pesan tautan untuk alamat korban dari chatnya sendiri, lalu meneruskannya ke korban. Layar Tautkan tidak menampilkan nomor chat. Kalau korban mengirim `/bukti` ke penyerang, tautan korban pindah ke chat penyerang dan pengingat korban berhenti diam-diam | rendah | Dicatat, belum diperbaiki |
| dugaan | Dompet tidak stabil di dua tab sekaligus bisa menimpa cache. Penyimpanan yang tidak awet (misalnya Safari iOS menghapus localStorage setelah 7 hari) membuat pesan "hanya bisa dibuka dari HP ini" menjanjikan terlalu banyak. Timeout `waitForTransactionReceipt` tidak ditangkap | rendah atau info | Dicatat |

**Yang aman, sudah dicek reviewer:**
- Approve selalu pas, dan sisa izinnya 0.
- Alamat kontrak dan token hanya dari config, tidak dari input pengguna.
- Jaringan yang salah dicegah.
- `bukaAmplop` tidak pernah mengirim tanpa cocok dengan chain.
- Pesan tautan yang ditandatangani selalu 5 baris baku, dan baris sisipan tidak ikut. Ini satu-satunya tes kontrol, dan lulus.
- Rahasia lintas putaran, grup, atau jaringan tidak bisa diturunkan satu dari yang lain.

**Koreksi atas rencana:** di rencana saya menulis bahwa pemanenan tanda tangan lewat situs palsu "setara dengan anggota yang membuka amplop lebih awal". Itu terlalu ringan. Kalau rahasia semua kandidat lain sudah dipanen sebelum setor, penyerang bisa menang pasti. Batasnya, satu saja kandidat yang rahasianya tidak bocor sudah cukup untuk menggagalkan cara ini.

**Saran perbaikan, menunggu keputusan Riko** (semuanya di frontend, kontrak tidak tersentuh):
- **R-FE-1:** untuk dompet stabil, selalu buat rahasia dari tanda tangan baru saat setor, atau cocokkan cache dengan tanda tangan dulu. Perbaikannya kecil.
- **R-FE-2:** anggap transaksi yang dibatalkan atau diganti sebagai gagal, dan periksa ada event yang diharapkan (misalnya `Contributed`). Perbaikannya kecil.
- **R-FE-3:**
  - Ganti teks `tujuan` menjadi peringatan yang jujur, misalnya "Siapa pun yang memegang tanda tangan ini tahu isi amplopmu. Tanda tangani hanya di aplikasi Kocok resmi."
  - Masukkan nilai yang baru ada setelah putaran dimulai ke data yang ditandatangani, misalnya `contributeDeadline` putaran itu, supaya rahasia tidak bisa dipanen jauh hari.
  - Di dalam fase setor, pemanenan lewat situs palsu tetap mungkin. Itu harga dari rahasia yang bisa dibuat ulang, dan perlu ditulis sebagai batas yang diakui.
- **R-FE-4:** rapikan bentuk tanda tangan sebelum di-hash. Saat membuka amplop, coba bentuk mentah dan bentuk rapi.
- **R-FE-5:** tampilkan nomor chat di layar Tautkan dan tulis "kirim /bukti hanya ke @kocok_arisan_bot". Bot bisa memberi tahu chat lama saat alamatnya pindah.

### Risiko lain

- **Situs palsu bisa memanen tanda tangan amplop.** Lihat R-FE-3 di atas. Dampaknya lebih besar daripada perkiraan di rencana. Dompet memang menampilkan domain "Kocok" dan alamat kontrak, dan aplikasi memperingatkan agar tidak menandatangani "Amplop Kocok" di situs lain, tapi peringatan saja tidak cukup.
- **Dompet tidak stabil dan data browser dihapus.** Kalau anggota memakai dompet yang tanda tangannya berubah lalu menghapus data browser sebelum membuka amplop, amplopnya tidak bisa dibuka lagi. Ia tidak ikut undian putaran itu, dan di grup dengan coverage di bawah 100% ia juga didenda. Aplikasi memperingatkan sebelum setor.
- **Belum dicoba di HP sungguhan.** Uji HP butuh deploy, yang menunggu izin Riko. Yang sudah dicoba:
  - Render di Chrome dengan lebar 390 px.
  - Tes siklus di anvil.
  - Browser di dalam aplikasi wallet HP (MetaMask Mobile, OKX) belum dicoba.
- **Bundle 155 KB terkompresi.** Di sinyal lemah, muatan pertama bisa beberapa detik. Sesudah itu browser menyimpan cache.
- **Tidak ada tes UI otomatis.** Tes mencakup logika dan aksi, sedangkan layar dicek lewat render headless dan screenshot. Playwright sengaja tidak dipakai karena terlalu berat untuk laptop 4 GB.
- **Pemindaian lama fase per grup.** Untuk membaca lama fase, aplikasi memindai event `GroupCreated` dari blok deploy, sekitar 7 panggilan di testnet sekarang. Hasilnya disimpan di HP, dan jumlah panggilan bertambah seiring umur chain.
- **Tombol "Buka amplop" di Beranda hanya memeriksa 20 grup terbaru milik anggota.**
- **IP WSL berganti setiap kali WSL dinyalakan ulang.** Ini hanya berpengaruh pada uji lokal dengan Rabby (`script/frontend-anvil.sh` mencetak IP yang benar).

### Ditunda ke lapisan berikutnya

| Lapisan | Pekerjaan | Asal |
|---|---|---|
| 3 (akhir) | Riko memutuskan tempat deploy: Vercel, Cloudflare Pages, GitHub Pages, atau IPFS | rencana |
| 4 | Hosting keeper dan layanan, termasuk cara membuka keystore tanpa terminal | Lapisan 2 |
| 4 | Uji di HP sungguhan lewat browser aplikasi wallet | Lapisan 3 |
| 4 | Tinjau ulang setelan IPv4 di agent kalau hosting punya IPv6 | Lapisan 2 |
| 5 | Anggota jujur yang lupa membuka amplop di `simulasi_denda.py` | R3-1 |

## 5. Yang harus dicoba Riko

1. Jalankan `cd frontend && npm test`, lalu baca `src/logika/amplop.ts`. Coba jelaskan kenapa rahasia bisa dibuat ulang dari dompet, dan kenapa komitmen dicocokkan sebelum amplop dibuka.
2. **Uji manual di anvil dengan Rabby.** Langkah ini aman karena tidak memakai uang sungguhan.
   1. Di terminal WSL, jalankan `bash script/frontend-anvil.sh <alamat-rabby-1> <alamat-rabby-2> <alamat-rabby-3>`. Skrip mencetak alamat anvil dan alamat frontend (IP WSL), dan memberi setiap alamat 100 ETH anvil dan 10.000 MockQUSDC.
   2. Di Rabby, tambahkan jaringan kustom: RPC dari skrip, chain ID 31337, simbol ETH.
   3. Buka alamat frontend di Chrome Windows, lalu Sambung dompet.
   4. Wallet 1: Buat grup, 3 anggota, setoran 10. Pilih fase setor "Lainnya" 1 jam dan fase buka 0,5 jam. Peringatan "kurang dari 24 jam" harus muncul.
   5. Setiap wallet membuka tautan grup, lalu Gabung (2 langkah). Periksa bahwa Rabby meminta izin **pas 10 QUSDC**, bukan tak terbatas.
   6. Setiap wallet menekan Setor. Setoran pertama harus 4 langkah, dan Rabby harus menampilkan data "Amplop" dengan kolom `tujuan`.
   7. Majukan waktu anvil 1 jam: `cast rpc --rpc-url <RPC> evm_increaseTime 3601 && cast rpc --rpc-url <RPC> evm_mine`.
   8. Buka Beranda dengan wallet 2. Tombol besar "Buka amplop" harus langsung ada di paling atas. Tekan.
   9. Majukan waktu lagi 30 menit, lalu tekan "Kocok sekarang" dari wallet mana saja. Pemenang menekan Tarik hadiah.
   10. Ulangi sampai grup selesai, lalu semua menekan Tarik semua sisa uang.
3. **Siklus testnet dengan 3 wallet Rabby.**
   1. Jalankan layanan dan keeper Lapisan 2 (perintahnya di README bagian 4).
   2. Jalankan frontend testnet: `cd frontend && npx vite --host $(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)`, lalu buka alamat yang tercetak di Chrome Windows.
   3. Di setiap wallet: ambil QIE testnet dari faucet, lalu buka Token uji dan ambil 1.000 MockQUSDC. Kalau Rabby belum mengenal QIE Testnet, tombol "Pindah ke QIE Testnet" akan menambahkannya.
   4. Wallet 1 membuat grup 3 anggota dengan setoran 10, fase setor 1 jam, dan fase buka 0,5 jam (batas terkecil testnet). Bagikan tautannya ke wallet 2 dan 3.
   5. Semua wallet gabung dan setor. Setelah 1 jam, buka aplikasi: tombol "Buka amplop" harus langsung muncul. Setelah 30 menit lagi, keeper seharusnya mengocok dalam satu sampai dua menit. Kalau tidak, tekan "Kocok sekarang".
   6. Satu putaran sekitar 1,5 jam, jadi 3 putaran sekitar 4,5 jam. Setelah selesai, semua menarik sisa uangnya. Saldo kontrak untuk grup ini bisa dicek di explorer.
   7. Tautkan Telegram: kirim `/tautkan <alamat>` ke @kocok_arisan_bot, tempel balasannya di "Pengingat lewat Telegram", tanda tangani, lalu kirim teks `/bukti ...` ke bot.
4. Tanyakan ke calon pengguna, sambil menunjukkan layar "Buka amplop": "Kalau kamu lihat layar ini, apa yang akan kamu tekan, dan apa yang kamu kira terjadi?"

## 6. 10 pertanyaan juri

**1. Kenapa tampilannya mirip WhatsApp?**

Karena pengguna kami ibu-ibu nelayan dan pedagang yang setiap hari memakai WhatsApp dan dompet digital. Yang sudah akrab lebih mudah dipakai daripada yang unik. Setiap layar punya satu tombol besar untuk hal yang harus dilakukan sekarang, dan satu kalimat yang menjelaskan akibatnya.

**2. Angka rahasia amplop disimpan di mana?**

Tidak disimpan di server mana pun. Angka itu dibuat dari tanda tangan dompet anggota, seperti cap jempol yang selalu sama untuk orang yang sama. Aplikasi menyimpan salinannya di HP supaya cepat, tapi kalau salinan itu hilang, angkanya bisa dibuat lagi dengan menandatangani ulang.

**3. Kalau HP-nya hilang di tengah putaran?**

Selama dompetnya bisa dipulihkan di HP lain, amplopnya bisa dibuka dari HP baru, karena angka rahasia dibuat ulang dari tanda tangan. Sebelum membuka, aplikasi mencocokkan dulu dengan yang tercatat di blockchain. Kalau tidak cocok, aplikasi tidak mengirim apa pun.

**4. Kenapa setoran pertama minta tanda tangan dua kali?**

Untuk memastikan dompet itu selalu membuat tanda tangan yang sama. Beberapa jenis dompet membuat tanda tangan yang berubah-ubah, dan dengan dompet seperti itu amplop hanya bisa dibuka dari HP yang sama. Kalau ketahuan berubah, aplikasi memberi tahu sebelum uang disetor.

**5. Bagaimana caranya supaya anggota tidak lupa membuka amplop?**

Ada dua lapis. Bot Telegram mengingatkan selama waktu buka amplop. Lalu begitu anggota membuka aplikasi, tombol besar "Buka amplop" sudah ada di paling atas dan siap ditekan. Ini penting karena kalau banyak yang lupa, orang curang lebih mudah mengatur hasil undian.

**6. Kalau bot pengocoknya mati?**

Tombol undian terbuka untuk siapa pun. Kalau waktunya sudah habis dan belum ada yang mengocok, aplikasi menampilkan tombol "Kocok sekarang" ke semua orang, dan yang menekan mendapat upah kocok dari grup.

**7. Kenapa izin QUSDC tidak dibuat tak terbatas, supaya praktis?**

Karena izin tak terbatas seperti memberi kunci lemari untuk selamanya. Kami hanya meminta izin sejumlah yang dibutuhkan saat itu, misalnya 100 QUSDC untuk satu setoran. Memang ada satu langkah tambahan, tapi uang di dompet anggota lebih aman.

**8. Bagaimana anggota tahu ini Kocok yang asli?**

Aplikasi hanya mengenali satu alamat kontrak resmi, dan alamat itu ditampilkan di setiap halaman grup. Tanda tangan amplop juga mencantumkan nama Kocok dan alamat kontrak itu, jadi tanda tangan untuk tiruan selalu berbeda. Aplikasi juga mengingatkan agar tidak menandatangani "Amplop Kocok" di situs lain.

**9. Apakah Kocok punya server yang bisa mati?**

Aplikasinya hanya file statis yang membaca blockchain langsung, lewat empat server QIE bergantian. Kalau satu mati, aplikasi pindah ke yang lain. Bot pengingat dan pengocok memang berjalan di server, tapi kalau bot mati, aplikasi tetap bisa dipakai untuk semua langkah.

**10. Bagaimana kalau sinyal di pulau lemah?**

Aplikasinya ringan, dan setelah dibuka sekali sebagian besar sudah tersimpan di HP. Batas waktu dibuat beberapa hari secara bawaan, dan ada peringatan kalau ketua membuatnya kurang dari 24 jam. Dengan begitu, anggota yang hanya bisa mengecek HP sekali sehari masih sempat setor dan membuka amplop.

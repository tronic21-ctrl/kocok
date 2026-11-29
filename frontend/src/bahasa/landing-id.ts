// Kamus landing bahasa Indonesia. Tipe KamusLanding diambil dari objek ini; landing-en.ts wajib punya kunci yang sama
// (diperiksa tsc -p tsconfig.kamus.json saat npm run build). Angka bukti tidak ada di sini: datanya di
// src/landing/isi.ts (BUKTI_UJI), dan masuk ke kalimat sudah diformat sesuai bahasa.
// Teks yang menyebut testnet dan token uji dikumpulkan di `jaringan`, dengan versi testnet dan mainnet di satu
// tempat per bahasa.

export const landingId = {
  pilihBahasa: "Bahasa",
  navigasiLabel: "Utama",
  navigasi: { cara: "Cara kerja", bukti: "Bukti", risiko: "Risiko", tanya: "Tanya jawab" },
  tombolAplikasi: "Buka aplikasi",
  lihatCara: "Lihat cara kerja",

  /** Teks yang bergantung pada jaringan. Versi yang tampil dipilih dari VITE_JARINGAN saat build
   *  (jaringanLanding di src/landing/isi.ts): situs testnet tetap menampilkan teks testnet. */
  jaringan: {
    testnet: {
      tanyaKripto: "Apakah harus paham crypto?",
      jawabKripto:
        "Kamu perlu dompet digital dan saldo QUSDC. Selama uji coba di testnet, token uji MockQUSDC bisa diambil gratis dari aplikasi. Setelah itu langkahnya sama seperti arisan biasa: gabung, setor, buka amplop, tarik.",
      // diakhiri tautan ke situs mainnet (SITUS_MAINNET di src/landing/isi.ts)
      kakiCatatan: "Situs ini berjalan di QIE testnet dengan token uji. Versi mainnet dengan QUSDC sungguhan sudah jalan di",
    },
    mainnet: {
      tanyaKripto: "Apakah harus paham crypto?",
      jawabKripto:
        "Kamu perlu dompet digital, saldo QUSDC untuk setoran dan jaminan, dan sedikit QIE untuk biaya transaksi. Setelah itu langkahnya sama seperti arisan biasa: gabung, setor, buka amplop, tarik.",
      kakiCatatan: "Berjalan di QIE Mainnet dengan QUSDC sungguhan. Mulailah dengan jumlah kecil.",
    },
  },

  hero: {
    judulAwal: "Arisan yang uangnya",
    judulSorot: "tidak bisa",
    judulAkhir: "dibawa kabur",
    lead: "Setoran dan jaminan dititipkan ke kontrak, bukan ke ketua. Undian dikocok bareng. Pengingat datang lewat Telegram.",
    tiket: ["Kocok bareng", "Jaminan di kontrak", "Bukan di ketua"],
    petunjuk: "Sentuh gelasnya",
  },

  masalah: {
    judul: "Arisan bodong selalu mulai dari rasa percaya",
    lead: "Arisan jalan karena saling kenal. Masalahnya, seluruh uang biasanya dipegang satu orang, dan catatannya ada di buku atau grup chat.",
    kartu: [
      { judul: "Bendahara menghilang", teks: "Uang terkumpul di satu tangan. Kalau orang itu pergi, semua ikut hilang." },
      { judul: "Yang menang duluan berhenti setor", teks: "Sudah dapat giliran, lalu tidak bayar lagi. Anggota yang belum menang yang menanggung." },
      { judul: "Undian yang diragukan", teks: "Tidak ada yang bisa membuktikan undiannya adil, jadi yang kalah mudah curiga." },
    ],
  },

  cara: {
    label: "Cara kerja",
    judul: "Sama seperti arisan biasa, tanpa bendahara",
    langkah: [
      { judul: "Gabung dan titip jaminan", teks: "Setiap anggota menitipkan jaminan ke kontrak saat gabung. Jaminan menutup setoran kalau suatu putaran kamu lupa." },
      { judul: "Setor dan masukkan amplop", teks: "Setiap putaran kamu setor, sekaligus menyegel amplop berisi angka rahasia untuk undian." },
      { judul: "Buka amplop, kocok bareng", teks: "Angka dari semua amplop yang dibuka digabung jadi hasil undian. Sebelum amplop dibuka, tidak ada yang tahu hasilnya, termasuk ketua." },
      { judul: "Tarik giliranmu", teks: "Pemenang menarik uangnya sendiri. Sebagian ditahan untuk menjamin setoran berikutnya, lalu kembali saat arisan selesai." },
    ],
  },

  momen: {
    label: "Momen kocok",
    judul: "Dikocok bareng, bukan dikocok ketua",
    lead: "Setiap amplop yang dibuka ikut mengocok. Hasilnya tercatat di kontrak, jadi siapa saja bisa memeriksa siapa yang membuka amplop dan siapa yang menang.",
    tombol: "Kocok lagi",
    spanduk: "Giliranmu!",
    spandukKecil: "Putaran 1, grup 3",
  },

  bukti: {
    label: "Sudah diuji",
    judul: "Satu anggota menghilang. Yang jujur tidak ikut rugi.",
    labelUji: "QIE testnet, 11-12 November 2026, token uji MockQUSDC",
    lead: (anggota: number, setoran: string) =>
      `${anggota === 3 ? "Tiga" : anggota} anggota, setoran ${setoran} per putaran. Satu anggota tidak pernah setor dan tidak pernah kembali.`,
    kolom: ["Anggota", "Yang terjadi", "Selisih akhir"],
    anggotaLabel: (huruf: string) => `Anggota ${huruf}`,
    /** Per huruf anggota di BUKTI_UJI. */
    anggota: {
      A: { kejadian: "Tidak pernah setor", rincian: "Jaminan terpakai, pindah ke antrean terakhir, utang dan denda dipotong dari gilirannya" },
      B: { kejadian: "Setor terus", rincian: "Hanya membayar upah kocok di putarannya sendiri" },
      C: { kejadian: "Setor terus dan menanggung kekurangan A", rincian: "Mendapat kembali piutangnya dan seluruh denda" },
    },
    jumlahSelisih: (selisih: string[], keeper: string) =>
      `jumlah semua selisih: ${selisih.join(", ")}, dan upah kocok ${keeper} untuk keeper. Tidak ada uang yang hilang atau muncul.`,
    sisaKontrak: "sisa di kontrak setelah semua menarik",
    upahKeeper: "upah kocok untuk keeper yang menekan Kocok, dipotong dari hadiah tiap putaran",
    catatan: "Bukan uang sungguhan. Angka diambil dari saldo token setiap dompet di testnet sebelum dan sesudah uji, sesudah semua anggota menarik.",
    saldo: (awal: string, akhir: string) => `Saldo dompet ${awal} jadi ${akhir}`,
  },

  risiko: {
    label: "Terus terang",
    judul: "Yang belum bisa kami jamin",
    lead: "Kocok melindungi dari bendahara yang kabur dan anggota yang berhenti setor. Ada beberapa hal yang masih di luar jangkauan.",
    kartu: [
      {
        judul: "Undian cadangan",
        teks: "Kalau tidak ada yang membuka amplop, undian memakai cara cadangan yang hasilnya bisa diketahui atau diatur sebelum kocok. Cukup satu orang membuka amplop supaya undian tidak memakai cara cadangan.",
      },
      {
        judul: "Pembuka amplop terakhir",
        teks: "Anggota yang membuka amplop paling akhir bisa memilih siapa orang lain yang menang, tapi tidak bisa memenangkan dirinya atau mengambil uang. Siapa yang menahan amplop terlihat oleh semua anggota.",
      },
      {
        judul: "Dompet ganda",
        teks: "Kontrak tidak bisa tahu kalau dua dompet milik orang yang sama. Orang yang memegang dua dompet di satu grup bisa mengarahkan undian ke salah satu dompetnya, jadi ajak orang yang kamu kenal.",
      },
      {
        judul: "Token QUSDC",
        teks: "Setoran memakai token QUSDC. Kami sudah memeriksa kontrak QUSDC langsung di chain: pengelolanya satu dompet biasa, dan dompet itu bisa memberi izin membakar token dari alamat mana pun, termasuk saldo di kontrak Kocok. Karena itu di mainnet kami mulai dengan jumlah kecil.",
      },
    ],
  },

  tanya: {
    label: "Tanya jawab",
    judul: "Yang sering ditanyakan",
    tidakSetor: "Kalau ada anggota yang tidak bisa setor?",
    /** Diikuti kalimat aturan denda antrean yang sama dengan aplikasi (kamus buku.aturanDenda). */
    tidakSetorAwal: "Setorannya diambil dari jaminannya, jadi putaran tetap jalan.",
    lain: [
      { tanya: "Siapa yang memegang uangnya?", jawab: "Kontrak di blockchain QIE, bukan ketua atau orang mana pun. Setiap anggota menarik uangnya sendiri dari dompetnya." },
      {
        tanya: "Bisakah pemenang kabur setelah dapat giliran?",
        jawab: "Sebagian uang pemenang ditahan untuk menutup setoran yang belum ia bayar. Dengan jaminan 100%, tidak ada yang bisa membawa uang orang lain. Sisanya kembali ke dia saat arisan selesai.",
      },
      {
        tanya: "Berapa biayanya?",
        jawab: "Upah kocok paling besar 2% dari uang terkumpul setiap putaran, ditentukan ketua saat membuat grup. Upah ini dibayarkan ke yang menekan Kocok, biasanya bot Kocok.",
      },
    ],
  },

  ajakan: {
    judul: "Mulai arisan yang tidak bergantung pada satu orang",
    teks: "Buat grup, kirim tautan ke anggota lewat WhatsApp, dan arisan mulai begitu grup penuh.",
  },

  kaki: {
    teks: "Arisan on-chain di jaringan QIE. Dibuat untuk QIE Hackathon 3.0.",
    tautan: { cara: "Cara kerja", bukti: "Bukti uji", risiko: "Risiko", kode: "Kode sumber" },
  },
};

export type KamusLanding = typeof landingId;

// Kamus bahasa Indonesia, bahasa bawaan Kocok. Tipe kamus (Kamus) diambil dari objek ini, jadi kamus bahasa lain
// yang kurang satu kunci, atau punya kunci yang tidak ada di sini, membuat pemeriksaan tipe gagal (npm run build
// menjalankan tsc -p tsconfig.kamus.json lebih dulu).
//
// Aturan isi:
// - Kalimat yang memuat angka, nama, atau jumlah adalah fungsi. Angka dan jumlah uang masuk sudah diformat
//   (logika/format.ts), jadi kamus tidak mengenal bigint dan tidak meng-import apa pun. Bot Telegram ikut memakai
//   bagian kalimat, buku, dan masukan lewat file logika.
// - Tanda hubung biasa "-", tidak pernah em dash.
// - Teks yang ikut ditandatangani (amplop di logika/amplop.ts, pesan tautan Telegram di chain/aksi.ts) bukan bagian
//   kamus: isinya harus tetap sama di semua bahasa.

/** "a", "a dan b", "a, b, dan c". */
const daftar = (xs: string[]) => (xs.length <= 2 ? xs.join(" dan ") : `${xs.slice(0, -1).join(", ")}, dan ${xs.at(-1)}`);
const hurufBesar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const id = {
  kode: "id",
  pilihBahasa: "Bahasa",
  daftar,

  angka: { ribuan: ".", desimal: "," },

  waktu: {
    lokal: "id-ID",
    pemisahJam: ".",
    hari: (n: number) => `${n} hari`,
    jam: (n: number) => `${n} jam`,
    menit: (n: number) => `${n} menit`,
    kurangSemenit: "kurang dari 1 menit",
    lagi: (d: string) => `${d} lagi`,
    sudahLewat: "sudah lewat",
    /** "Sabtu 14.00 WIT". `zona` = WIB, WITA, WIT, atau "UTC+X" (format.ts labelZona). */
    pendek: (hari: string, jam: string, zona: string) => `${hari} ${jam} ${zona}`,
    /** "Sabtu 14 November, pukul 14.00 WIT" */
    panjang: (hari: string, tanggal: string, bulan: string, jam: string, zona: string) => `${hari} ${tanggal} ${bulan}, pukul ${jam} ${zona}`,
  },

  masukan: {
    kosong: "Isi angkanya dulu.",
    minus: "Angka tidak boleh minus.",
    bulatTanpaDesimal: "Tulis angka bulat, tanpa koma.",
    maksDesimal: (d: number) => `Paling banyak ${d} angka di belakang koma.`,
    bulatTanpaPemisah: "Tulis angka bulat, tanpa titik atau koma.",
    pakaiDesimal: (benar: string) => `Tulis ${benar} untuk desimal. Titik hanya untuk ribuan, misalnya 1.000.`,
    salah: "Angka belum benar. Pakai titik untuk ribuan dan koma untuk desimal, misalnya 1.000 atau 100,5.",
    durasi: "Tulis angka dan satuannya: menit, jam, atau hari. Misalnya 2 hari atau 30 menit.",
    tanpaSatuan: (a: string) => `Satuannya menit, jam, atau hari? Tulis misalnya ${a} jam atau ${a} hari.`,
    /** Satuan lama waktu yang diterima kolom "Lainnya", huruf kecil. */
    satuan: { menit: ["menit", "mnt", "m"], jam: ["jam", "j"], hari: ["hari"] },
    /** Satuan yang ditulis saat isian dipindah dari bahasa lain. */
    tulisSatuan: { menit: (_n: string) => "menit", jam: (_n: string) => "jam", hari: (_n: string) => "hari" },
  },

  galat: {
    kontrak: {
      AlreadyJoined: "Kamu sudah bergabung di grup ini.",
      AlreadyPaid: "Kamu sudah setor untuk putaran ini.",
      AlreadyRevealed: "Amplopmu untuk putaran ini sudah dibuka.",
      BadReveal: "Amplop tidak cocok dengan yang kamu serahkan saat setor. Tidak ada yang dikirim.",
      CollateralTooLow: "Jaminan kurang dari batas grup.",
      GroupFull: "Grup sudah penuh.",
      InvalidParams: "Pengaturan grup tidak sesuai aturan kontrak. Periksa lagi isian di atas.",
      MemberExpelled: "Kamu sudah dikeluarkan dari grup ini karena antrean penuh.",
      MissingCommitment: "Amplop belum disiapkan. Ulangi setor dari aplikasi.",
      NotCandidate: "Kamu tidak sedang ikut undian putaran ini, jadi tidak ada amplop yang perlu dibuka.",
      NotMember: "Kamu bukan anggota grup ini.",
      NothingToWithdraw: "Tidak ada uang yang bisa ditarik.",
      ReentrancyGuardReentrantCall: "Transaksi ditolak kontrak demi keamanan. Coba lagi.",
      TooEarly: "Belum waktunya. Tunggu sampai fase berikutnya dimulai.",
      TooLate: "Waktunya sudah lewat untuk langkah ini.",
      TransferShortfall: "Token yang masuk ke kontrak kurang dari yang seharusnya. Token ini tidak bisa dipakai.",
      WrongStatus: "Langkah ini tidak bisa dilakukan pada keadaan grup sekarang.",
    },
    pindahGagal: (s: string) => `Pemindahan ${s} gagal. Periksa saldo dan izin ${s}-mu.`,
    dibatalkan: "Kamu membatalkan di dompet. Tidak ada yang dikirim.",
    saldoKurang: (s: string) => `Saldo ${s} kurang.`,
    izinKurang: (s: string) => `Izin ${s} untuk Kocok kurang. Ulangi langkah izin.`,
    biayaKurang: "Saldo QIE untuk biaya transaksi kurang.",
    jaringanLain: "Dompet berada di jaringan lain. Pindah ke jaringan QIE dulu.",
    jaringanBermasalah: "Jaringan sedang bermasalah. Coba lagi sebentar lagi.",
    gagal: (t: string) => `Transaksi gagal: ${t}`,
    pindahJaringan: (label: string) => `Pindahkan dompet ke ${label} dulu.`,
    dompetTanpaAlamat: "Dompet tidak memberikan alamat.",
    dompetBawaan: "Dompet di browser ini",
  },

  /** Judul langkah dan pesan transaksi (chain/aksi.ts). */
  langkah: {
    ujiDompet: "Kami meminta tanda tangan dua kali untuk memastikan dompetmu selalu membuat amplop yang sama, supaya amplop bisa dibuka lagi dari HP lain.",
    tidakStabil: "Dompet ini membuat tanda tangan yang berubah-ubah. Amplopmu hanya bisa dibuka dari HP ini.",
    tidakCocok: "Amplop tidak bisa dibuka dari perangkat ini. Buka dari HP atau aplikasi dompet yang dipakai saat setor. Tidak ada yang dikirim.",
    belumPasti: "Belum ada kepastian dari jaringan. Lihat transaksinya di explorer sebelum mencoba lagi.",
    dibatalkan: "Transaksi dibatalkan di dompet. Tidak ada uang yang berpindah lewat Kocok.",
    diganti: "Transaksi diganti dengan transaksi lain di dompet. Langkah ini belum terjadi.",
    gagalJaringan: "Transaksi gagal di jaringan. Uangmu tidak berpindah.",
    belumMulai: "Grup belum mulai, jadi belum ada amplop untuk putaran ini.",
    izinkan: (j: string) => `Izinkan Kocok mengambil ${j} (pas, tidak lebih)`,
    buatGrup: "Buat grup baru",
    nomorTidakTerbaca: "Grup dibuat, tapi nomornya tidak terbaca. Lihat di explorer.",
    gabung: (j: string) => `Gabung dan titipkan jaminan ${j}`,
    keluar: "Keluar dan ambil jaminan",
    tandaAmplop: "Tanda tangani amplop rahasiamu",
    tandaUji: (p: string) => `Tanda tangan uji. ${p}`,
    setor: (j: string, n: number) => `Setor ${j} untuk putaran ${n}`,
    tandaBuka: "Tanda tangani amplop untuk membukanya",
    mencocokkan: "Mencocokkan amplop",
    buka: "Buka amplop",
    kocok: "Kocok sekarang",
    tarikHadiah: "Tarik hadiah",
    tarikSisa: "Tarik semua sisa uang",
    tokenUjiTestnet: "Token uji hanya ada di testnet.",
    ambilToken: (j: string) => `Ambil ${j} token uji`,
    pesanTidakDikenal: "Pesan tidak dikenali. Salin seluruh pesan dari @kocok_arisan_bot, termasuk baris pertamanya.",
    alamatBeda: "Alamat di pesan berbeda dengan dompet yang tersambung. Sambungkan dompet yang alamatnya sama.",
    kedaluwarsa: "Pesan sudah kedaluwarsa. Kirim /tautkan lagi ke bot.",
    tandaTautan: "Tanda tangani pesan tautan Telegram",
  },

  /** Tombol aksi (logika/aturan.ts daftarAksi). `tombol` = label pendek supaya jumlah uang muat satu baris. */
  aksi: {
    bukaTidakWajib: {
      label: "Buka amplop (tidak wajib)",
      petunjuk: "Kamu satu-satunya yang belum dapat giliran.",
      akibat: "Dibuka atau tidak, kamu tetap dapat giliran putaran ini, tanpa denda.",
      penjelasan: "Kamu satu-satunya yang belum dapat giliran. Dibuka atau tidak, kamu tetap dapat giliran putaran ini, tanpa denda.",
    },
    buka: {
      label: "Buka amplop",
      petunjuk: "Tekan sekali, lalu setujui di dompet.",
      akibat: (batas: string, denda?: string) =>
        `Kalau belum dibuka sampai ${batas} sementara anggota lain membuka, kamu tidak ikut undian putaran ini` +
        (denda ? ` dan didenda ${denda}.` : "."),
      penjelasan: (denda?: string) =>
        denda
          ? `Kalau tidak dibuka sebelum batas sementara anggota lain membuka, kamu tidak ikut undian dan didenda ${denda}.`
          : "Kalau tidak dibuka sebelum batas sementara anggota lain membuka, kamu tidak ikut undian putaran ini.",
    },
    setor: {
      label: (j: string) => `Setor ${j}`,
      tombol: (_j: string): string | undefined => undefined,
      petunjuk: "Tekan, lalu setujui setiap langkah di dompet.",
      sampai: (batas: string) => `Kalau belum setor sampai ${batas}`,
      akibatAntre: (batas: string, akibat: string) => `Kalau belum setor sampai ${batas}, ${akibat}.`,
      kalauTidak: "Kalau tidak setor",
      penjelasanMenang: (kalimat: string) => `Kamu sudah dapat giliran. Setoranmu menjaga arisan tetap jalan. ${kalimat}`,
      penjelasanAntre: "Kamu sedang antre. Setor membuat utangmu tidak bertambah.",
      penjelasan: "Setoran masuk ke uang terkumpul putaran ini, dan amplopmu ikut undian.",
    },
    kocok: {
      label: "Kocok sekarang",
      petunjuk: "Waktu buka amplop sudah habis. Siapa pun boleh menekan tombol ini.",
      akibat: "Kamu membayar biaya kecil QIE dan menerima upah kocok dari grup.",
      penjelasan: "Waktu buka amplop sudah habis. Siapa pun boleh menekan tombol ini. Kamu membayar biaya kecil QIE dan menerima upah kocok dari grup.",
    },
    gabung: {
      label: (j: string) => `Gabung dengan jaminan ${j}`,
      tombol: (j: string) => `Gabung, titip ${j}`,
      petunjuk: (s: string) => `Ada 2 langkah di dompet: izinkan ${s}, lalu gabung.`,
      akibat: "Jaminan dititipkan ke kontrak, bukan ke ketua. Bisa diambil lagi selama grup belum penuh.",
      penjelasan: "Jaminan dititipkan ke kontrak, bukan ke ketua. Selama grup belum penuh, kamu bisa keluar dan mengambilnya lagi.",
    },
    keluar: {
      label: "Keluar dan ambil jaminan",
      petunjuk: "Bisa selama grup belum penuh.",
      akibat: "Kalau keluar, jaminanmu kembali utuh ke dompetmu.",
      penjelasan: "Bisa selama grup belum penuh. Kalau keluar, jaminanmu kembali utuh ke dompetmu.",
    },
    tarikHadiah: {
      label: (j: string) => `Tarik hadiah ${j}`,
      tombol: (_j: string): string | undefined => undefined,
      petunjuk: "Tekan, lalu setujui di dompet.",
    },
    tarikSisa: {
      label: (j: string) => `Tarik semua sisa uang ${j}`,
      tombol: (j: string) => `Tarik ${j}`,
      petunjuk: "Tekan, lalu setujui di dompet.",
      penjelasan: (akibat: string) => `Arisan sudah selesai. ${akibat}`,
    },
  },

  /** Pemeriksaan form buat grup (logika/aturan.ts periksaGrup, ringkasanGrup, kalimatLamaGrup). */
  periksa: {
    ukuran: "Jumlah anggota harus 3 sampai 20 orang.",
    setoran: "Setoran harus lebih dari 0.",
    jaminan: "Jaminan minimal harus sama dengan atau lebih besar dari setoran.",
    waktuSetor: (d: string) => `Waktu setor paling cepat ${d}.`,
    waktuBuka: (d: string) => `Waktu buka amplop paling cepat ${d}.`,
    fasePanjang: "Satu fase paling lama 90 hari.",
    fee: "Upah kocok paling besar 2%.",
    coverage: (n: number, min: string) => `Jaminan untuk pemenang dengan ${n} anggota harus antara ${min} dan 100%.`,
    setorPendek: "Waktu setor kurang dari 24 jam. Anggota yang hanya memegang HP sekali sehari bisa terlewat dan uang jaminannya terpakai.",
    bukaPendek: "Waktu buka amplop kurang dari 24 jam. Anggota yang terlewat tidak ikut undian putaran itu kalau anggota lain membuka amplopnya.",
    coverageRendah: (p: string) =>
      `Jaminan untuk pemenang ${p}: pemenang awal hanya menjamin ${p} sisa setorannya. ` +
      "Kalau ia kabur, anggota lain ikut menanggung kekurangannya sampai grup selesai.",
    lamaArisan: (d: string, n: number, lebih3Bulan: boolean) =>
      `Lama arisan sekitar ${d} (${n} putaran), dihitung sejak grup penuh. ` +
      "Bisa sedikit lebih lama, karena putaran berikutnya baru mulai saat ada yang menekan Kocok (biasanya bot Kocok) sesudah waktu buka amplop habis." +
      (lebih3Bulan ? " Itu lebih dari 3 bulan. Pastikan semua anggota sanggup setor selama itu." : ""),
    ringkasan: {
      putaran: (n: number) => `${n} anggota, ${n} putaran. Setiap putaran satu orang dapat giliran.`,
      setoran: (j: string) => `Setoran ${j} per putaran.`,
      jaminan: (j: string) => `Jaminan ${j} per anggota, dititipkan saat gabung.`,
      terkumpul: (pot: string, fee: string, upah: string) => `Kalau semua setor, uang terkumpul ${pot} per putaran, dipotong upah kocok ${fee} (${upah}).`,
      waktu: (setor: string, buka: string) => `Waktu setor ${setor}, lalu waktu buka amplop ${buka}, setiap putaran.`,
      coverage: (c: string) => `Jaminan untuk pemenang ${c} dari sisa setorannya.`,
    },
  },

  /** Angka uang anggota (logika/aturan.ts dan logika/uang.ts). */
  uang: {
    butuh: (butuh: string, saldo: string) => `Butuh ${butuh}, saldomu ${saldo}.`,
    saldoKurangUji: (rincian: string) => `Saldo kurang, ambil token uji dulu. ${rincian}`,
    saldoKurang: (simbol: string, rincian: string) => `Saldo ${simbol} kurang. ${rincian}`,
    setoranMasuk: (n: number) => `Setoranmu untuk putaran ${n} sudah masuk.`,
    langkahBerikutnya: (j: string, n: number, batas: string) =>
      `Langkah berikutnya: setor ${j} untuk putaran ${n} sebelum ${batas}. ` + "Pemenang tetap setor sampai arisan selesai.",
    bisaDitarik: (jumlah: string, keterangan?: string, ditarik?: string) =>
      `Bisa ditarik sekarang: ${jumlah}${keterangan ? ` (${keterangan})` : ""}${ditarik ? `. ${ditarik} sudah kamu tarik.` : ""}`,
    sudahDitarik: (j: string) => `${j} sudah kamu tarik.`,
    tertunda: (j: string, alasan: "utang" | "antre") =>
      `hadiah ${j} menunggu sampai arisan selesai karena ${alasan === "utang" ? "kamu masih berutang" : "kamu sedang antre"}`,
    hurufBesar,
    pengumuman: {
      terkumpul: (n: number) => `Uang terkumpul putaran ${n}`,
      upah: "Upah kocok",
      ditahan: "Uang ditahan",
      hadiah: "Hadiah putaran ini",
    },
    /** Satu baris riwayat pengganti kartu Selamat. Jumlah yang sudah ditarik cukup disebut sekali, di Uangku. */
    selamatRingkas: (n: number) => `Putaran ${n}: kamu dapat giliran.`,
    potonganRingkas: (n: number) => `Putaran ${n}: setoranmu diambil otomatis saat kocok.`,
    potonganKosongRingkas: (n: number, pernahMenang: boolean) =>
      `Putaran ${n}: tidak ada ${pernahMenang ? "uang ditahan atau jaminan" : "jaminan"} yang bisa diambil saat kocok.`,
  },

  /** Status anggota di daftar (logika/tampilan.ts statusAnggota). */
  status: {
    dikeluarkan: "Dikeluarkan",
    sudahGabung: "Sudah gabung",
    giliran: (n: number) => ` (giliran putaran ${n})`,
    sudahSetor: (giliran: string) => `Sudah setor${giliran}`,
    antreBelumSetor: "Antre, belum setor",
    belumSetor: (giliran: string) => `Belum setor${giliran}`,
    sudahDapat: (n: number) => `Sudah dapat giliran (putaran ${n})`,
    selesai: "Selesai",
    menangAntrean: "Dapat giliran putaran ini lewat antrean",
    antreLaluMenang: "Masuk antrean saat kocok, lalu dapat giliran putaran ini",
    masukAntrean: "Masuk antrean saat kocok (jaminan tidak cukup)",
    keluarSaatKocok: "Dikeluarkan saat kocok (antrean penuh)",
    ikutCadangan: "Ikut undian cadangan",
    antre: "Antre",
    sudahBuka: "Sudah buka",
    belumBukaTidakWajib: "Belum buka (tidak wajib)",
    belumBuka: "Belum buka",
    tidakSetorBuka: "Tidak setor, setoran diambil dari jaminan saat kocok",
    antreSiap: "Antre, belum dapat giliran putaran ini",
    ikutUndian: "Ikut undian",
    tidakIkut: "Tidak ikut undian",
    sudahBukaJudul: (sudah: number, total: number) => `${sudah} dari ${total} sudah buka`,
    calonTunggal: (nama: string | undefined, putaran?: number) => {
      const giliran = putaran ? `giliran putaran ${putaran}` : "giliran ini";
      return nama ? `${nama} satu-satunya calon, jadi ${giliran} pasti miliknya.` : `Kamu satu-satunya calon, jadi ${giliran} pasti milikmu.`;
    },
    tanpaUndian: (putaran: number, nama: string | undefined | null) => {
      const awal = "Tidak ada undian di putaran ini.";
      if (nama === null) return awal;
      return `${awal} Giliran putaran ${putaran} ${nama === undefined ? "milikmu" : `milik ${nama}`} lewat antrean.`;
    },
  },

  /** Peringatan untuk anggota yang tidak setor, sebelum kocok (logika/tampilan.ts peringatanBelumSetor). */
  belumSetor: {
    dariDitahan: "uang ditahanmu",
    namaDitahan: "uang ditahan",
    dariJaminan: "jaminanmu",
    namaJaminan: "jaminan",
    sisa: (j: string) => `(sisa ${j})`,
    sisaBanyak: (bagian: [string, string][]) => `(sisa ${bagian.map(([n, j]) => `${n} ${j}`).join(", ")})`,
    bagianAmbil: (j: string, dari: string) => `${j} dari ${dari}`,
    gabungAmbil: (xs: string[]) => xs.join(" dan "),
    ambilKurang: (c: string, rincian: string, sisa: string) => `dari setoran ${c} akan diambil ${rincian} ${sisa}`,
    ambilSatu: (c: string, dari: string, sisa: string) => `setoran ${c} akan diambil dari ${dari} ${sisa}`,
    ambilBanyak: (c: string, rincian: string, sisa: string) => `setoran ${c} akan diambil ${rincian} ${sisa}`,
    menangHabis: (n: number, c: string) =>
      `Kamu tidak setor di putaran ${n}. Saat kocok, setoran ${c} menjadi utangmu, karena uang ditahan dan jaminanmu sudah habis.`,
    menang: (n: number, ambil: string, kurang?: string) =>
      `Kamu tidak setor di putaran ${n}. Saat kocok, ${ambil}${kurang ? `, dan kurangnya ${kurang} menjadi utangmu.` : "."}`,
    antreMenang: (n: number, ambil?: string, kurang?: string, denda?: string) =>
      `Kamu sedang antre dan tidak setor di putaran ${n}. Saat kocok, kamu tetap dapat giliran putaran ini lewat antrean` +
      (ambil ? `, ${ambil}` : "") +
      (kurang ? `, tetapi kurangnya setoran ${kurang} membuat uang yang kamu terima lebih kecil` : "") +
      (denda ? `, dan denda antrean bertambah ${denda}` : "") +
      ".",
    antreHabis: (n: number, akibat: string) => `Kamu sedang antre dan tidak setor di putaran ${n}. Saat kocok, ${akibat}.`,
    antre: (n: number, ambil: string, kurang?: string, denda?: string) =>
      `Kamu sedang antre dan tidak setor di putaran ${n}. Saat kocok, ${ambil}` +
      (kurang ? `, kurangnya ${kurang} menjadi utangmu,` : ",") +
      (denda ? ` dan denda antrean bertambah ${denda}` : " tanpa tambahan utang") +
      ".",
    keluar: (n: number, hangus?: string) =>
      `Kamu tidak setor di putaran ${n} dan jaminanmu tidak cukup, sementara antrean sudah penuh. Saat kocok, kamu dikeluarkan dari grup` +
      (hangus ? ` dan sisa jaminanmu ${hangus} masuk ke uang terkumpul putaran ini.` : "."),
    antreLaluMenang: (n: number, habis: boolean, ambil: string | undefined, kurang: string, denda: string) =>
      `Kamu tidak setor di putaran ${n} dan jaminanmu ${habis ? "sudah habis" : "tidak cukup"}. Saat kocok, ` +
      (ambil ? `${ambil}, ` : "") +
      `kamu masuk antrean, lalu tetap dapat giliran putaran ini karena tidak ada calon lain. Kurangnya setoran ${kurang} ` +
      `membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean ${denda} untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.`,
    masukAntre: (n: number, habis: boolean, ambil: string | undefined, kurang: string, c: string, denda: string) =>
      `Kamu tidak setor di putaran ${n} dan jaminanmu ${habis ? "sudah habis" : "tidak cukup"}. Saat kocok, ` +
      (ambil ? `${ambil}, kurangnya ${kurang} menjadi utangmu` : `setoran ${c} menjadi utangmu`) +
      `, dan kamu pindah ke antrean terakhir. Kamu tetap dapat giliran paling akhir, dengan denda antrean ${denda} untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan.`,
    akhir: (ambil: string, dicatat: string) => ` Saat kocok, ${ambil}. ${dicatat}`,
    calonTunggal: (n: number, ambil: string) =>
      `Kamu tidak setor di putaran ${n}. Saat kocok, ${ambil}. Kamu tetap dapat giliran putaran ini karena kamu satu-satunya calon.`,
    sudahAdaBuka: (n: number, akhir: string) => `Kamu tidak setor di putaran ${n}, jadi tidak ikut undian.${akhir}`,
    faseBuka: (n: number, akhir: string) => `Kamu tidak setor di putaran ${n}, jadi tidak ikut undian, kecuali sampai batas tidak ada yang membuka amplop.${akhir}`,
    cadangan: (n: number, akhir: string) => `Kamu tidak setor di putaran ${n}, tetapi tidak ada yang membuka amplop, jadi kamu tetap ikut undian cadangan.${akhir}`,
  },

  /** Kalimat uang bersama aplikasi dan bot (logika/kalimat.ts). Bagian yang diawali huruf kecil disambung ke kalimat lain. */
  kalimat: {
    sambung: (awal: string, teks: string) => `${awal}, ${teks}`,
    sambungJadi: (awal: string, teks: string) => `${awal}, jadi ${teks}`,
    antreUmum: "kamu pindah ke antrean terakhir (atau dikeluarkan kalau antrean sudah penuh)",
    antrePenuhSisa: "dan antrean sudah penuh, jadi kamu dikeluarkan dari grup dan sisa jaminanmu masuk ke uang terkumpul putaran ini",
    antrePenuh: "kamu dikeluarkan dari grup karena antrean sudah penuh",
    antreSatu: (denda: string) =>
      "kamu masuk antrean, tetapi tetap dapat giliran putaran ini karena kamu satu-satunya yang belum " +
      `dapat giliran. Kurangnya setoran membuat uang terkumpul putaran ini lebih kecil, dan ada denda antrean ${denda} untuk ` +
      "setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan",
    antreBiasa: (denda: string) =>
      "kamu pindah ke antrean terakhir: tetap dapat giliran paling akhir, tetapi kekurangan setoran " +
      `menjadi utang dan ada denda antrean ${denda} untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan`,
    dariDitahan: "setoran diambil dari uangmu yang ditahan",
    utangSemua: "seluruh setoran jadi utangmu, dipotong dari hadiahmu",
    dariDitahanJaminan: "setoran diambil dari uangmu yang ditahan, kurangnya dari jaminanmu",
    dariJaminan: "setoran diambil dari jaminanmu",
    kurangJadiUtang: (dari: string) => `${dari}, dan kekurangannya jadi utangmu`,
    tidakCukup: (dari: string) => `${dari}, tapi tidak cukup`,
    jaminanHabis: "Jaminanmu sudah habis. ",
    tidakSetor: (awal: string, syarat: string, sumber: string) => `${awal}${syarat}, ${sumber}.`,
    tarikHadiahDitahan: "Uang giliranmu pindah ke dompetmu. Bagian yang ditahan tetap menjamin setoranmu berikutnya.",
    tarikHadiah: "Uang giliranmu pindah ke dompetmu.",
    sisaJaminan: "jaminan",
    sisaDitahan: "uang yang ditahan",
    sisaHadiah: "hadiah yang belum ditarik",
    pindahKeDompet: (daftarUang: string) => `${hurufBesar(daftarUang)} pindah ke dompetmu.`,
    pesertaCadangan: "Yang ikut: semua yang belum dapat giliran dan tidak antre, termasuk yang tidak setor tapi setorannya tertutup jaminan.",
    cadanganLemah: "Cara cadangan lebih lemah: hasilnya bisa diketahui atau diatur sebelum kocok.",
    undianCadangan: (peserta: string, lemah: string) => `Tidak ada yang membuka amplop. Undian memakai cara cadangan. ${peserta} ${lemah}`,
    belumAdaYangBuka: (batas: string, bisaBuka: boolean, lemah: string) => {
      const cadangan = `Kalau sampai batas tidak ada yang membuka, undian memakai cara cadangan. ${lemah}`;
      return bisaBuka
        ? `Belum ada satu pun yang membuka amplop. Buka amplopmu sebelum ${batas} supaya undian tidak memakai cara cadangan. ${cadangan}`
        : `Belum ada satu pun yang membuka amplop. ${cadangan} Cukup satu orang membuka amplop supaya undian tidak memakai cara cadangan.`;
    },
    cadanganBelumBuka: (peserta: string, lemah: string) =>
      `Kalau sampai batas tidak ada yang membuka amplop, undian memakai cara cadangan. ${peserta} ${lemah} ` +
      "Cukup satu orang membuka amplop supaya undian tidak memakai cara cadangan.",
    potonganPendek: (n: number, diambil: boolean, pernahMenang: boolean) =>
      (diambil
        ? `Kamu belum setor di putaran ${n}, jadi setoranmu diambil otomatis saat kocok.`
        : `Kamu belum setor di putaran ${n}, dan tidak ada ${pernahMenang ? "uang ditahan atau jaminan" : "jaminan"} yang bisa diambil saat kocok.`) +
      ' Rinciannya di bagian "Setoran yang diambil otomatis".',
    potonganDariDitahan: "dari uangmu yang ditahan",
    potonganDariJaminan: "dari jaminanmu",
    potonganSetoran: (j: string) => `setoran ${j}`,
    potonganKurangnya: (j: string) => `kurangnya ${j}`,
    potonganMenang: (apa: string) => `Karena kamu pemenang putaran ini, ${apa} tidak menjadi utang, tetapi uang yang kamu terima berkurang sebesar itu.`,
    potonganUtang: (apa: string) => `${hurufBesar(apa)} menjadi utangmu, dipotong dari hadiahmu.`,
    potonganHabis: (n: number, pernahMenang: boolean, akibat: string) =>
      `kamu belum setor di putaran ${n}, dan ${pernahMenang ? "jaminan serta uang ditahanmu" : "jaminanmu"} sudah habis. ` + akibat,
    potonganSatu: (n: number, c: string, dari: string) => `kamu belum setor di putaran ${n}, jadi setoran ${c} diambil ${dari}.`,
    potonganBagian: (j: string, dari: string) => `${j} ${dari}`,
    potonganGabung: (xs: string[]) => xs.join(" dan "),
    potonganLunas: (n: number, c: string, rincian: string) => `kamu belum setor di putaran ${n}, jadi setoran ${c} diambil ${rincian}.`,
    potonganKurang: (n: number, c: string, rincian: string, akibat: string) =>
      `kamu belum setor di putaran ${n}, jadi dari setoran ${c} diambil ${rincian}. ` + akibat,
    potonganSisa: (jaminan: string, ditahan?: string) => ` Sisa jaminanmu sekarang ${jaminan}${ditahan ? `, uang ditahan ${ditahan}` : ""}.`,
    tidakMembuka: (nama: string[]) => `Tidak membuka amplop: ${daftar(nama)}.`,
  },

  /** Buku besar, denda antrean, dan pelunasan saat arisan selesai (logika/bukubesar.ts). */
  buku: {
    rincian: {
      jaminan: "jaminan",
      ditahan: "uang ditahan",
      hadiah: "hadiah",
      sisaTerkumpul: "bagian sisa uang terkumpul",
      piutang: "pelunasan piutang",
      bagianDenda: "bagian denda antrean",
      utang: "pelunasan utang",
      denda: "denda antrean",
    },
    dikurangi: (tambah: string, kurang: string) => `${tambah}, dikurangi ${kurang}`,
    aturanDenda:
      "Kalau jaminan seorang anggota habis, ia pindah ke antrean dan dapat giliran paling akhir. Saat arisan selesai, ia " +
      "membayar denda 10% setoran untuk setiap putaran yang tidak ia setor, termasuk yang ditutup jaminan dan putaran " +
      "gilirannya sendiri. Denda diberikan ke anggota yang menanggung kekurangan setorannya.",
    sepuluhPersen: (j: string) => `10% setoran (${j})`,
    dicatatHabis: (sesudahKocok: boolean, denda: string) =>
      `${sesudahKocok ? "Jaminanmu sudah habis." : "Sesudah itu jaminanmu habis."} Kalau putaran berikutnya tidak setor, ` +
      `kamu masuk antrean, dan setiap putaran yang tidak kamu setor, termasuk putaran ini, didenda ${denda} saat arisan selesai.`,
    dicatat: (denda: string) =>
      "Putaran ini dicatat. Kalau nanti jaminanmu habis dan kamu masuk antrean, setiap putaran yang tidak kamu setor, " +
      `termasuk putaran ini, didenda ${denda} saat arisan selesai.`,
    tidakSetorAntre: (setoran: string, denda: string) => `utangmu bertambah ${setoran} dan denda antrean bertambah ${denda}`,
    dendaAntre: (n: number, j: string) =>
      "Saat arisan selesai, kamu membayar denda antrean 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan " +
      `(sejauh ini ${n} kali, ${j}). ` +
      "Denda itu dibagikan kepada anggota yang menanggung kekurangan setoranmu.",
    dendaBayar: (j: string, n: number, terbatas: boolean, cara: "piutang" | "rata" | "tidak-ada", kepada: string[], banyakPembayar: boolean) =>
      `Denda antrean ${j} dipotong dari uangmu: 10% setoran untuk setiap putaran yang tidak kamu setor, termasuk yang ditutup jaminan ` +
      `(${n} kali${terbatas ? ", dipotong sebatas sisa uangmu" : ""}). ` +
      (cara === "piutang"
        ? `Denda itu dibagikan kepada ${daftar(kepada)}, yang menanggung kekurangan setoran${banyakPembayar ? " anggota yang antre" : "mu"}.`
        : `Denda itu dibagi rata kepada ${daftar(kepada)}, anggota yang tidak antre.`),
    dendaTerima: (j: string, dari: string[], cara: "piutang" | "rata" | "tidak-ada") =>
      `Kamu menerima bagian denda antrean ${j} dari ${daftar(dari)}, ` +
      (cara === "piutang" ? `karena kamu menanggung kekurangan setoran${dari.length > 1 ? " mereka" : "nya"}.` : "dibagi rata ke anggota yang tidak antre."),
  },

  situs: {
    penting: (situs: string | undefined) =>
      situs
        ? `Tanda tangani "Amplop Kocok" hanya di ${situs}. Siapa pun yang memegang tanda tangan itu tahu isi amplopmu.`
        : `Tanda tangani "Amplop Kocok" hanya di aplikasi Kocok resmi. Siapa pun yang memegang tanda tangan itu tahu isi amplopmu.`,
  },

  /** Teks layar aplikasi (src/ui/). */
  ui: {
    menunggu: "Menunggu...",
    sambungDompet: "Sambung dompet",
    simpan: "Simpan",
    batal: "Batal",
    kamu: "Kamu",
    tekanSekali: "Tekan sekali, lalu setujui di dompet.",
    kirimWa: "Kirim lewat WhatsApp",
    salinUndangan: "Salin tautan undangan",
    grup: (id: string) => `Grup ${id}`,
    /** Label tab kotak pemberitahuan. Kuncinya nama tingkat di komponen.tsx. */
    info: { Perhatian: "Perhatian", Penting: "Penting", Beres: "Beres" },
    komponen: {
      perluPerhatian: "Perlu perhatian: ",
      kembali: "Kembali ke beranda",
      keadaan: {
        "menunggu-dompet": "Menunggu persetujuan di dompet",
        terkirim: "Terkirim, menunggu blok",
        berhasil: "Berhasil",
        dibatalkan: "Dibatalkan",
        gagal: "Gagal",
      },
      namaAksi: {
        gabung: "gabung",
        keluar: "keluar",
        setor: "setor",
        buka: "buka amplop",
        kocok: "kocok",
        "tarik-hadiah": "tarik hadiah",
        "tarik-sisa": "tarik sisa uang",
      } as Record<string, string>,
      terakhir: (nama: string, hasil: "gagal" | "berhasil" | "belum") =>
        `Terakhir: ${nama} ${hasil === "gagal" ? "gagal" : hasil === "berhasil" ? "berhasil" : "belum selesai"}.`,
      lihatBukti: "Lihat bukti",
      langkahKe: (a: number, b: number) => `Langkah ${a} dari ${b}: `,
      lanjutTidakStabil: "Kalau lanjut, jangan hapus data browser di HP ini sampai amplop putaran ini dibuka.",
      lanjutHpIni: "Lanjut, buka amplop hanya dari HP ini",
      cobaLagi: "Coba lagi",
      kodePanjang: (label: string) => ` Dompet akan menampilkan kode panjang. Itu normal. Pastikan jaringannya ${label}.`,
      bukanResmi: "Ini bukan situs resmi Kocok.",
      situsResmi: (s: string) => ` Situs resmi: ${s}. Jangan menandatangani apa pun di sini.`,
      penting: "Penting:",
      tanpaDompet: "Browser ini belum punya dompet.",
      tanpaDompetBuka: " Buka halaman yang sama dari aplikasi dompet di HP-mu:",
      tanpaDompetLangkah: [
        '1. Tekan "Salin link" di bawah.',
        "2. Buka aplikasi dompetmu, misalnya MetaMask atau OKX Wallet.",
        "3. Masuk ke menu Browser (di OKX namanya Discover), lalu tempel link di kolom alamat.",
      ],
      linkDisalin: "Link sudah disalin",
      salinLink: "Salin link",
      laptop: "Di laptop, pasang ekstensi dompet seperti Rabby, lalu muat ulang halaman ini.",
      pilihDompet: "Pilih dompet",
      namaPanggilan: "Nama panggilan",
      ubahNama: "ubah nama",
      beriNama: "beri nama",
      namaKembar: (alamat: string[]) => `! Nama ini juga dipakai untuk ${alamat.join(", ")}`,
      /** Dekat tombol yang meminta tanda tangan amplop atau tautan Telegram: pesan di dompet sengaja tetap Indonesia
       *  (isinya ikut ditandatangani). Kosong di kamus Indonesia. */
      pesanDompetIndonesia: "",
    },
    beranda: {
      fase: {
        "menunggu-anggota": "Menunggu anggota",
        setor: "Waktu setor",
        buka: "Waktu buka amplop",
        "siap-dikocok": "Menunggu kocok",
        selesai: "Selesai",
      },
      singkat: {
        buka: "! Buka amplop",
        setor: "! Belum setor",
        kocok: "Siap dikocok",
        "tarik-hadiah": "Hadiah bisa ditarik",
        "tarik-sisa": "Tarik sisa uang",
        gabung: "Bisa gabung",
        keluar: "Menunggu anggota",
      },
      tagline: "Arisan yang uangnya tidak bisa dibawa kabur",
      amplopBelum: "Amplopmu belum dibuka",
      grupPutaran: (id: string, n: number) => `Grup ${id}, putaran ${n}`,
      sambungPetunjuk: "Sambungkan dompet untuk melihat grupmu, setor, dan buka amplop.",
      bukaGrup: "Buka grup",
      bukaGrupSub: "Buka tautan undangan dari ketua, atau tulis nomor grupnya di sini.",
      nomorGrup: "Nomor grup",
      buka: "Buka",
      grupku: "Grupku",
      dompet: (a: string) => `Dompet ${a}`,
      mencari: (p: number) => `Mencari grupmu... ${p}%`,
      belumAda: "Belum ada grup. Minta tautan undangan dari ketua arisan.",
      lihat: "Lihat",
      buatGrup: "Buat grup baru",
      untukKetua: "Untuk ketua arisan",
      telegram: "Pengingat lewat Telegram",
      telegramSub: "Tautkan dompetmu ke @kocok_arisan_bot",
      tokenUji: "Token uji",
      tokenUjiSub: "Hanya untuk uji coba, tidak bernilai",
    },
    buat: {
      lainnya: "Lainnya, misal 2 hari",
      lainnyaLabel: "Lama waktu lainnya, dengan satuan menit, jam, atau hari",
      lainnyaBantuan: "Lainnya: tulis angka dan satuan, misalnya 2 hari, 1 jam, atau 30 menit.",
      sudahDibuat: "Grup sudah dibuat",
      nomorGrup: (id: string) => `Nomor grup ${id}`,
      siap: (nama: string) => `${nama} siap`,
      kirimKeAnggota: (n: number) => `Kirim tautan ini ke anggota. Arisan mulai begitu ${n} orang sudah gabung.`,
      ketuaGabung: "Ketua juga harus gabung sendiri lewat tautan ini kalau ikut arisan.",
      ajakWa: (id: string, url: string) => `Ayo ikut arisan Kocok grup ${id}: ${url}`,
      bukaGrup: (id: string) => `Buka grup ${id}`,
      judul: "Buat grup baru",
      sub: "Untuk ketua arisan",
      nama: "Nama grup (boleh kosong)",
      namaContoh: "Misalnya Arisan Papalele Tual",
      namaBantuan: "Hanya disimpan di HP ini, tidak dikirim ke jaringan. Anggota bisa memberi nama sendiri di HP masing-masing.",
      ukuran: "Jumlah anggota",
      ukuranBantuan: "3 sampai 20 orang. Jumlah putaran sama dengan jumlah anggota.",
      setoran: (s: string) => `Setoran per putaran (${s})`,
      setoranBantuan: "Titik untuk ribuan, koma untuk desimal. Contoh: 1.000 atau 100,5.",
      jaminan: (s: string) => `Jaminan minimal (${s})`,
      samaSetoran: (j?: string) => (j === undefined ? "Sama dengan setoran" : `Sama dengan setoran (${j})`),
      jaminanBantuan: "Dititipkan setiap anggota saat gabung. Menutup setoran yang terlewat. Paling sedikit sama dengan setoran.",
      waktuSetor: "Lama waktu setor",
      waktuBuka: "Lama waktu buka amplop",
      palingCepat: (d: string) => `Paling cepat ${d}.`,
      upah: "Upah kocok (%)",
      upahBantuan: "Diambil dari uang terkumpul setiap putaran untuk yang menekan Kocok (biasanya bot Kocok). Paling besar 2%, misalnya 0,5.",
      jaminanPemenang: "Jaminan pemenang:",
      palingAman: " (paling aman)",
      belumBenar: "angkanya belum benar",
      lanjutan: "Mode lanjutan: jaminan pemenang kurang dari 100%",
      coverage: "Jaminan untuk pemenang (%)",
      coverageBantuan:
        "Bawaan 100%: setelah dapat giliran, sisa setoran pemenang dijamin penuh, jadi tidak ada yang bisa kabur membawa uang orang lain. " +
        "Di bawah 100%, pemenang awal mendapat uang lebih banyak di depan, tapi kalau ia berhenti setor, anggota lain ikut menanggung kekurangannya sampai grup selesai.",
      coverageMin: (n: string, min: string) => `Paling rendah untuk ${n} orang: ${min}.`,
      adaSalah: "Ada angka yang belum benar. Lihat tanda ! di atas.",
      ringkasan: "Ringkasan grup",
      periksa: "Periksa sekali lagi",
      tidakBisaDiubah: "Aturan tidak bisa diubah setelah grup dibuat.",
      sambungUntukBuat: "Sambungkan dompet untuk membuat grup.",
      tombol: "Buat grup",
      tombolSambung: "Sambung dompet lalu buat grup",
      tanpaUang: "Membuat grup tidak memindahkan uang. Uang baru dititipkan saat anggota gabung.",
    },
    detail: {
      menungguAnggota: "Menunggu anggota",
      sudahGabung: (a: number, b: number) => `${a} dari ${b} orang sudah gabung. Arisan mulai begitu grup penuh.`,
      selesai: "Arisan selesai",
      selesaiSub: "Semua anggota sudah dapat giliran. Tarik sisa uangmu kapan saja.",
      waktunyaKocok: "Waktunya kocok",
      bukaHabis: (w: string) => `Waktu buka amplop habis ${w}.`,
      tinggal: (d: string) => `Tinggal ${d}`,
      sampai: (setor: boolean, w: string) => `${setor ? "untuk setor" : "untuk buka amplop"}, sampai ${w}`,
      jaminan: "Jaminan",
      ditahan: "Uang ditahan",
      utang: "Utang ke anggota lain",
      piutang: "Piutang dari anggota lain",
      uangku: "Uangku di grup ini",
      potongan: "Setoran yang diambil otomatis",
      antreSejak: (n: number) => `Kamu sedang antre sejak putaran ${n}.`,
      antreSejakLanjut: " Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu.",
      /** Judul kartu Selamat: awal kalimat, lalu "putaran N!" yang tidak boleh patah. */
      selamat: "Selamat, kamu dapat giliran ",
      selamatPutaran: (n: number) => `putaran ${n}!`,
      pemenang: "Pemenang ",
      pemenangPutaran: (n: number) => `putaran ${n}`,
      ditahanDipakai: "Uang ditahan dipakai kalau kamu tidak setor di putaran berikutnya. Sisanya kembali ke dompetmu saat arisan selesai.",
      diundiCadangan: (lemah: string) => `Putaran ini diundi dengan cara cadangan karena tidak ada yang membuka amplop. ${lemah}`,
      namaGrup: "Nama grup",
      namaGrupHp: "Nama grup di HP ini",
      belumDiberiNama: (id: string) => `Belum diberi nama (grup ${id})`,
      ubah: "Ubah",
      beriNama: "Beri nama",
      tidakAda: (id: string) => `Grup nomor ${id} tidak ada. Periksa lagi nomornya.`,
      memuat: "Memuat data grup dari jaringan...",
      judulGrup: (id: string) => `Arisan grup ${id}`,
      ajak: (nama: string | undefined, id: string, url: string) => `Ayo ikut arisan Kocok ${nama ? `"${nama}" ` : ""}(grup ${id}): ${url}`,
      subBelumMulai: (id: string) => `Grup ${id}, belum mulai`,
      subSelesai: (id: string) => `Grup ${id}, selesai`,
      subPutaran: (id: string, n: number, dari: number) => `Grup ${id}, putaran ${n} dari ${dari}`,
      ambilTokenUji: "Ambil token uji",
      tungguAnggota: (n: number) => `Kamu sudah gabung. Tunggu ${n} orang lagi.`,
      ajakAnggota: "Ajak anggota",
      kirimUndangan: (n: number) => `Kirim tautan undangan. Arisan mulai begitu ${n} orang sudah gabung.`,
      sambungPetunjuk: "Kalau kamu anggota grup ini, sambungkan dompet untuk setor dan buka amplop.",
      tidakPerlu: "Tidak ada yang perlu kamu lakukan sekarang.",
      bukanAnggota: "Dompet ini bukan anggota grup ini.",
      anggota: (a: number, b: number) => `Anggota (${a} dari ${b})`,
      sudahAdaBuka: "Sudah ada yang membuka amplop, jadi undian memakai amplop yang dibuka. Yang sudah dapat giliran, sedang antre, atau tidak setor tidak ikut.",
      giliranKeluar: "Giliran yang sudah keluar",
      giliranPutaran: (n: number, nama: string) => `Putaran ${n}: ${nama}`,
      caraCadangan: "cara cadangan",
      lewatAntrean: "lewat antrean",
      aturan: "Aturan grup ini",
      setoran: "Setoran per putaran",
      jaminanMinimal: "Jaminan minimal",
      waktuSetor: "Waktu setor",
      waktuBuka: "Waktu buka amplop",
      upah: "Upah kocok",
      jaminanPemenang: "Jaminan untuk pemenang",
      penuh: "Penuh (100%)",
      kontrakResmi: "Kontrak resmi: ",
      ajakSub: "Kirim tautan ini lewat WhatsApp. Anggota bisa melihat grup tanpa menyambung dompet.",
      disalin: "Tautan disalin",
    },
    tautkan: {
      judul: "Pengingat lewat Telegram",
      caranya: "Caranya",
      langkah1: (adaDompet: boolean) =>
        `1. ${adaDompet ? "Tekan Buka bot" : "Tekan Sambung dompet, lalu Buka bot"}, lalu tekan Start di Telegram. Alamat dompetmu terisi sendiri.`,
      langkah2: "2. Salin seluruh pesan balasan bot, lalu tempel di bawah.",
      langkah3: "3. Tekan tombol, lalu setujui di dompet. Tanda tangan ini tidak memindahkan uang.",
      /** Keputusan 4: bot tetap berbahasa Indonesia. Kosong di kamus Indonesia. */
      bahasaBot: "",
      bukaBot: "Buka bot",
      sambungDulu: "Sambungkan dompet dulu supaya alamatmu terisi sendiri di bot.",
      atauKirim: "Atau kirim sendiri ",
      perintah: "/tautkan alamat-dompetmu",
      ke: " ke ",
      pesanBot: "Pesan dari bot",
      belumLengkap: "! Pesan belum lengkap. Salin seluruh pesan, termasuk baris pertamanya.",
      berlaku: (w: string) => `Pesan ini berlaku sampai ${w}.`,
      tandaTangani: "Tanda tangani pesan",
      sesudahTertaut: "Setelah tertaut, bot mengingatkan kamu setor dan buka amplop.",
      hampir: "Hampir selesai",
      kirimTeks: "Kirim teks di bawah ini ke @kocok_arisan_bot.",
      sudahDisalin: "Sudah disalin",
      salinTeks: "Salin teks",
      laluBuka: "Lalu buka ",
      danTempel: " dan tempel.",
    },
    tokenUji: {
      judul: "Token uji",
      hanyaTestnet: "Token uji hanya ada di testnet.",
      sub: (label: string) => `${label}, tidak bernilai`,
      judulBesar: "Token uji, tidak bernilai",
      penjelasan: "MockQUSDC hanya untuk mencoba Kocok di testnet. Tidak bisa dijual atau ditukar dengan uang.",
      ambil: (j: string) => `Ambil ${j}`,
      biaya: "Biaya transaksi dibayar dengan QIE testnet dari faucet.",
      saldo: "Saldo dompetmu",
      tokenUji: (s: string) => `${s} (token uji)`,
      qieBiaya: "QIE untuk biaya",
      butuhQie: "Butuh QIE untuk biaya?",
      faucetAwal: "Ambil QIE testnet gratis di ",
      faucet: "faucet QIE",
    },
  },
};

export type Kamus = typeof id;

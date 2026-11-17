// Isi landing: teks dan angka bukti. Disimpan terpisah dari komponen supaya bisa dites tanpa browser
// (test/landing-isi.test.ts): tidak ada istilah lama untuk uang terkumpul, tidak ada em dash, dan angka bukti hanya
// dari BUKTI_UJI.
import { ATURAN_DENDA_ANTREAN } from "../logika/bukubesar.ts";
import { RUTE_APLIKASI } from "../rute.ts";

export { RUTE_APLIKASI };

/**
 * Hasil uji grup 3 di QIE testnet, 11-12 November 2026, memakai token uji MockQUSDC (bukan uang sungguhan).
 *
 * Sumber: saldo MockQUSDC setiap dompet di QIE testnet sebelum dan sesudah uji, dicek Riko dengan cast balanceOf pada
 * 12 November 2026: Uji Ketua 1.015 ke 1.043 (C), Uji 2 974 ke 942 (A, tidak pernah setor), Uji 3 997 ke 994 (B), dan
 * keeper 14 ke 21. Kontrak Kocok tersisa 0 sesudah semua menarik.
 * Simulasi anvil kasus C2 di docs/prediksi-grup-2.md (bagian "Saldo akhir setelah semua menarik") memberi selisih yang
 * sama (-32, -3, +28, keeper +7), dengan Uji 3 sebagai anggota yang tidak pernah setor.
 * Warna: A rugi karena utang dan denda, B netral karena selisihnya hanya upah kocok, C untung karena menerima piutang
 * dan denda.
 */
export const BUKTI_UJI = {
  label: "QIE testnet, 11-12 November 2026, token uji MockQUSDC",
  jumlahAnggota: 3,
  setoran: 100,
  anggota: [
    { huruf: "A", dompet: "Uji 2", saldoAwal: 974, saldoAkhir: 942, selisih: -32, warna: "rugi", kejadian: "Tidak pernah setor", rincian: "Jaminan terpakai, pindah ke antrean terakhir, utang dan denda dipotong dari gilirannya" },
    { huruf: "B", dompet: "Uji 3", saldoAwal: 997, saldoAkhir: 994, selisih: -3, warna: "netral", kejadian: "Setor terus", rincian: "Hanya membayar upah kocok di putarannya sendiri" },
    { huruf: "C", dompet: "Uji Ketua", saldoAwal: 1_015, saldoAkhir: 1_043, selisih: 28, warna: "untung", kejadian: "Setor terus dan menanggung kekurangan A", rincian: "Mendapat kembali piutangnya dan seluruh denda" },
  ],
  keeper: { saldoAwal: 14, saldoAkhir: 21, selisih: 7 },
  sisaKontrak: 0,
} as const;

/** Jumlah selisih semua dompet yang terlibat (anggota dan keeper). 0 berarti tidak ada uang yang hilang atau muncul. */
export function jumlahSelisih(): number {
  return BUKTI_UJI.anggota.reduce((s, a) => s + a.selisih, 0) + BUKTI_UJI.keeper.selisih;
}

/** 3000 -> "3.000", -32 -> "-32", 28 -> "+28" (bertanda). Tanda minus memakai tanda hubung biasa. */
export function angkaIndonesia(n: number, bertanda = false): string {
  const mutlak = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (n < 0) return `-${mutlak}`;
  return bertanda && n > 0 ? `+${mutlak}` : mutlak;
}

export const NAVIGASI = [
  { id: "cara", teks: "Cara kerja" },
  { id: "bukti", teks: "Bukti" },
  { id: "risiko", teks: "Risiko" },
  { id: "tanya", teks: "Tanya jawab" },
] as const;

export const HERO = {
  judulAwal: "Arisan yang uangnya",
  judulSorot: "tidak bisa",
  judulAkhir: "dibawa kabur",
  lead: "Setoran dan jaminan dititipkan ke kontrak, bukan ke ketua. Undian dikocok bareng. Pengingat datang lewat Telegram.",
  tiket: ["Kocok bareng", "Jaminan di kontrak", "Bukan di ketua"],
  petunjuk: "Sentuh gelasnya",
} as const;

export const MASALAH = {
  judul: "Arisan bodong selalu mulai dari rasa percaya",
  lead: "Arisan jalan karena saling kenal. Masalahnya, seluruh uang biasanya dipegang satu orang, dan catatannya ada di buku atau grup chat.",
  kartu: [
    { judul: "Bendahara menghilang", teks: "Uang terkumpul di satu tangan. Kalau orang itu pergi, semua ikut hilang." },
    { judul: "Yang menang duluan berhenti setor", teks: "Sudah dapat giliran, lalu tidak bayar lagi. Anggota yang belum menang yang menanggung." },
    { judul: "Undian yang diragukan", teks: "Tidak ada yang bisa membuktikan undiannya adil, jadi yang kalah mudah curiga." },
  ],
} as const;

export const CARA = {
  label: "Cara kerja",
  judul: "Sama seperti arisan biasa, tanpa bendahara",
  langkah: [
    { judul: "Gabung dan titip jaminan", teks: "Setiap anggota menitipkan jaminan ke kontrak saat gabung. Jaminan menutup setoran kalau suatu putaran kamu lupa." },
    { judul: "Setor dan masukkan amplop", teks: "Setiap putaran kamu setor, sekaligus menyegel amplop berisi angka rahasia untuk undian." },
    { judul: "Buka amplop, kocok bareng", teks: "Angka dari semua amplop yang dibuka digabung jadi hasil undian. Sebelum amplop dibuka, tidak ada yang tahu hasilnya, termasuk ketua." },
    { judul: "Tarik giliranmu", teks: "Pemenang menarik uangnya sendiri. Sebagian ditahan untuk menjamin setoran berikutnya, lalu kembali saat arisan selesai." },
  ],
} as const;

export const MOMEN = {
  label: "Momen kocok",
  judul: "Dikocok bareng, bukan dikocok ketua",
  lead: "Setiap amplop yang dibuka ikut mengocok. Hasilnya tercatat di kontrak, jadi siapa saja bisa memeriksa siapa yang membuka amplop dan siapa yang menang.",
  tombol: "Kocok lagi",
  spanduk: "Giliranmu!",
  spandukKecil: "Putaran 1, grup 3",
} as const;

export const BUKTI = {
  label: "Sudah diuji",
  judul: "Satu anggota menghilang. Yang jujur tetap utuh.",
  lead: `${BUKTI_UJI.jumlahAnggota === 3 ? "Tiga" : BUKTI_UJI.jumlahAnggota} anggota, setoran ${angkaIndonesia(BUKTI_UJI.setoran)} per putaran. Satu anggota tidak pernah setor dan tidak pernah kembali.`,
  kolom: ["Anggota", "Yang terjadi", "Selisih akhir"],
  ringkas: [
    {
      angka: angkaIndonesia(jumlahSelisih(), true),
      teks: `jumlah semua selisih: ${BUKTI_UJI.anggota.map((a) => angkaIndonesia(a.selisih, true)).join(", ")}, dan upah kocok ${angkaIndonesia(BUKTI_UJI.keeper.selisih, true)} untuk keeper. Tidak ada uang yang hilang atau muncul.`,
    },
    { angka: angkaIndonesia(BUKTI_UJI.sisaKontrak), teks: "sisa di kontrak setelah semua menarik" },
    { angka: angkaIndonesia(BUKTI_UJI.keeper.selisih, true), teks: "upah kocok untuk keeper yang menekan Kocok, dipotong dari hadiah tiap putaran" },
  ],
  catatan: "Bukan uang sungguhan. Angka diambil dari saldo token setiap dompet di testnet sebelum dan sesudah uji, sesudah semua anggota menarik.",
  saldo: (awal: number, akhir: number) => `Saldo dompet ${angkaIndonesia(awal)} jadi ${angkaIndonesia(akhir)}`,
} as const;

export const RISIKO = {
  label: "Terus terang",
  judul: "Yang belum bisa kami jamin",
  lead: "Kocok melindungi dari bendahara yang kabur dan anggota yang berhenti setor. Ada beberapa hal yang masih di luar jangkauan.",
  kartu: [
    {
      judul: "Undian cadangan",
      teks: "Kalau tidak ada yang membuka amplop, undian memakai cara cadangan yang hasilnya bisa diketahui atau diatur sebelum kocok. Cukup satu orang membuka amplop supaya undiannya benar-benar acak.",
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
} as const;

export const TANYA = {
  label: "Tanya jawab",
  judul: "Yang sering ditanyakan",
  daftar: [
    {
      tanya: "Kalau ada anggota yang tidak bisa setor?",
      // kalimat aturan denda sama persis dengan halaman buat grup di aplikasi (satu sumber: ATURAN_DENDA_ANTREAN)
      jawab: `Setorannya diambil dari jaminannya, jadi putaran tetap jalan. ${ATURAN_DENDA_ANTREAN}`,
    },
    { tanya: "Siapa yang memegang uangnya?", jawab: "Kontrak di blockchain QIE, bukan ketua atau orang mana pun. Setiap anggota menarik uangnya sendiri dari dompetnya." },
    {
      tanya: "Bisakah pemenang kabur setelah dapat giliran?",
      jawab: "Sebagian uang pemenang ditahan untuk menutup setoran yang belum ia bayar. Dengan jaminan 100%, tidak ada yang bisa membawa uang orang lain. Sisanya kembali ke dia saat arisan selesai.",
    },
    {
      tanya: "Berapa biayanya?",
      jawab: "Upah kocok paling besar 2% dari uang terkumpul setiap putaran, ditentukan ketua saat membuat grup. Upah ini dibayarkan ke yang menekan Kocok, biasanya bot Kocok.",
    },
    {
      tanya: "Apakah harus paham crypto?",
      jawab: "Kamu perlu dompet digital dan saldo QUSDC. Selama uji coba di testnet, token uji MockQUSDC bisa diambil gratis dari aplikasi. Setelah itu langkahnya sama seperti arisan biasa: gabung, setor, buka amplop, tarik.",
    },
  ],
} as const;

export const AJAKAN = {
  judul: "Mulai arisan yang tidak bergantung pada satu orang",
  teks: "Buat grup, kirim tautan ke anggota lewat WhatsApp, dan arisan mulai begitu grup penuh.",
} as const;

// TODO(repo publik): repo GitHub Kocok masih private, jadi footer belum menautkan kode sumber. Saat repo dibuka,
// kembalikan butir "Kode sumber" di footer Landing.tsx (tautan ke repo, target="_blank" rel="noreferrer") dan tambahkan
// alamatnya di KAKI, lalu hapus penjaga "tidak ada tautan ke repo" di test/landing-isi.test.ts.
export const KAKI = {
  teks: "Arisan on-chain di jaringan QIE. Dibuat untuk QIE Hackathon 3.0.",
  catatan: "Sekarang berjalan di QIE testnet dengan token uji. Mainnet menyusul.",
} as const;

export const TOMBOL_APLIKASI = "Buka aplikasi";

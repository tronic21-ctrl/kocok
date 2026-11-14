// Isi landing: teks dan angka bukti. Disimpan terpisah dari komponen supaya bisa dites tanpa browser
// (test/landing-isi.test.ts): tidak ada istilah lama untuk uang terkumpul, tidak ada em dash, dan angka bukti hanya
// dari BUKTI_UJI.
import { ATURAN_DENDA_ANTREAN } from "../logika/bukubesar.ts";
import { RUTE_APLIKASI } from "../rute.ts";

export { RUTE_APLIKASI };

/**
 * Hasil uji grup 3 di QIE testnet, 11-12 November 2026, memakai token uji MockQUSDC (bukan uang sungguhan).
 *
 * Sumber: selisih saldo dompet sesudah semua anggota menarik, dicatat Riko di akhir uji. Angka yang sama keluar dari
 * simulasi anvil kasus C2 di docs/prediksi-grup-2.md (bagian "Saldo akhir setelah semua menarik"): Uji 3 = A,
 * Uji 2 = B, Uji Ketua = C, dan keeper menerima upah kocok 7. Total sebelum dan sesudah sama-sama 3.000 hanya kalau
 * upah kocok ikut dihitung, jadi angka itu ikut ditampilkan. Warna: A rugi karena utang dan denda, B netral karena
 * selisihnya hanya upah kocok, C untung karena menerima piutang dan denda.
 */
export const BUKTI_UJI = {
  label: "QIE testnet, 11-12 November 2026, token uji MockQUSDC",
  jumlahAnggota: 3,
  saldoAwal: 1_000,
  setoran: 100,
  anggota: [
    { huruf: "A", selisih: -32, warna: "rugi", kejadian: "Tidak pernah setor", rincian: "Jaminan terpakai, pindah ke antrean terakhir, utang dan denda dipotong dari gilirannya" },
    { huruf: "B", selisih: -3, warna: "netral", kejadian: "Setor terus", rincian: "Hanya membayar upah kocok di putarannya sendiri" },
    { huruf: "C", selisih: 28, warna: "untung", kejadian: "Setor terus dan menanggung kekurangan A", rincian: "Mendapat kembali piutangnya dan seluruh denda" },
  ],
  upahKocok: 7,
  totalSebelum: 3_000,
  totalSesudah: 3_000,
  sisaKontrak: 0,
} as const;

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
  lead: `${BUKTI_UJI.jumlahAnggota === 3 ? "Tiga" : BUKTI_UJI.jumlahAnggota} anggota, masing-masing mulai dengan ${angkaIndonesia(BUKTI_UJI.saldoAwal)} token uji, setoran ${angkaIndonesia(BUKTI_UJI.setoran)} per putaran. Satu anggota tidak pernah setor dan tidak pernah kembali.`,
  kolom: ["Anggota", "Yang terjadi", "Selisih akhir"],
  ringkas: [
    { angka: angkaIndonesia(BUKTI_UJI.totalSesudah), teks: `total uang sebelum dan sesudah, termasuk ${angkaIndonesia(BUKTI_UJI.upahKocok)} upah kocok. Tidak ada yang hilang.` },
    { angka: angkaIndonesia(BUKTI_UJI.sisaKontrak), teks: "sisa di kontrak setelah semua menarik" },
    { angka: angkaIndonesia(BUKTI_UJI.upahKocok), teks: "upah kocok untuk yang menekan Kocok, dipotong dari hadiah tiap putaran" },
  ],
  catatan: "Bukan uang sungguhan. Angka diambil dari saldo dompet di akhir uji, sesudah semua anggota menarik.",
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
      judul: "Dompet ganda dan token QUSDC",
      teks: "Kontrak tidak bisa tahu kalau dua dompet milik orang yang sama. Orang yang memegang dua dompet di satu grup bisa mengarahkan undian ke salah satu dompetnya, jadi ajak orang yang kamu kenal. Admin token QUSDC juga bisa memberi pihak lain kuasa membakar token di alamat mana pun, termasuk di kontrak Kocok, jadi di mainnet kami mulai dengan jumlah kecil.",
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

export const KAKI = {
  teks: "Arisan on-chain di jaringan QIE. Dibuat untuk QIE Hackathon 3.0.",
  kodeSumber: "https://github.com/tronic21-ctrl/kocok",
  catatan: "Sekarang berjalan di QIE testnet dengan token uji. Mainnet menyusul.",
} as const;

export const TOMBOL_APLIKASI = "Buka aplikasi";

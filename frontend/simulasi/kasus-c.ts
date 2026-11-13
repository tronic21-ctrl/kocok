// Simulasi kasus C (jalur antrean) di anvil, untuk tabel prediksi docs/prediksi-grup-2.md. Bukan kode aplikasi.
//
// Cara pakai (dari root repo):
//   source scripts/dev-env.sh && cd frontend && node simulasi/kasus-c.ts
//
// Skenario terkecil yang membuat satu anggota benar-benar masuk antrean, dilewati di undian, lalu menang paling akhir:
// - 3 anggota (paling sedikit menurut kontrak), jadi 3 putaran.
// - Jaminan 100, paling kecil yang diizinkan kontrak (minCollateral >= setoran). Setoran terlewat pertama menghabiskan
//   jaminan, jadi baru setoran terlewat kedua yang membuat anggota masuk antrean.
// - Batas antrean 3 / 2 = 1 orang. Supaya dilewati di satu undian lalu menang paling akhir, anggota itu harus masuk
//   antrean paling lambat di putaran 2.
// Jadi Uji 3 tidak setor di putaran 1 dan 2. Kasus C2 dan C3 menambahkan anggota yang tidak setor di putaran terakhir.
import { bukaKasus, md, NAMA, tulisBagian, type Nama } from "./mesin.ts";

interface Skenario {
  kode: string;
  judul: string;
  /** Siapa yang tidak setor di setiap putaran (indeks 0 = putaran 1). */
  bolos: Nama[][];
  /** Siapa yang setor tapi tidak membuka amplop di setiap putaran (supaya tidak ikut undian itu). */
  tidakBuka?: Nama[][];
  /** Putaran yang juga dicatat di sepertiga terakhir waktu buka amplop (pengingat kedua dan peringatan aplikasi). */
  catatSepertigaAkhir?: boolean[];
}

const SKENARIO: Skenario[] = [
  {
    kode: "C1",
    judul: "Kasus C1: Uji 3 tidak setor di putaran 1 dan 2 (masuk antrean di putaran 2), lalu setor di putaran 3",
    bolos: [["Uji 3"], ["Uji 3"], []],
  },
  {
    kode: "C2",
    judul: "Kasus C2: seperti C1, tapi Uji 3 juga tidak setor di putaran terakhir",
    bolos: [["Uji 3"], ["Uji 3"], ["Uji 3"]],
  },
  {
    kode: "C3",
    judul:
      "Kasus C3 (catatan 4): Uji 3 setor tapi tidak membuka amplop di putaran 1, tidak setor di putaran 2 (jaminan habis) " +
      "dan di putaran 3 (masuk antrean di putaran terakhir)",
    bolos: [[], ["Uji 3"], ["Uji 3"]],
    tidakBuka: [["Uji 3"], [], []],
  },
  {
    kode: "C4",
    judul:
      "Kasus C4 (cara cadangan): di putaran 1 semua setor tapi tidak ada yang membuka amplop (tiga calon), " +
      "putaran 2 dan 3 biasa",
    bolos: [[], [], []],
    tidakBuka: [["Uji Ketua", "Uji 2", "Uji 3"], [], []],
    catatSepertigaAkhir: [true, false, false],
  },
];

async function jalankan(s: Skenario): Promise<{ teks: string; ringkas: string[] }> {
  const k = await bukaKasus(s.judul);
  try {
    for (const n of NAMA) await k.gabung(n);
    const pemenang: Nama[] = [];
    for (let putaran = 1; putaran <= 3; putaran++) {
      const bolos = s.bolos[putaran - 1]!;
      if (putaran === 1) await k.rekamTelegram("awal setor");
      await k.setor(NAMA.filter((n) => !bolos.includes(n)));
      await k.keFaseBuka();
      if (s.catatSepertigaAkhir?.[putaran - 1]) await k.keSepertigaAkhirBuka();
      const tidakBuka = s.tidakBuka?.[putaran - 1] ?? [];
      await k.buka(NAMA.filter((n) => !bolos.includes(n) && !tidakBuka.includes(n))); // hanya yang memang harus membuka
      await k.keFaseKocok();
      const sebelum = await k.statusSemua();
      await k.kocok();
      pemenang.push(await k.catatAkhir(putaran, sebelum));
    }
    await k.catatPelunasan();
    const tarik = await k.tarikAkhir();
    await k.tarikSemuaDanCatatSaldo();
    return { teks: k.bagian.join("\n\n"), ringkas: [s.kode, ...pemenang, ...tarik] };
  } finally {
    k.tutup();
  }
}

const hasil: string[] = [];
const ringkasan = [["Kasus", "Pemenang P1", "Pemenang P2", "Pemenang P3", "Tarik akhir Uji Ketua", "Tarik akhir Uji 2", "Tarik akhir Uji 3"]];
for (const s of SKENARIO) {
  const mulai = Date.now();
  const h = await jalankan(s);
  hasil.push(h.teks);
  ringkasan.push(h.ringkas);
  console.error(`${s.kode} selesai dalam ${Math.round((Date.now() - mulai) / 1000)} detik`);
}
tulisBagian(
  "KASUS C",
  [
    "## Ringkasan kasus C (jalur antrean)",
    "Pemenang putaran 1 dan 2 acak di antara anggota yang membuka amplop, jadi nama Uji Ketua dan Uji 2 bisa bertukar " +
      "kalau dijalankan ulang. Angka untuk Uji 3 tidak berubah. Di C4 putaran 1 diundi dengan cara cadangan; di anvil " +
      "blockhash bernilai asli, sedangkan di QIE testnet 0 (docs/bukti-blockhash.md), jadi pemenangnya bisa berbeda.",
    md(ringkasan),
    "## Rincian kasus C",
    ...hasil,
  ].join("\n\n"),
);

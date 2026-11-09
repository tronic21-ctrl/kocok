// Simulasi uji grup 2 di anvil, untuk tabel prediksi docs/prediksi-grup-2.md. Bukan kode aplikasi.
//
// Cara pakai (dari root repo):
//   source scripts/dev-env.sh && cd frontend && node simulasi/grup-2.ts
//
// Pemenang ditentukan rahasia amplop, dan rahasia bergantung pada batas setor. Untuk mendapat setiap kemungkinan
// pemenang, skrip menggeser waktu beberapa detik lalu kembali ke snapshot anvil sampai pemenangnya sesuai.
import { bukaKasus, md, NAMA, tulisBagian, type Nama } from "./mesin.ts";
import { warp } from "../../agent/test/helpers/anvil.ts";

interface Skenario {
  kode: string;
  judul: string;
  pemenang1: Nama;
  /** Siapa yang tidak setor di putaran 2. */
  bolos: (pemenang1: Nama) => Nama;
  /** Pemenang putaran 2 yang dipaksa (hanya cabang B, karena di cabang A hanya ada satu calon). */
  pemenang2?: Nama;
}

const lain = (a: Nama, b: Nama): Nama => NAMA.find((n) => n !== a && n !== b)!;

const SKENARIO: Skenario[] = [];
for (const p1 of ["Uji 2", "Uji 3"] as Nama[]) {
  SKENARIO.push({ kode: `A1-${p1}`, judul: `Cabang A, yang tidak setor Uji Ketua. Pemenang putaran 1: ${p1}`, pemenang1: p1, bolos: () => "Uji Ketua" });
  SKENARIO.push({
    kode: `A2-${p1}`,
    judul: `Cabang A, yang tidak setor ${lain(p1, "Uji Ketua")} (belum menang). Pemenang putaran 1: ${p1}`,
    pemenang1: p1,
    bolos: (w) => lain(w, "Uji Ketua"),
  });
  for (const p2 of ["Uji Ketua", lain(p1, "Uji Ketua")] as Nama[]) {
    SKENARIO.push({
      kode: `B-${p1}-${p2}`,
      judul: `Cabang B, yang tidak setor ${p1} (pemenang putaran 1). Pemenang putaran 1: ${p1}, putaran 2: ${p2}`,
      pemenang1: p1,
      bolos: (w) => w,
      pemenang2: p2,
    });
  }
}

async function jalankan(s: Skenario): Promise<{ teks: string; ringkas: string[] }> {
  const k = await bukaKasus(s.judul);
  try {
    await k.gabung("Uji Ketua");
    await k.gabung("Uji 2");

    // putaran 1: pemenang dipaksa lewat geseran waktu sebelum anggota ketiga gabung (mengubah batas setor)
    let mulaiR1 = await k.snapshot();
    const pulihkanR1 = k.simpanCatatan();
    const pemenang: Nama[] = [];
    for (let geser = 0; ; geser++) {
      if (geser > 40) throw new Error(`pemenang putaran 1 ${s.pemenang1} tidak tercapai`);
      await warp(k.anvil, 1 + geser);
      await k.gabung("Uji 3");
      await k.rekamTelegram("awal setor");
      await k.setor(NAMA);
      await k.keFaseBuka();
      await k.buka(["Uji 2", "Uji 3"]); // Uji Ketua sengaja tidak membuka
      await k.keFaseKocok();
      const sebelum1 = await k.statusSemua();
      // cabang B: pemenang putaran 2 dipaksa lewat geseran waktu kocok putaran 1 (mengubah batas setor putaran 2)
      let mulaiR2 = await k.snapshot();
      const pulihkanR2 = k.simpanCatatan();
      let berhasil = false;
      for (let geser2 = 0; geser2 <= (s.pemenang2 ? 40 : 0); geser2++) {
        await warp(k.anvil, geser2);
        await k.kocok();
        const p1 = await k.catatAkhir(1, sebelum1);
        if (p1 !== s.pemenang1) break; // salah pemenang putaran 1: ulang dari awal dengan geseran lain
        const bolos = s.bolos(p1);
        await k.setor(NAMA.filter((n) => n !== bolos));
        await k.keFaseBuka();
        await k.buka(NAMA.filter((n) => n !== bolos));
        await k.keFaseKocok();
        const sebelum2 = await k.statusSemua();
        await k.kocok();
        const p2 = await k.catatAkhir(2, sebelum2);
        if (!s.pemenang2 || p2 === s.pemenang2) {
          pemenang.push(p1, p2);
          berhasil = true;
          break;
        }
        await k.kembali(mulaiR2);
        mulaiR2 = await k.snapshot(); // revert menghapus snapshot, jadi buat lagi
        pulihkanR2();
      }
      if (berhasil) break;
      await k.kembali(mulaiR1);
      mulaiR1 = await k.snapshot();
      pulihkanR1();
      k.lupakanRahasia();
    }

    // putaran 3: semua yang tersisa setor dan membuka amplop
    await k.setor(NAMA);
    await k.keFaseBuka();
    await k.buka(NAMA);
    await k.keFaseKocok();
    const sebelum3 = await k.statusSemua();
    await k.kocok();
    pemenang.push(await k.catatAkhir(3, sebelum3));
    await k.catatPelunasan();
    const tarik = await k.tarikAkhir();
    await k.tarikSemuaDanCatatSaldo();
    return { teks: k.bagian.join("\n\n"), ringkas: [s.kode, pemenang[0]!, s.bolos(pemenang[0]!), pemenang[1]!, pemenang[2]!, ...tarik] };
  } finally {
    k.tutup();
  }
}

const hasil: string[] = [];
const ringkasan = [["Kasus", "Pemenang P1", "Tidak setor P2", "Pemenang P2", "Pemenang P3", "Tarik akhir Uji Ketua", "Tarik akhir Uji 2", "Tarik akhir Uji 3"]];
for (const s of SKENARIO) {
  const mulai = Date.now();
  const h = await jalankan(s);
  hasil.push(h.teks);
  ringkasan.push(h.ringkas);
  console.error(`${s.kode} selesai dalam ${Math.round((Date.now() - mulai) / 1000)} detik`);
}
tulisBagian(
  "GRUP 2",
  [
    "## Ringkasan semua kasus grup 2",
    "Tarik akhir = jumlah di tombol Tarik semua sisa uang (jaminan + uang ditahan + hadiah) saat arisan selesai.",
    md(ringkasan),
    "## Rincian per kasus grup 2",
    ...hasil,
  ].join("\n\n"),
);

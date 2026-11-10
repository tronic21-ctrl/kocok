// Simulasi uji C1 di testnet (Uji 2 yang tidak setor, karena wallet Uji 2 yang tertaut Telegram), untuk langkah uji
// di docs/prediksi-grup-2.md. Bukan kode aplikasi. Dua kemungkinan pemenang putaran 1: Uji Ketua atau Uji 3.
//
// Cara pakai (dari root repo):
//   source scripts/dev-env.sh && cd frontend && node simulasi/uji-c1.ts
import { bukaKasus, tulisBagian, type Nama } from "./mesin.ts";
import { warp } from "../../agent/test/helpers/anvil.ts";

async function jalankan(pemenang1: Nama): Promise<string> {
  const k = await bukaKasus(`Uji C1 testnet, kemungkinan pemenang putaran 1: ${pemenang1}`);
  try {
    await k.gabung("Uji Ketua");
    await k.gabung("Uji 2");
    // pemenang putaran 1 dipaksa lewat geseran waktu sebelum Uji 3 gabung (mengubah batas setor dan rahasia amplop)
    let mulai = await k.snapshot();
    const pulihkan = k.simpanCatatan();
    for (let geser = 0; ; geser++) {
      if (geser > 40) throw new Error(`pemenang putaran 1 ${pemenang1} tidak tercapai`);
      await warp(k.anvil, 1 + geser);
      await k.gabung("Uji 3");
      await k.rekamTelegram("awal setor");
      await k.setor(["Uji Ketua", "Uji 3"]); // Uji 2 tidak setor
      await k.keFaseBuka();
      await k.buka(["Uji Ketua", "Uji 3"]);
      await k.keFaseKocok();
      const sebelum = await k.statusSemua();
      await k.kocok();
      if ((await k.catatAkhir(1, sebelum)) === pemenang1) break;
      await k.kembali(mulai);
      mulai = await k.snapshot();
      pulihkan();
      k.lupakanRahasia();
    }
    // putaran 2: Uji 2 tidak setor lagi dan masuk antrean; yang belum menang setor dan membuka amplop.
    // Pemenang putaran 1 menarik hadiahnya di putaran ini, sama dengan uji C1 di testnet.
    await k.tarikHadiah(pemenang1);
    await k.setor(["Uji Ketua", "Uji 3"]);
    await k.keFaseBuka();
    await k.buka(["Uji Ketua", "Uji 3"]);
    await k.keFaseKocok();
    const sebelum2 = await k.statusSemua();
    await k.kocok();
    const pemenang2 = await k.catatAkhir(2, sebelum2);
    // putaran 3: semua setor, termasuk Uji 2 yang antre; tidak ada amplop yang perlu dibuka.
    // Pemenang putaran 2 menarik hadiahnya di putaran ini, sama dengan uji C1 di testnet.
    await k.tarikHadiah(pemenang2);
    await k.setor(["Uji Ketua", "Uji 2", "Uji 3"]);
    await k.keFaseBuka();
    await k.buka(["Uji Ketua", "Uji 2", "Uji 3"]);
    await k.keFaseKocok();
    const sebelum3 = await k.statusSemua();
    await k.kocok();
    await k.catatAkhir(3, sebelum3);
    await k.catatPelunasan();
    await k.tarikSemuaDanCatatSaldo();
    return k.bagian.join("\n\n");
  } finally {
    k.tutup();
  }
}

const hasil: string[] = [];
for (const p1 of ["Uji Ketua", "Uji 3"] as Nama[]) {
  const mulai = Date.now();
  hasil.push(await jalankan(p1));
  console.error(`uji C1 dengan pemenang putaran 1 ${p1} selesai dalam ${Math.round((Date.now() - mulai) / 1000)} detik`);
}
tulisBagian("UJI C1 TESTNET", hasil.join("\n\n"));

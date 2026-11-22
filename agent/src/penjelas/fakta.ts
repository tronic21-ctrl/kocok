// Lembar fakta untuk AI. Isinya hanya data on-chain dari indexer dan aturan kontrak yang tetap.
// Tidak memuat chat id, username, atau nama Telegram.
import type { Db } from "../indexer/db.ts";
import { persen, qusdc } from "../format.ts";
import { summariesFor } from "../ringkasan.ts";

export const ATURAN = `Aturan Kocok (kontrak, tidak bisa diubah ketua):
- Setiap anggota menitipkan jaminan saat bergabung. Setiap putaran semua menyetor jumlah yang sama.
- Pemenang dipilih dari anggota yang menyetor dan membuka amplop (angka rahasia). Yang tidak membuka tidak ikut undian,
  kecuali tidak ada satu pun yang membuka: undian memakai cara cadangan, semua yang belum menang dan tidak antre ikut
  (termasuk yang tidak setor tapi setorannya tertutup jaminan), dan tidak ada denda tidak membuka. Cara cadangan lebih
  lemah: hasilnya bisa diketahui atau diatur sebelum kocok. Cukup satu orang membuka amplop supaya undian tidak memakai
  cara cadangan.
- Undian dengan amplop pun tidak sepenuhnya bebas dari pilihan: anggota yang membuka amplop paling akhir sudah bisa
  menghitung hasilnya sebelum membuka, lalu memilih membuka atau tidak (kalau ia satu-satunya yang membuka, pilihannya
  membuka atau membiarkan cara cadangan). Ia bisa memilih di antara dua hasil, tapi tidak bisa memenangkan dirinya sendiri
  (kalau tidak membuka, ia tidak ikut undian) atau mengambil uang. Siapa yang menyerahkan amplop tapi tidak membukanya
  terlihat oleh semua anggota.
- Pemenang menerima uang terkumpul dikurangi upah kocok. Sebagian ditahan (uang ditahan) untuk menjamin setoran sisanya:
  uang ditahan = jaminan untuk pemenang (persen) x sisa putaran x setoran - jaminan, minimal 0. Jaminan untuk pemenang
  100% berarti semua sisa setoran dijamin.
- Kalau anggota tidak menyetor, setorannya diambil dari uang ditahan, lalu dari jaminan.
- Anggota yang belum menang dan jaminannya habis pindah ke antrean terakhir: tetap dapat giliran paling akhir,
  setoran yang terlewat menjadi utang dan dipotong dari hadiahnya. Saat arisan selesai ia membayar denda antrean 10% setoran
  untuk setiap putaran yang tidak ia setor sejak awal, termasuk yang ditutup jaminan dan putaran gilirannya sendiri.
  Denda diberikan ke anggota yang menanggung kekurangan setorannya. Anggota yang tidak pernah masuk antrean tidak didenda.
- Antrean dibatasi setengah grup. Yang melewati batas dikeluarkan.
- Di grup dengan jaminan untuk pemenang di bawah 100%, yang menyerahkan amplop tapi tidak membukanya didenda 1 setoran.
- Utang dan piutang antaranggota dilunasi saat grup selesai, lalu setiap orang menarik sisa uangnya.
- Tidak ada admin. Agent tidak bisa memindahkan uang siapa pun.
- Sebut "uang ditahan", bukan "tahanan".
- Sebut "upah kocok" dan "jaminan untuk pemenang", bukan "fee" dan "coverage".`;

export interface FactSheet {
  text: string;
  /** Alamat yang boleh muncul di jawaban AI. Alamat lain dianggap mencurigakan. */
  addresses: Set<string>;
}

export function buildFacts(db: Db, addresses: string[]): FactSheet {
  const items = summariesFor(db, addresses);
  const allowed = new Set<string>(addresses.map((a) => a.toLowerCase()));
  const blocks = items.map(({ group: g, member: m, text }) => {
    allowed.add(g.creator.toLowerCase());
    return [
      text,
      `- Setoran per putaran: ${qusdc(g.contribution)}, jaminan minimal: ${qusdc(g.minCollateral)}`,
      `- Jaminan untuk pemenang di grup ini: ${persen(g.coverageBps)}, upah kocok: ${persen(g.feeBps)}`,
      `- Anggota yang belum dapat giliran: ${g.unwonActive}, sedang antre: ${g.deferredCount}`,
      `- Putaran terlewat oleh anggota ini: ${m.missCount}`,
    ].join("\n");
  });
  return {
    text: blocks.length ? blocks.join("\n\n") : "Anggota ini belum ikut grup mana pun.",
    addresses: allowed,
  };
}

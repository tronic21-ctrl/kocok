// Siapa yang menyerahkan amplop tapi tidak membukanya di satu putaran (risiko "anggota terakhir memilih membuka atau
// tidak", SPEC.md). Dihitung dari event Contributed dan Revealed putaran itu, bukan dari keadaan anggota, karena
// commitRound tertimpa begitu anggota menyetor di putaran berikutnya. Dipakai aplikasi dan bot (agent meng-import file
// ini langsung), jadi tanpa import apa pun.

export interface PeristiwaAmplop {
  nama: string;
  args: Record<string, unknown>;
}

export interface AnggotaAmplop {
  address: string;
  won: boolean;
  wonRound: number;
  deferredRound: number;
}

/**
 * Calon putaran itu yang menyetor (Contributed) tapi tidak membuka (tanpa Revealed), urut g.members. Kosong untuk
 * cara cadangan (tidak ada yang membuka, sudah disebut di catatan cara cadangan), calon tunggal (ia sendiri membuka
 * atau undiannya cara cadangan), dan putaran tanpa undian (tidak ada calon). Pemenang lama menyetor dengan amplop
 * kosong dan anggota antre tidak bisa membuka, jadi keduanya tidak dihitung.
 */
export function tidakMembukaAmplop(putaran: number, cadangan: boolean, peristiwa: PeristiwaAmplop[], anggota: AnggotaAmplop[]): string[] {
  if (cadangan) return [];
  const di = (nama: string) =>
    new Set(peristiwa.filter((e) => e.nama === nama && Number(e.args.round) === putaran).map((e) => String(e.args.member).toLowerCase()));
  const setor = di("Contributed");
  const buka = di("Revealed");
  return anggota
    .filter((m) => {
      const a = m.address.toLowerCase();
      if (!setor.has(a) || buka.has(a)) return false;
      if (m.won && m.wonRound < putaran) return false;
      if (m.deferredRound !== 0 && m.deferredRound <= putaran) return false;
      return true;
    })
    .map((m) => m.address);
}

/** "Tidak membuka amplop: 0x4143...cbA7 dan Uji 3". undefined kalau daftarnya kosong. */
export function kalimatTidakMembuka(nama: string[]): string | undefined {
  if (nama.length === 0) return undefined;
  const daftar = nama.length <= 2 ? nama.join(" dan ") : `${nama.slice(0, -1).join(", ")}, dan ${nama.at(-1)}`;
  return `Tidak membuka amplop: ${daftar}.`;
}

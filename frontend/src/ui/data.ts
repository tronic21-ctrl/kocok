// Hook pembacaan data grup dari chain, diperbarui berkala. Tidak butuh dompet.
import { useCallback, useEffect, useState } from "react";
import { bacaAnggota, bacaGrup, waktuBlok } from "../chain/baca.ts";
import { terjemahkanGalat } from "../logika/galat.ts";
import type { Anggota, Grup } from "../logika/tipe.ts";
import { useApp } from "./konteks.tsx";

const SELANG_MS = 15_000;

export interface DataGrup {
  grup: Grup | undefined;
  anggota: Anggota[];
  galat: string | undefined;
  tidakAda: boolean;
  muat: () => Promise<void>;
}

export function useGrup(id: bigint | undefined): DataGrup {
  const { pub, j, simpan } = useApp();
  const [grup, setGrup] = useState<Grup | undefined>();
  const [anggota, setAnggota] = useState<Anggota[]>([]);
  const [galat, setGalat] = useState<string | undefined>();
  const [tidakAda, setTidakAda] = useState(false);

  const muat = useCallback(async () => {
    if (id === undefined) return;
    try {
      const g = await bacaGrup(pub, j, id, simpan);
      if (g.status === 0) {
        setTidakAda(true);
        return;
      }
      const daftar = await Promise.all(g.members.map((a) => bacaAnggota(pub, j, id, a)));
      setGrup(g);
      setAnggota(daftar);
      setGalat(undefined);
    } catch (err) {
      setGalat(terjemahkanGalat(err));
    }
  }, [id, pub, j, simpan]);

  useEffect(() => {
    void muat();
    const t = setInterval(() => void muat(), SELANG_MS);
    return () => clearInterval(t);
  }, [muat]);

  return { grup, anggota, galat, tidakAda, muat };
}

/** Perkiraan waktu blok sekarang: waktu blok terakhir ditambah waktu yang sudah lewat sejak dibaca.
 *  Jam HP hanya dipakai untuk selisih, bukan untuk waktu mutlak. */
export function useWaktuChain(): bigint | undefined {
  const { pub } = useApp();
  const [dasar, setDasar] = useState<{ waktu: bigint; diambil: number } | undefined>();
  const [, setDetak] = useState(0);

  useEffect(() => {
    let hidup = true;
    const ambil = () =>
      void waktuBlok(pub)
        .then((w) => hidup && setDasar({ waktu: w.waktu, diambil: Date.now() }))
        .catch(() => undefined);
    ambil();
    const t1 = setInterval(ambil, 60_000);
    const t2 = setInterval(() => setDetak((n) => n + 1), 20_000);
    return () => {
      hidup = false;
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [pub]);

  if (!dasar) return undefined;
  return dasar.waktu + BigInt(Math.floor((Date.now() - dasar.diambil) / 1000));
}

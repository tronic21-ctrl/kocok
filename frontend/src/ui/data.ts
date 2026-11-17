// Hook pembacaan data grup dari chain, diperbarui berkala. Tidak butuh dompet.
import { useCallback, useEffect, useRef, useState } from "react";
import { bacaKeadaanGrup, bacaUndian, waktuBlok } from "../chain/baca.ts";
import { terjemahkanGalat } from "../logika/galat.ts";
import { buatUrutan } from "../logika/urutan.ts";
import type { Anggota, Grup, Undian } from "../logika/tipe.ts";
import { useApp } from "./konteks.tsx";

const SELANG_MS = 15_000;

export interface DataGrup {
  grup: Grup | undefined;
  anggota: Anggota[];
  /** Riwayat undian dari event Drawn. Dibaca ulang hanya kalau putaran atau status grup berubah. */
  undian: Undian[];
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
  const [undian, setUndian] = useState<Undian[]>([]);
  const undianDibaca = useRef<string | undefined>(undefined);
  const urutan = useRef(buatUrutan());
  const blokTerakhir = useRef(0n);

  const muat = useCallback(async () => {
    if (id === undefined) return;
    const nomor = urutan.current.mulai();
    try {
      // grup dan anggota dari blok yang sama: putaran baru tidak boleh tampil bersama status pemenang yang lama
      const { blok, grup: g, anggota: daftar } = await bacaKeadaanGrup(pub, j, id, simpan);
      if (g.status === 0) {
        setTidakAda(true);
        return;
      }
      // polling yang dimulai sebelum transaksi tidak boleh menimpa data yang dimuat sesudah transaksi, dan jawaban
      // dari node RPC yang tertinggal tidak boleh mengembalikan layar ke blok yang lebih lama
      if (!urutan.current.terbaru(nomor) || blok < blokTerakhir.current) return;
      blokTerakhir.current = blok;
      setGrup(g);
      setAnggota(daftar);
      setGalat(undefined);
      const kunci = `${id}:${g.round}:${g.status}`;
      if (undianDibaca.current !== kunci && (g.round > 1 || g.status === 3)) {
        // riwayat undian tidak boleh menghalangi tampilan grup, jadi kegagalannya diabaikan dan dicoba lagi nanti
        try {
          const hasil = await bacaUndian(pub, j, id, simpan, blok);
          setUndian(hasil);
          // baru dianggap lengkap kalau undian putaran sebelumnya (atau terakhir, kalau selesai) sudah terbaca
          const perlu = g.status === 3 ? g.round : g.round - 1;
          if (hasil.some((u) => u.putaran >= perlu)) undianDibaca.current = kunci;
        } catch {
          /* dicoba lagi pada pemuatan berikutnya */
        }
      }
    } catch (err) {
      if (urutan.current.terbaru(nomor)) setGalat(terjemahkanGalat(err));
    }
  }, [id, pub, j, simpan]);

  useEffect(() => {
    void muat();
    const t = setInterval(() => void muat(), SELANG_MS);
    return () => clearInterval(t);
  }, [muat]);

  return { grup, anggota, undian, galat, tidakAda, muat };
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

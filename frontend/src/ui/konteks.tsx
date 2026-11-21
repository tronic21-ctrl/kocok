// Keadaan bersama: client baca, dompet yang tersambung, penyimpanan perangkat, dan penjalan aksi.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import type { Address, EIP1193Provider, PublicClient, WalletClient } from "viem";
import { DompetTidakStabil, GalatAksi, type Konteks, type StatusLangkah } from "../chain/aksi.ts";
import { buatClient } from "../chain/baca.ts";
import { cariDompet, jaringanDompet, pindahJaringan, sambung, type InfoDompet } from "../chain/wallet.ts";
import { aturBahasa, bahasaAktif, kamus, simpanBahasa, type Bahasa } from "../bahasa/index.ts";
import { JARINGAN, type Jaringan } from "../config.ts";
import type { Penyimpanan } from "../logika/amplop.ts";
import { terjemahkanGalat } from "../logika/galat.ts";
import { awalPenjalan, kurangiPenjalan, perluReset } from "../logika/penjalan.ts";

/** localStorage kalau tersedia, kalau tidak (mode privat, dilarang browser) cukup di memori. */
function buatPenyimpanan(): Penyimpanan {
  const cadangan = new Map<string, string>();
  return {
    getItem(k) {
      try {
        return window.localStorage.getItem(k);
      } catch {
        return cadangan.get(k) ?? null;
      }
    },
    setItem(k, v) {
      try {
        window.localStorage.setItem(k, v);
      } catch {
        cadangan.set(k, v);
      }
    },
  };
}

export interface Dompet {
  info: InfoDompet;
  akun: Address;
  wallet: WalletClient;
  chainId: number;
}

interface NilaiApp {
  j: Jaringan;
  pub: PublicClient;
  simpan: Penyimpanan;
  dompet: Dompet | undefined;
  pilihanDompet: InfoDompet[] | undefined;
  pesanDompet: string | undefined;
  /** true kalau browser ini tidak punya dompet sama sekali (misalnya Chrome HP dari tautan WhatsApp). */
  tanpaDompet: boolean;
  sambungDompet: () => Promise<Dompet | undefined>;
  pilihDompet: (info: InfoDompet | undefined) => void;
  putus: () => void;
  /** Bahasa tampilan. Mengganti bahasa me-render ulang semua layar; isian yang sudah diketik tidak berubah nilainya. */
  bahasa: Bahasa;
  gantiBahasa: (b: Bahasa) => void;
}

const AppKonteks = createContext<NilaiApp | undefined>(undefined);

export function useApp(): NilaiApp {
  const v = useContext(AppKonteks);
  if (!v) throw new Error("useApp di luar AppProvider");
  return v;
}

const KUNCI_DOMPET = "kocok:dompet-terakhir";

export function AppProvider({ children }: { children: ReactNode }) {
  const j = JARINGAN;
  const pub = useMemo(() => buatClient(j), [j]);
  const simpan = useMemo(buatPenyimpanan, []);
  const [dompet, setDompet] = useState<Dompet | undefined>();
  const [pilihanDompet, setPilihan] = useState<InfoDompet[] | undefined>();
  const [pesanDompet, setPesan] = useState<string | undefined>();
  const [tanpaDompet, setTanpaDompet] = useState(false);
  const tungguPilihan = useRef<((info: InfoDompet | undefined) => void) | undefined>(undefined);
  const [bahasa, setBahasa] = useState<Bahasa>(bahasaAktif);
  useEffect(() => {
    document.documentElement.lang = bahasa;
  }, [bahasa]);
  const gantiBahasa = useCallback((b: Bahasa) => {
    // bahasa aktif diganti sebelum render, karena semua teks dibaca dari kamus saat dibuat
    aturBahasa(b);
    simpanBahasa(b);
    setBahasa(b);
  }, []);

  const pakai = useCallback(
    async (info: InfoDompet): Promise<Dompet> => {
      const { akun, wallet } = await sambung(info.provider, j);
      const chainId = await jaringanDompet(info.provider);
      const d = { info, akun, wallet, chainId };
      setDompet(d);
      simpan.setItem(KUNCI_DOMPET, info.id);
      return d;
    },
    [j, simpan],
  );

  const sambungDompet = useCallback(async () => {
    setPesan(undefined);
    setTanpaDompet(false);
    const daftar = await cariDompet();
    if (daftar.length === 0) {
      setTanpaDompet(true);
      return undefined;
    }
    let info: InfoDompet | undefined = daftar[0];
    if (daftar.length > 1) {
      setPilihan(daftar);
      info = await new Promise<InfoDompet | undefined>((resolve) => (tungguPilihan.current = resolve));
      setPilihan(undefined);
    }
    if (!info) return undefined;
    try {
      return await pakai(info);
    } catch (err) {
      setPesan(terjemahkanGalat(err));
      return undefined;
    }
  }, [pakai]);

  const pilihDompet = useCallback((info: InfoDompet | undefined) => tungguPilihan.current?.(info), []);
  const putus = useCallback(() => setDompet(undefined), []);

  // sambung ulang diam-diam kalau dompet yang sama sudah pernah diizinkan (eth_accounts tidak memunculkan jendela)
  useEffect(() => {
    const terakhir = simpan.getItem(KUNCI_DOMPET);
    if (!terakhir) return;
    void cariDompet().then(async (daftar) => {
      const info = daftar.find((d) => d.id === terakhir);
      if (!info) return;
      const akun = (await info.provider.request({ method: "eth_accounts" })) as string[];
      if (akun.length > 0) await pakai(info).catch(() => undefined);
    });
  }, [pakai, simpan]);

  // ikuti perubahan akun dan jaringan di dompet
  useEffect(() => {
    const p = dompet?.info.provider as (EIP1193Provider & { removeListener?: (e: string, f: () => void) => void }) | undefined;
    if (!p?.on) return;
    const muatUlang = () => void pakai(dompet!.info).catch(() => setDompet(undefined));
    p.on("accountsChanged", muatUlang);
    p.on("chainChanged", muatUlang);
    return () => {
      p.removeListener?.("accountsChanged", muatUlang);
      p.removeListener?.("chainChanged", muatUlang);
    };
  }, [dompet, pakai]);

  const nilai = { j, pub, simpan, dompet, pilihanDompet, pesanDompet, tanpaDompet, sambungDompet, pilihDompet, putus, bahasa, gantiBahasa };
  return <AppKonteks.Provider value={nilai}>{children}</AppKonteks.Provider>;
}

export interface Penjalan {
  status: StatusLangkah | undefined;
  galat: string | undefined;
  sibuk: boolean;
  tidakStabil: boolean;
  /** Penanda aksi yang terakhir dijalankan (misalnya "gabung"), supaya statusnya tidak terbawa ke tombol aksi lain. */
  kunci: string | undefined;
  jalankan: (fn: (ctx: Konteks) => Promise<unknown>, kunci?: string) => Promise<boolean>;
  /** Menjalankan ulang aksi terakhir (tombol "Coba lagi"). */
  ulangi: () => Promise<boolean>;
  reset: () => void;
}

/** Menjalankan aksi: sambung dompet dulu kalau belum, pindah jaringan kalau salah, lalu melaporkan langkah.
 *  Status hanya milik akun dan grup yang sedang tampil: begitu akun di dompet berganti atau pindah grup,
 *  status lama hilang, dan laporan terlambat dari aksi akun lama diabaikan (logika/penjalan.ts). */
export function usePenjalan(grup?: bigint): Penjalan {
  const app = useApp();
  const akun = app.dompet?.akun;
  const lingkup = useMemo(() => ({ akun, grup: grup?.toString() }), [akun, grup]);
  const [k, kirim] = useReducer(kurangiPenjalan, lingkup, awalPenjalan);
  // render pertama sesudah akun berganti sudah tidak menampilkan status lama, sebelum efek di bawah menyinkronkan
  const basi = perluReset(k.lingkup, lingkup);
  useEffect(() => kirim({ jenis: "lingkup", lingkup }), [lingkup]);
  const generasi = useRef(k.generasi);
  generasi.current = basi ? k.generasi + 1 : k.generasi;
  const terakhir = useRef<{ fn: (ctx: Konteks) => Promise<unknown>; kunci?: string } | undefined>(undefined);

  const jalankan = useCallback(
    async (fn: (ctx: Konteks) => Promise<unknown>, kunciAksi?: string) => {
      terakhir.current = { fn, kunci: kunciAksi };
      const g = generasi.current;
      kirim({ jenis: "mulai", generasi: g, kunci: kunciAksi });
      try {
        let d = app.dompet ?? (await app.sambungDompet());
        if (!d) return false;
        if (d.chainId !== app.j.chainId) {
          await pindahJaringan(d.info.provider, app.j);
          const chainBaru = await jaringanDompet(d.info.provider);
          if (chainBaru !== app.j.chainId) throw new GalatAksi(kamus().galat.pindahJaringan(app.j.label));
          const baru = await sambung(d.info.provider, app.j);
          d = { ...d, ...baru, chainId: chainBaru };
        }
        const lapor = (status: StatusLangkah) => kirim({ jenis: "lapor", generasi: g, status });
        await fn({ pub: app.pub, wallet: d.wallet, akun: d.akun, j: app.j, simpan: app.simpan, lapor });
        return true;
      } catch (err) {
        const galat = err instanceof GalatAksi ? err.message : terjemahkanGalat(err);
        kirim({ jenis: "gagal", generasi: g, galat, tidakStabil: err instanceof DompetTidakStabil });
        return false;
      } finally {
        kirim({ jenis: "selesai", generasi: g });
      }
    },
    [app],
  );

  const reset = useCallback(() => kirim({ jenis: "reset" }), []);
  const ulangi = useCallback(
    () => (terakhir.current ? jalankan(terakhir.current.fn, terakhir.current.kunci) : Promise.resolve(false)),
    [jalankan],
  );

  if (basi) {
    return { status: undefined, galat: undefined, sibuk: false, tidakStabil: false, kunci: undefined, jalankan, ulangi, reset };
  }
  return { status: k.status, galat: k.galat, sibuk: k.sibuk, tidakStabil: k.tidakStabil, kunci: k.kunci, jalankan, ulangi, reset };
}

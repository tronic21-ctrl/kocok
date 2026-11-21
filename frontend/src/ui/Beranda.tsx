// Beranda. Jalan utama: tautan undangan atau nomor grup. "Grupku" dipindai di latar belakang tanpa mengunci layar.
// Penangkal R3-1: begitu dompet tersambung dan ada amplop yang harus dibuka, tombol "Buka amplop" langsung tampil
// paling atas dan siap ditekan.
import { useEffect, useState } from "react";
import { bukaAmplop } from "../chain/aksi.ts";
import { bacaAnggota, bacaGrup, pindaiGrupku, waktuBlok } from "../chain/baca.ts";
import { kamus } from "../bahasa/index.ts";
import { daftarAksi, faseGrup, wouldBeFined, type Aksi } from "../logika/aturan.ts";
import { singkatAlamat } from "../logika/format.ts";
import { namaGrup } from "../logika/nama.ts";
import type { Grup } from "../logika/tipe.ts";
import { Bilah, BlokAksi, PeringatanAmplop, PilihDompet, propsTekan, Status, StatusTransaksi } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";

interface RingkasGrup {
  grup: Grup;
  aksi: Aksi | undefined;
}

/** Keadaan singkat di daftar Grupku. Yang perlu tindakan anggota diawali "!" (teksnya di kamus ui.beranda.singkat). */
const JENIS_SINGKAT: Record<Aksi["jenis"], "perhatian" | "biasa"> = {
  buka: "perhatian",
  setor: "perhatian",
  kocok: "biasa",
  "tarik-hadiah": "biasa",
  "tarik-sisa": "biasa",
  gabung: "biasa",
  keluar: "biasa",
};
const singkat = (jenis: Aksi["jenis"]) => ({ teks: kamus().ui.beranda.singkat[jenis], jenis: JENIS_SINGKAT[jenis] });

export function Beranda() {
  const { pub, j, simpan, dompet, sambungDompet } = useApp();
  const penjalan = usePenjalan();
  const [nomor, setNomor] = useState("");
  const [progres, setProgres] = useState<number | undefined>();
  const [grupku, setGrupku] = useState<RingkasGrup[]>([]);
  const [muatUlang, setMuatUlang] = useState(0);
  const [sekarang, setSekarang] = useState<bigint>(0n);

  // pindai grupku di latar belakang; layar tetap bisa dipakai selama pemindaian
  useEffect(() => {
    if (!dompet) return;
    let hidup = true;
    setProgres(0);
    void (async () => {
      try {
        const ids = await pindaiGrupku(pub, j, dompet.akun, simpan, (p) => hidup && setProgres(p));
        const w = await waktuBlok(pub);
        const hasil: RingkasGrup[] = [];
        for (const id of ids.slice(0, 20)) {
          const g = await bacaGrup(pub, j, id, simpan);
          const m = await bacaAnggota(pub, j, id, dompet.akun);
          if (!m.joined) continue; // sudah keluar
          // calon tunggal baru terlihat dari daftar lengkap (yang lain mungkin masuk antrean saat kocok), jadi daftar
          // anggota hanya dibaca saat fase buka dan amplop orang ini belum dibuka
          const perluSemua = faseGrup(g, w.waktu) === "buka" && wouldBeFined(m, g.round);
          const semua = perluSemua ? await Promise.all(g.members.map((a) => bacaAnggota(pub, j, id, a))) : undefined;
          const aksi = daftarAksi(g, m, w.waktu, false, semua).find((a) => a.utama);
          hasil.push({ grup: g, aksi });
        }
        if (hidup) {
          setGrupku(hasil);
          setSekarang(w.waktu);
          setProgres(undefined);
        }
      } catch {
        if (hidup) setProgres(undefined);
      }
    })();
    return () => {
      hidup = false;
    };
  }, [dompet, pub, j, simpan, muatUlang]);

  const mendesak = grupku.find((r) => r.aksi?.jenis === "buka");
  const t = kamus().ui;
  const b = t.beranda;
  const bukaGrup = () => {
    const n = nomor.trim();
    if (/^\d+$/.test(n)) location.hash = `#/grup/${n}`;
  };

  return (
    <>
      <Bilah merek judul="Kocok" sub={j.label} />
      <main className="isi">
        {/* amplop yang harus dibuka tetap paling atas; tagline mengalah */}
        {!mendesak?.aksi && <p className="sisa tagline">{b.tagline}</p>}
        {mendesak?.aksi && (
          <section>
            <p className="sisa">{b.amplopBelum}</p>
            <p className="batas">{b.grupPutaran(mendesak.grup.id.toString(), mendesak.grup.round)}</p>
            <BlokAksi
              aksi={mendesak.aksi}
              penjalan={penjalan}
              status={<StatusTransaksi penjalan={penjalan} />}
              onTekan={() => void penjalan.jalankan((ctx) => bukaAmplop(ctx, mendesak.grup)).then(() => setMuatUlang((n) => n + 1))}
            />
            <PeringatanAmplop />
          </section>
        )}
        {/* setelah amplop dibuka, bagian di atas hilang, tapi statusnya tetap tampil */}
        {!mendesak?.aksi && (penjalan.status || penjalan.galat) && (
          <section>
            <StatusTransaksi penjalan={penjalan} />
          </section>
        )}

        {!dompet && (
          <section>
            <p className="petunjuk">{b.sambungPetunjuk}</p>
            <button className="utama" onClick={() => void sambungDompet()}>{t.sambungDompet}</button>
            <PilihDompet />
          </section>
        )}

        <section>
          <h2>{b.bukaGrup}</h2>
          <p className="sub">{b.bukaGrupSub}</p>
          <div className="baris-cari">
            <input type="text" inputMode="numeric" placeholder={b.nomorGrup} value={nomor} onChange={(e) => setNomor(e.target.value)} aria-label={b.nomorGrup} />
            <button className={dompet && !mendesak ? "utama" : "kedua"} style={{ minHeight: 52 }} onClick={bukaGrup}>{b.buka}</button>
          </div>
        </section>

        {dompet && (
          <section className="kartu">
            <h2>{b.grupku}</h2>
            <p className="sub">{b.dompet(singkatAlamat(dompet.akun))}</p>
            {progres !== undefined && <p className="progres">{b.mencari(progres)}</p>}
            {progres === undefined && grupku.length === 0 && <p className="sub">{b.belumAda}</p>}
            <ul className="daftar">
              {grupku.map(({ grup, aksi }) => (
                <li key={grup.id.toString()} {...propsTekan(() => (location.hash = `#/grup/${grup.id}`))}>
                  <span className="inisial">{grup.id.toString()}</span>
                  <span className="nama">
                    <b>{namaGrup(simpan, j.chainId, grup.id) ?? t.grup(grup.id.toString())}</b>
                    <small>{b.fase[faseGrup(grup, sekarang)]}</small>
                  </span>
                  {aksi ? <Status status={singkat(aksi.jenis)} kelas="kanan" /> : <span className="kanan">{b.lihat} &#8250;</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="kartu">
          <ul className="daftar">
            <li {...propsTekan(() => (location.hash = "#/buat"))}><span className="nama"><b>{b.buatGrup}</b><small>{b.untukKetua}</small></span><span className="kanan">&#8250;</span></li>
            <li {...propsTekan(() => (location.hash = "#/tautkan"))}><span className="nama"><b>{b.telegram}</b><small>{b.telegramSub}</small></span><span className="kanan">&#8250;</span></li>
            {j.tokenUji && (
              <li {...propsTekan(() => (location.hash = "#/token-uji"))}><span className="nama"><b>{b.tokenUji}</b><small>{b.tokenUjiSub}</small></span><span className="kanan">&#8250;</span></li>
            )}
          </ul>
        </section>
      </main>
    </>
  );
}

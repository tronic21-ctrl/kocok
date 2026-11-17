// Beranda. Jalan utama: tautan undangan atau nomor grup. "Grupku" dipindai di latar belakang tanpa mengunci layar.
// Penangkal R3-1: begitu dompet tersambung dan ada amplop yang harus dibuka, tombol "Buka amplop" langsung tampil
// paling atas dan siap ditekan.
import { useEffect, useState } from "react";
import { bukaAmplop } from "../chain/aksi.ts";
import { bacaAnggota, bacaGrup, pindaiGrupku, waktuBlok } from "../chain/baca.ts";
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

const TEKS_FASE: Record<ReturnType<typeof faseGrup>, string> = {
  "menunggu-anggota": "Menunggu anggota",
  setor: "Waktu setor",
  buka: "Waktu buka amplop",
  "siap-dikocok": "Menunggu kocok",
  selesai: "Selesai",
};

/** Keadaan singkat di daftar Grupku. Yang perlu tindakan anggota diawali "!". */
const SINGKAT: Record<Aksi["jenis"], { teks: string; jenis: "perhatian" | "biasa" }> = {
  buka: { teks: "! Buka amplop", jenis: "perhatian" },
  setor: { teks: "! Belum setor", jenis: "perhatian" },
  kocok: { teks: "Siap dikocok", jenis: "biasa" },
  "tarik-hadiah": { teks: "Hadiah bisa ditarik", jenis: "biasa" },
  "tarik-sisa": { teks: "Tarik sisa uang", jenis: "biasa" },
  gabung: { teks: "Bisa gabung", jenis: "biasa" },
  keluar: { teks: "Menunggu anggota", jenis: "biasa" },
};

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
  const bukaGrup = () => {
    const n = nomor.trim();
    if (/^\d+$/.test(n)) location.hash = `#/grup/${n}`;
  };

  return (
    <>
      <Bilah merek judul="Kocok" sub={j.label} />
      <main className="isi">
        {/* amplop yang harus dibuka tetap paling atas; tagline mengalah */}
        {!mendesak?.aksi && <p className="sisa tagline">Arisan yang uangnya tidak bisa dibawa kabur</p>}
        {mendesak?.aksi && (
          <section>
            <p className="sisa">Amplopmu belum dibuka</p>
            <p className="batas">Grup {mendesak.grup.id.toString()}, putaran {mendesak.grup.round}</p>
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
            <p className="petunjuk">Sambungkan dompet untuk melihat grupmu, setor, dan buka amplop.</p>
            <button className="utama" onClick={() => void sambungDompet()}>Sambung dompet</button>
            <PilihDompet />
          </section>
        )}

        <section>
          <h2>Buka grup</h2>
          <p className="sub">Buka tautan undangan dari ketua, atau tulis nomor grupnya di sini.</p>
          <div className="baris-cari">
            <input type="text" inputMode="numeric" placeholder="Nomor grup" value={nomor} onChange={(e) => setNomor(e.target.value)} aria-label="Nomor grup" />
            <button className={dompet && !mendesak ? "utama" : "kedua"} style={{ minHeight: 52 }} onClick={bukaGrup}>Buka</button>
          </div>
        </section>

        {dompet && (
          <section className="kartu">
            <h2>Grupku</h2>
            <p className="sub">Dompet {singkatAlamat(dompet.akun)}</p>
            {progres !== undefined && <p className="progres">Mencari grupmu... {progres}%</p>}
            {progres === undefined && grupku.length === 0 && <p className="sub">Belum ada grup. Minta tautan undangan dari ketua arisan.</p>}
            <ul className="daftar">
              {grupku.map(({ grup, aksi }) => (
                <li key={grup.id.toString()} {...propsTekan(() => (location.hash = `#/grup/${grup.id}`))}>
                  <span className="inisial">{grup.id.toString()}</span>
                  <span className="nama">
                    <b>{namaGrup(simpan, j.chainId, grup.id) ?? `Grup ${grup.id}`}</b>
                    <small>{TEKS_FASE[faseGrup(grup, sekarang)]}</small>
                  </span>
                  {aksi ? <Status status={SINGKAT[aksi.jenis]} kelas="kanan" /> : <span className="kanan">Lihat &#8250;</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="kartu">
          <ul className="daftar">
            <li {...propsTekan(() => (location.hash = "#/buat"))}><span className="nama"><b>Buat grup baru</b><small>Untuk ketua arisan</small></span><span className="kanan">&#8250;</span></li>
            <li {...propsTekan(() => (location.hash = "#/tautkan"))}><span className="nama"><b>Pengingat lewat Telegram</b><small>Tautkan dompetmu ke @kocok_arisan_bot</small></span><span className="kanan">&#8250;</span></li>
            {j.tokenUji && (
              <li {...propsTekan(() => (location.hash = "#/token-uji"))}><span className="nama"><b>Token uji</b><small>Hanya untuk uji coba, tidak bernilai</small></span><span className="kanan">&#8250;</span></li>
            )}
          </ul>
        </section>
      </main>
    </>
  );
}

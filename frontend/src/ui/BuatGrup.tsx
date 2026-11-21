// Buat grup. Coverage 100% bawaan, coverage lebih rendah di "Mode lanjutan" dengan penjelasan risikonya.
// Batas fase dari kontrak ditampilkan, ada peringatan fase di bawah 24 jam dan durasi total grup.
// Semua kolom angka dibaca dengan parser yang sama dengan bot (logika/masukan.ts): titik ribuan, koma desimal
// (bahasa Inggris: koma ribuan, titik desimal). Setiap isian disimpan bersama bahasa saat diketik, jadi mengganti bahasa
// menulis ulang angkanya dalam format bahasa baru tanpa mengubah nilainya ("1.000" menjadi "1,000", bukan 1).
// Sebelum tombol "Buat grup", angka grup diulang dalam kalimat supaya ketua bisa mengecek sekali lagi.
import { useEffect, useMemo, useState } from "react";
import { kamus } from "../bahasa/index.ts";
import { buatGrup } from "../chain/aksi.ts";
import { bacaBatas, bacaMinCoverage } from "../chain/baca.ts";
import { periksaGrup, ringkasanGrup } from "../logika/aturan.ts";
import { teksAturanDenda } from "../logika/bukubesar.ts";
import { angka, DESIMAL, durasi, persen, simbolToken } from "../logika/format.ts";
import { awalDurasi, bacaAngka, chipTersorot, isianDalam, ketikDurasi, pilihChip, type HasilAngka, type IsianBerbahasa, type PilihanDurasi } from "../logika/masukan.ts";
import { simpanNamaGrup } from "../logika/nama.ts";
import { Bilah, Pemberitahuan, PilihDompet, StatusTransaksi } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";

const HARI = 86_400n;

/** Pesan salah ketik di bawah kolom, kalau ada. */
function GalatIsian({ pesan }: { pesan: string | undefined }) {
  return pesan ? <small className="status-perhatian">! {pesan}</small> : null;
}

const pesanDari = (h: HasilAngka | undefined) => (h && !h.ok ? h.pesan : undefined);

/** Isian angka yang disimpan bersama bahasa saat diketik. Yang tampil selalu dalam format bahasa sekarang dengan nilai
 *  yang sama (logika/masukan.ts isianDalam), jadi teks lama tidak pernah dibaca ulang dengan aturan bahasa baru. */
function useIsianAngka(awal: string, desimal: number): [string, (teks: string) => void] {
  const { bahasa } = useApp();
  const [isian, setIsian] = useState<IsianBerbahasa>(() => ({ teks: awal, bahasa }));
  return [isianDalam(isian, bahasa, desimal), (teks) => setIsian({ teks, bahasa })];
}

function PilihFase({
  nilai,
  ubah,
  pilihan,
  galat,
  setGalat,
}: {
  nilai: bigint;
  ubah: (v: bigint) => void;
  pilihan: bigint[];
  galat: string | undefined;
  setGalat: (g: string | undefined) => void;
}) {
  // nilai yang dikirim selalu sama dengan yang terlihat: chip tersorot, atau isi kolom "Lainnya" yang benar
  const { bahasa } = useApp();
  const t = kamus().ui.buat;
  const [isian, setIsian] = useState<PilihanDurasi>(() => awalDurasi(nilai));
  const [bahasaLain, setBahasaLain] = useState(bahasa);
  const terapkan = (baru: PilihanDurasi) => {
    setIsian(baru);
    setBahasaLain(bahasa);
    setGalat(baru.galat);
    ubah(baru.nilai);
  };
  // bahasa diganti: isi "Lainnya" ditulis ulang dalam bahasa baru (angka dan satuannya), nilainya tetap, dan pesan
  // salahnya ikut bahasa baru
  const lain = isianDalam({ teks: isian.lain, bahasa: bahasaLain }, bahasa);
  useEffect(() => {
    if (bahasaLain !== bahasa && isian.lain.trim()) terapkan(ketikDurasi(isian, lain, bahasa));
  }, [bahasa]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="pilihan">
        {pilihan.map((p) => (
          <button key={p.toString()} type="button" aria-pressed={chipTersorot(isian, p)} onClick={() => terapkan(pilihChip(p))}>
            {durasi(p)}
          </button>
        ))}
      </div>
      {/* tanpa inputMode angka: satuan (hari, jam, menit) harus bisa diketik */}
      <input
        type="text"
        placeholder={t.lainnya}
        value={lain}
        onChange={(e) => terapkan(ketikDurasi(isian, e.target.value, bahasa))}
        aria-label={t.lainnyaLabel}
        aria-invalid={galat ? true : undefined}
      />
      <small>{t.lainnyaBantuan}</small>
      <GalatIsian pesan={galat} />
    </>
  );
}

export function BuatGrup() {
  const { pub, j, dompet, simpan, bahasa } = useApp();
  const penjalan = usePenjalan();
  const t = kamus().ui.buat;
  const [size, setSize] = useIsianAngka("5", 0);
  const [setoran, setSetoran] = useIsianAngka("100", DESIMAL);
  const [jaminan, setJaminan] = useIsianAngka("", DESIMAL);
  const [period, setPeriod] = useState(3n * HARI);
  const [reveal, setReveal] = useState(HARI);
  const [galatSetor, setGalatSetor] = useState<string | undefined>();
  const [galatBuka, setGalatBuka] = useState<string | undefined>();
  const [fee, setFee] = useIsianAngka("1", 2);
  const [coverage, setCoverage] = useIsianAngka("100", 2);
  const [batas, setBatas] = useState<{ minPeriod: bigint; minRevealWindow: bigint } | undefined>();
  const [minCov, setMinCov] = useState<number | undefined>();
  const [idBaru, setIdBaru] = useState<bigint | undefined>();
  const [nama, setNama] = useState("");

  // setiap kolom dibaca sekali di sini; hasilnya dipakai untuk pesan, pemeriksaan, dan ringkasan
  const baca = useMemo(
    () => ({
      size: bacaAngka(size, 0, bahasa),
      setoran: bacaAngka(setoran, DESIMAL, bahasa),
      jaminan: jaminan.trim() === "" ? undefined : bacaAngka(jaminan, DESIMAL, bahasa),
      fee: bacaAngka(fee, 2, bahasa), // persen dengan 2 desimal = basis poin
      coverage: bacaAngka(coverage, 2, bahasa),
    }),
    [size, setoran, jaminan, fee, coverage, bahasa],
  );
  const adaSalahKetik =
    Object.values(baca).some((h) => h !== undefined && !h.ok) || galatSetor !== undefined || galatBuka !== undefined;
  const nilai = (h: HasilAngka | undefined, cadangan: bigint) => (h?.ok ? h.nilai : cadangan);

  const ukuran = baca.size.ok && baca.size.nilai <= 100n ? Number(baca.size.nilai) : 0;
  useEffect(() => {
    if (ukuran >= 3 && ukuran <= 20) void bacaMinCoverage(pub, j, ukuran).then(setMinCov).catch(() => undefined);
  }, [pub, j, ukuran]);
  useEffect(() => {
    void bacaBatas(pub, j).then(setBatas).catch(() => undefined);
  }, [pub, j]);

  const input = useMemo(() => {
    const contribution = nilai(baca.setoran, 0n);
    return {
      size: ukuran,
      contribution,
      minCollateral: nilai(baca.jaminan, contribution),
      period,
      revealWindow: reveal,
      feeBps: Number(nilai(baca.fee, 0n)),
      coverageBps: Number(nilai(baca.coverage, 0n)),
    };
  }, [baca, ukuran, period, reveal]);

  const hasil = !adaSalahKetik && batas && minCov !== undefined ? periksaGrup(input, { ...batas, minCoverageBps: minCov }) : undefined;
  const siap = hasil !== undefined && hasil.galat.length === 0;

  const kirim = () =>
    void penjalan.jalankan(async (ctx) => {
      const id = await buatGrup(ctx, input);
      if (nama.trim()) simpanNamaGrup(simpan, j.chainId, id, nama);
      setIdBaru(id);
    });

  if (idBaru !== undefined) {
    const tautan = `${location.origin}${location.pathname}#/grup/${idBaru}`;
    return (
      <>
        <Bilah judul={t.sudahDibuat} sub={t.nomorGrup(idBaru.toString())} kembali />
        <main className="isi">
          <p className="sisa">{t.siap(nama.trim() || kamus().ui.grup(idBaru.toString()))}</p>
          <p className="batas">{t.kirimKeAnggota(input.size)}</p>
          <button className="utama" onClick={() => void navigator.clipboard?.writeText(tautan)}>{kamus().ui.salinUndangan}</button>
          <p className="akibat">{t.ketuaGabung}</p>
          <p>
            <a href={`https://wa.me/?text=${encodeURIComponent(t.ajakWa(idBaru.toString(), tautan))}`} target="_blank" rel="noreferrer">{kamus().ui.kirimWa}</a>
          </p>
          <p><a href={`#/grup/${idBaru}`}>{t.bukaGrup(idBaru.toString())}</a></p>
        </main>
      </>
    );
  }

  return (
    <>
      <Bilah judul={t.judul} sub={t.sub} kembali />
      <main className="isi">
        <label className="isian">
          <span>{t.nama}</span>
          <input type="text" maxLength={30} placeholder={t.namaContoh} value={nama} onChange={(e) => setNama(e.target.value)} />
          <small>{t.namaBantuan}</small>
        </label>
        <label className="isian">
          <span>{t.ukuran}</span>
          <input type="text" inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value)} aria-invalid={!baca.size.ok || undefined} />
          <small>{t.ukuranBantuan}</small>
          <GalatIsian pesan={pesanDari(baca.size)} />
        </label>
        <label className="isian">
          <span>{t.setoran(simbolToken())}</span>
          <input type="text" inputMode="decimal" value={setoran} onChange={(e) => setSetoran(e.target.value)} aria-invalid={!baca.setoran.ok || undefined} />
          <small>{t.setoranBantuan}</small>
          <GalatIsian pesan={pesanDari(baca.setoran)} />
        </label>
        <label className="isian">
          <span>{t.jaminan(simbolToken())}</span>
          <input
            type="text"
            inputMode="decimal"
            placeholder={t.samaSetoran(baca.setoran.ok ? angka(baca.setoran.nilai, DESIMAL, DESIMAL) : undefined)}
            value={jaminan}
            onChange={(e) => setJaminan(e.target.value)}
            aria-invalid={(baca.jaminan && !baca.jaminan.ok) || undefined}
          />
          <small>{t.jaminanBantuan}</small>
          <GalatIsian pesan={pesanDari(baca.jaminan)} />
        </label>

        <div className="isian">
          <span><b>{t.waktuSetor}</b></span>
          <PilihFase nilai={period} ubah={setPeriod} pilihan={[HARI, 3n * HARI, 7n * HARI]} galat={galatSetor} setGalat={setGalatSetor} />
          <small className="kecil">{t.palingCepat(batas ? durasi(batas.minPeriod) : "...")}</small>
        </div>
        <div className="isian">
          <span><b>{t.waktuBuka}</b></span>
          <PilihFase nilai={reveal} ubah={setReveal} pilihan={[HARI, 2n * HARI, 3n * HARI]} galat={galatBuka} setGalat={setGalatBuka} />
          <small className="kecil">{t.palingCepat(batas ? durasi(batas.minRevealWindow) : "...")}</small>
        </div>

        <label className="isian">
          <span>{t.upah}</span>
          <input type="text" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} aria-invalid={!baca.fee.ok || undefined} />
          <small>{t.upahBantuan}</small>
          <GalatIsian pesan={pesanDari(baca.fee)} />
        </label>

        <p className="catatan">
          {t.jaminanPemenang}{" "}
          <b>
            {baca.coverage.ok
              ? `${persen(Number(baca.coverage.nilai))}${baca.coverage.nilai === 10_000n ? t.palingAman : ""}`
              : t.belumBenar}
          </b>
        </p>
        <details open={!baca.coverage.ok || undefined}>
          <summary>{t.lanjutan}</summary>
          <label className="isian">
            <span>{t.coverage}</span>
            <input type="text" inputMode="decimal" value={coverage} onChange={(e) => setCoverage(e.target.value)} aria-invalid={!baca.coverage.ok || undefined} />
            <small>
              {t.coverageBantuan} {t.coverageMin(size, minCov !== undefined ? persen(minCov) : "...")}
            </small>
            <GalatIsian pesan={pesanDari(baca.coverage)} />
          </label>
        </details>

        {/* angka form yang salah bukan soal keamanan dan tidak membuat rugi (tombol Buat grup hanya mati): Perhatian */}
        {adaSalahKetik && (
          <Pemberitahuan tingkat="perhatian"><p>{t.adaSalah}</p></Pemberitahuan>
        )}
        {hasil && hasil.galat.length > 0 && (
          <Pemberitahuan tingkat="perhatian">{hasil.galat.map((g) => <p key={g}>{g}</p>)}</Pemberitahuan>
        )}
        {hasil && hasil.peringatan.length > 0 && (
          <Pemberitahuan tingkat="perhatian">{hasil.peringatan.map((p) => <p key={p}>{p}</p>)}</Pemberitahuan>
        )}

        <div style={{ marginTop: 24 }}>
          {siap && hasil && (
            <section className="ringkasan" aria-label={t.ringkasan}>
              <h2>{t.periksa}</h2>
              <ul className="daftar">
                {[...ringkasanGrup(input), hasil.lamaArisan].map((k) => <li key={k}><span className="nama">{k}</span></li>)}
              </ul>
            </section>
          )}
          {/* aturan denda antrean disebut sebelum grup dibuat, bukan baru saat denda dipotong (temuan 12) */}
          <p className="catatan">{teksAturanDenda()}</p>
          <p className="petunjuk">{dompet ? t.tidakBisaDiubah : t.sambungUntukBuat}</p>
          <button className="utama" disabled={penjalan.sibuk || !siap} onClick={kirim}>
            {penjalan.sibuk ? kamus().ui.menunggu : dompet ? t.tombol : t.tombolSambung}
          </button>
          <p className="akibat">{t.tanpaUang}</p>
          <StatusTransaksi penjalan={penjalan} />
          <PilihDompet />
        </div>
      </main>
    </>
  );
}

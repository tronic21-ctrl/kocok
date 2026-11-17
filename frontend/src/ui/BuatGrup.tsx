// Buat grup. Coverage 100% bawaan, coverage lebih rendah di "Mode lanjutan" dengan penjelasan risikonya.
// Batas fase dari kontrak ditampilkan, ada peringatan fase di bawah 24 jam dan durasi total grup.
// Semua kolom angka dibaca dengan parser yang sama dengan bot (logika/masukan.ts): titik ribuan, koma desimal.
// Sebelum tombol "Buat grup", angka grup diulang dalam kalimat supaya ketua bisa mengecek sekali lagi.
import { useEffect, useMemo, useState } from "react";
import { buatGrup } from "../chain/aksi.ts";
import { bacaBatas, bacaMinCoverage } from "../chain/baca.ts";
import { kalimatLamaGrup, periksaGrup, ringkasanGrup } from "../logika/aturan.ts";
import { ATURAN_DENDA_ANTREAN } from "../logika/bukubesar.ts";
import { angka, DESIMAL, durasi, persen, simbolToken } from "../logika/format.ts";
import { awalDurasi, bacaAngka, chipTersorot, ketikDurasi, pilihChip, type HasilAngka, type PilihanDurasi } from "../logika/masukan.ts";
import { simpanNamaGrup } from "../logika/nama.ts";
import { Bilah, Pemberitahuan, PilihDompet, StatusTransaksi } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";

const HARI = 86_400n;

/** Pesan salah ketik di bawah kolom, kalau ada. */
function GalatIsian({ pesan }: { pesan: string | undefined }) {
  return pesan ? <small className="status-perhatian">! {pesan}</small> : null;
}

const pesanDari = (h: HasilAngka | undefined) => (h && !h.ok ? h.pesan : undefined);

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
  const [isian, setIsian] = useState<PilihanDurasi>(() => awalDurasi(nilai));
  const terapkan = (baru: PilihanDurasi) => {
    setIsian(baru);
    setGalat(baru.galat);
    ubah(baru.nilai);
  };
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
        placeholder="Lainnya, misal 2 hari"
        value={isian.lain}
        onChange={(e) => terapkan(ketikDurasi(isian, e.target.value))}
        aria-label="Lama waktu lainnya, dengan satuan menit, jam, atau hari"
        aria-invalid={galat ? true : undefined}
      />
      <small>Lainnya: tulis angka dan satuan, misalnya 2 hari, 1 jam, atau 30 menit.</small>
      <GalatIsian pesan={galat} />
    </>
  );
}

export function BuatGrup() {
  const { pub, j, dompet, simpan } = useApp();
  const penjalan = usePenjalan();
  const [size, setSize] = useState("5");
  const [setoran, setSetoran] = useState("100");
  const [jaminan, setJaminan] = useState("");
  const [period, setPeriod] = useState(3n * HARI);
  const [reveal, setReveal] = useState(HARI);
  const [galatSetor, setGalatSetor] = useState<string | undefined>();
  const [galatBuka, setGalatBuka] = useState<string | undefined>();
  const [fee, setFee] = useState("1");
  const [coverage, setCoverage] = useState("100");
  const [batas, setBatas] = useState<{ minPeriod: bigint; minRevealWindow: bigint } | undefined>();
  const [minCov, setMinCov] = useState<number | undefined>();
  const [idBaru, setIdBaru] = useState<bigint | undefined>();
  const [nama, setNama] = useState("");

  // setiap kolom dibaca sekali di sini; hasilnya dipakai untuk pesan, pemeriksaan, dan ringkasan
  const baca = useMemo(
    () => ({
      size: bacaAngka(size, 0),
      setoran: bacaAngka(setoran, DESIMAL),
      jaminan: jaminan.trim() === "" ? undefined : bacaAngka(jaminan, DESIMAL),
      fee: bacaAngka(fee, 2), // persen dengan 2 desimal = basis poin
      coverage: bacaAngka(coverage, 2),
    }),
    [size, setoran, jaminan, fee, coverage],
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
  const lamaArisan = kalimatLamaGrup(input);
  const kotakPeringatan = hasil ? hasil.peringatan.filter((p) => p !== lamaArisan) : [];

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
        <Bilah judul="Grup sudah dibuat" sub={`Nomor grup ${idBaru}`} kembali />
        <main className="isi">
          <p className="sisa">{nama.trim() || `Grup ${idBaru}`} siap</p>
          <p className="batas">Kirim tautan ini ke anggota. Arisan mulai begitu {input.size} orang sudah gabung.</p>
          <button className="utama" onClick={() => void navigator.clipboard?.writeText(tautan)}>Salin tautan undangan</button>
          <p className="akibat">Ketua juga harus gabung sendiri lewat tautan ini kalau ikut arisan.</p>
          <p>
            <a href={`https://wa.me/?text=${encodeURIComponent(`Ayo ikut arisan Kocok grup ${idBaru}: ${tautan}`)}`} target="_blank" rel="noreferrer">Kirim lewat WhatsApp</a>
          </p>
          <p><a href={`#/grup/${idBaru}`}>Buka grup {idBaru.toString()}</a></p>
        </main>
      </>
    );
  }

  return (
    <>
      <Bilah judul="Buat grup baru" sub="Untuk ketua arisan" kembali />
      <main className="isi">
        <label className="isian">
          <span>Nama grup (boleh kosong)</span>
          <input type="text" maxLength={30} placeholder="Misalnya Arisan Papalele Tual" value={nama} onChange={(e) => setNama(e.target.value)} />
          <small>Hanya disimpan di HP ini, tidak dikirim ke jaringan. Anggota bisa memberi nama sendiri di HP masing-masing.</small>
        </label>
        <label className="isian">
          <span>Jumlah anggota</span>
          <input type="text" inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value)} aria-invalid={!baca.size.ok || undefined} />
          <small>3 sampai 20 orang. Jumlah putaran sama dengan jumlah anggota.</small>
          <GalatIsian pesan={pesanDari(baca.size)} />
        </label>
        <label className="isian">
          <span>Setoran per putaran ({simbolToken()})</span>
          <input type="text" inputMode="decimal" value={setoran} onChange={(e) => setSetoran(e.target.value)} aria-invalid={!baca.setoran.ok || undefined} />
          <small>Titik untuk ribuan, koma untuk desimal. Contoh: 1.000 atau 100,5.</small>
          <GalatIsian pesan={pesanDari(baca.setoran)} />
        </label>
        <label className="isian">
          <span>Jaminan minimal ({simbolToken()})</span>
          <input
            type="text"
            inputMode="decimal"
            placeholder={baca.setoran.ok ? `Sama dengan setoran (${angka(baca.setoran.nilai, DESIMAL, DESIMAL)})` : "Sama dengan setoran"}
            value={jaminan}
            onChange={(e) => setJaminan(e.target.value)}
            aria-invalid={(baca.jaminan && !baca.jaminan.ok) || undefined}
          />
          <small>Dititipkan setiap anggota saat gabung. Menutup setoran yang terlewat. Paling sedikit sama dengan setoran.</small>
          <GalatIsian pesan={pesanDari(baca.jaminan)} />
        </label>

        <div className="isian">
          <span><b>Lama waktu setor</b></span>
          <PilihFase nilai={period} ubah={setPeriod} pilihan={[HARI, 3n * HARI, 7n * HARI]} galat={galatSetor} setGalat={setGalatSetor} />
          <small className="kecil">Paling cepat {batas ? durasi(batas.minPeriod) : "..."}.</small>
        </div>
        <div className="isian">
          <span><b>Lama waktu buka amplop</b></span>
          <PilihFase nilai={reveal} ubah={setReveal} pilihan={[HARI, 2n * HARI, 3n * HARI]} galat={galatBuka} setGalat={setGalatBuka} />
          <small className="kecil">Paling cepat {batas ? durasi(batas.minRevealWindow) : "..."}.</small>
        </div>

        <label className="isian">
          <span>Upah kocok (%)</span>
          <input type="text" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} aria-invalid={!baca.fee.ok || undefined} />
          <small>Diambil dari uang terkumpul setiap putaran untuk yang menekan Kocok (biasanya bot Kocok). Paling besar 2%, misalnya 0,5.</small>
          <GalatIsian pesan={pesanDari(baca.fee)} />
        </label>

        <p className="catatan">
          Jaminan pemenang:{" "}
          <b>
            {baca.coverage.ok
              ? `${persen(Number(baca.coverage.nilai))}${baca.coverage.nilai === 10_000n ? " (paling aman)" : ""}`
              : "angkanya belum benar"}
          </b>
        </p>
        <details open={!baca.coverage.ok || undefined}>
          <summary>Mode lanjutan: jaminan pemenang kurang dari 100%</summary>
          <label className="isian">
            <span>Jaminan untuk pemenang (%)</span>
            <input type="text" inputMode="decimal" value={coverage} onChange={(e) => setCoverage(e.target.value)} aria-invalid={!baca.coverage.ok || undefined} />
            <small>
              Bawaan 100%: setelah dapat giliran, sisa setoran pemenang dijamin penuh, jadi tidak ada yang bisa kabur membawa uang orang lain.
              Di bawah 100%, pemenang awal mendapat uang lebih banyak di depan, tapi kalau ia berhenti setor, anggota lain ikut menanggung kekurangannya sampai grup selesai.
              Paling rendah untuk {size} orang: {minCov !== undefined ? persen(minCov) : "..."}.
            </small>
            <GalatIsian pesan={pesanDari(baca.coverage)} />
          </label>
        </details>

        {/* angka form yang salah bukan soal keamanan dan tidak membuat rugi (tombol Buat grup hanya mati): Perhatian */}
        {adaSalahKetik && (
          <Pemberitahuan tingkat="perhatian"><p>Ada angka yang belum benar. Lihat tanda ! di atas.</p></Pemberitahuan>
        )}
        {hasil && hasil.galat.length > 0 && (
          <Pemberitahuan tingkat="perhatian">{hasil.galat.map((g) => <p key={g}>{g}</p>)}</Pemberitahuan>
        )}
        {/* lama arisan bukan peringatan: tampil sebagai baris biasa di "Periksa sekali lagi" */}
        {kotakPeringatan.length > 0 && (
          <Pemberitahuan tingkat="perhatian">{kotakPeringatan.map((p) => <p key={p}>{p}</p>)}</Pemberitahuan>
        )}

        <div style={{ marginTop: 24 }}>
          {siap && (
            <section className="ringkasan" aria-label="Ringkasan grup">
              <h2>Periksa sekali lagi</h2>
              <ul className="daftar">
                {[...ringkasanGrup(input), lamaArisan].map((k) => <li key={k}><span className="nama">{k}</span></li>)}
              </ul>
            </section>
          )}
          {/* aturan denda antrean disebut sebelum grup dibuat, bukan baru saat denda dipotong (temuan 12) */}
          <p className="catatan">{ATURAN_DENDA_ANTREAN}</p>
          <p className="petunjuk">{dompet ? "Aturan tidak bisa diubah setelah grup dibuat." : "Sambungkan dompet untuk membuat grup."}</p>
          <button className="utama" disabled={penjalan.sibuk || !siap} onClick={kirim}>
            {penjalan.sibuk ? "Menunggu..." : dompet ? "Buat grup" : "Sambung dompet lalu buat grup"}
          </button>
          <p className="akibat">Membuat grup tidak memindahkan uang. Uang baru dititipkan saat anggota gabung.</p>
          <StatusTransaksi penjalan={penjalan} />
          <PilihDompet />
        </div>
      </main>
    </>
  );
}

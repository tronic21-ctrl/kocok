// Buat grup. Coverage 100% bawaan, coverage lebih rendah di "Mode lanjutan" dengan penjelasan risikonya.
// Batas fase dari kontrak ditampilkan, ada peringatan fase di bawah 24 jam dan durasi total grup.
import { useEffect, useMemo, useState } from "react";
import { buatGrup } from "../chain/aksi.ts";
import { bacaBatas, bacaMinCoverage } from "../chain/baca.ts";
import { periksaGrup } from "../logika/aturan.ts";
import { bacaJumlah, durasi, persen, simbolToken } from "../logika/format.ts";
import { Bilah, PilihDompet, StatusTransaksi } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";

const JAM = 3_600n;
const HARI = 86_400n;

function PilihFase({ nilai, ubah, pilihan }: { nilai: bigint; ubah: (v: bigint) => void; pilihan: bigint[] }) {
  const [lain, setLain] = useState("");
  return (
    <>
      <div className="pilihan">
        {pilihan.map((p) => (
          <button key={p.toString()} type="button" aria-pressed={nilai === p} onClick={() => ubah(p)}>
            {durasi(p)}
          </button>
        ))}
      </div>
      <input
        type="number"
        inputMode="decimal"
        min="0.5"
        step="0.5"
        placeholder="Lainnya, dalam jam"
        value={lain}
        onChange={(e) => {
          setLain(e.target.value);
          const jam = Number(e.target.value);
          if (jam > 0) ubah(BigInt(Math.round(jam * 3600)));
        }}
        aria-label="Lama fase dalam jam"
      />
    </>
  );
}

export function BuatGrup() {
  const { pub, j, dompet } = useApp();
  const penjalan = usePenjalan();
  const [size, setSize] = useState("5");
  const [setoran, setSetoran] = useState("100");
  const [jaminan, setJaminan] = useState("");
  const [period, setPeriod] = useState(3n * HARI);
  const [reveal, setReveal] = useState(HARI);
  const [fee, setFee] = useState("1");
  const [coverage, setCoverage] = useState("100");
  const [batas, setBatas] = useState<{ minPeriod: bigint; minRevealWindow: bigint } | undefined>();
  const [minCov, setMinCov] = useState<number | undefined>();
  const [idBaru, setIdBaru] = useState<bigint | undefined>();

  useEffect(() => {
    void bacaBatas(pub, j).then(setBatas).catch(() => undefined);
  }, [pub, j]);
  useEffect(() => {
    const n = Number(size);
    if (Number.isInteger(n) && n >= 3 && n <= 20) void bacaMinCoverage(pub, j, n).then(setMinCov).catch(() => undefined);
  }, [pub, j, size]);

  const input = useMemo(() => {
    const contribution = bacaJumlah(setoran) ?? 0n;
    return {
      size: Number(size),
      contribution,
      minCollateral: bacaJumlah(jaminan) ?? contribution,
      period,
      revealWindow: reveal,
      feeBps: Math.round(Number(fee) * 100),
      coverageBps: Math.round(Number(coverage) * 100),
    };
  }, [size, setoran, jaminan, period, reveal, fee, coverage]);

  const hasil = batas && minCov !== undefined ? periksaGrup(input, { ...batas, minCoverageBps: minCov }) : undefined;

  const kirim = () =>
    void penjalan.jalankan(async (ctx) => {
      setIdBaru(await buatGrup(ctx, input));
    });

  if (idBaru !== undefined) {
    const tautan = `${location.origin}${location.pathname}#/grup/${idBaru}`;
    return (
      <>
        <Bilah judul="Grup sudah dibuat" sub={`Nomor grup ${idBaru}`} kembali />
        <main className="isi">
          <p className="sisa">Grup {idBaru.toString()} siap</p>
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
          <span>Jumlah anggota</span>
          <input type="number" inputMode="numeric" min={3} max={20} value={size} onChange={(e) => setSize(e.target.value)} />
          <small>3 sampai 20 orang. Jumlah putaran sama dengan jumlah anggota.</small>
        </label>
        <label className="isian">
          <span>Setoran per putaran ({simbolToken()})</span>
          <input type="text" inputMode="decimal" value={setoran} onChange={(e) => setSetoran(e.target.value)} />
        </label>
        <label className="isian">
          <span>Jaminan minimal ({simbolToken()})</span>
          <input type="text" inputMode="decimal" placeholder={`Sama dengan setoran (${setoran || 0})`} value={jaminan} onChange={(e) => setJaminan(e.target.value)} />
          <small>Dititipkan setiap anggota saat gabung. Menutup setoran yang terlewat. Paling sedikit sama dengan setoran.</small>
        </label>

        <div className="isian">
          <span><b>Lama waktu setor</b></span>
          <PilihFase nilai={period} ubah={setPeriod} pilihan={[HARI, 3n * HARI, 7n * HARI]} />
          <small className="kecil">Batas kontrak: paling cepat {batas ? durasi(batas.minPeriod) : "..."}.</small>
        </div>
        <div className="isian">
          <span><b>Lama waktu buka amplop</b></span>
          <PilihFase nilai={reveal} ubah={setReveal} pilihan={[HARI, 2n * HARI, 3n * HARI]} />
          <small className="kecil">Batas kontrak: paling cepat {batas ? durasi(batas.minRevealWindow) : "..."}.</small>
        </div>

        <label className="isian">
          <span>Upah kocok (%)</span>
          <input type="text" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
          <small>Diambil dari pot setiap putaran untuk yang menekan Kocok (biasanya bot Kocok). Paling besar 2%.</small>
        </label>

        <details>
          <summary>Mode lanjutan: jaminan pemenang kurang dari 100%</summary>
          <label className="isian">
            <span>Jaminan untuk pemenang (%)</span>
            <input type="text" inputMode="decimal" value={coverage} onChange={(e) => setCoverage(e.target.value)} />
            <small>
              Bawaan 100%: setelah dapat giliran, sisa setoran pemenang dijamin penuh, jadi tidak ada yang bisa kabur membawa uang orang lain.
              Di bawah 100%, pemenang awal mendapat uang lebih banyak di depan, tapi kalau ia berhenti setor, anggota lain ikut menanggung kekurangannya sampai grup selesai.
              Paling rendah untuk {size} orang: {minCov !== undefined ? persen(minCov) : "..."}.
            </small>
          </label>
        </details>

        {hasil && hasil.galat.length > 0 && (
          <div className="pesan gagal">{hasil.galat.map((g) => <p key={g}>! {g}</p>)}</div>
        )}
        {hasil && (
          <div className="pesan peringatan">{hasil.peringatan.map((p) => <p key={p}><span className="status-perhatian">!</span> {p}</p>)}</div>
        )}

        <div style={{ marginTop: 24 }}>
          <p className="petunjuk">{dompet ? "Periksa lagi semuanya. Aturan tidak bisa diubah setelah grup dibuat." : "Sambungkan dompet untuk membuat grup."}</p>
          <button className="utama" disabled={penjalan.sibuk || !hasil || hasil.galat.length > 0} onClick={kirim}>
            {penjalan.sibuk ? "Menunggu..." : "Buat grup"}
          </button>
          <StatusTransaksi penjalan={penjalan} />
          <p className="akibat">Membuat grup tidak memindahkan uang. Uang baru dititipkan saat anggota gabung.</p>
          <PilihDompet />
        </div>
      </main>
    </>
  );
}

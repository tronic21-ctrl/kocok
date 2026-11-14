// Komponen bersama dengan gaya yang sama di semua layar.
import { useState, type ReactNode } from "react";
import type { Address } from "viem";
import type { StatusLangkah } from "../chain/aksi.ts";
import type { Aksi } from "../logika/aturan.ts";
import { singkatAlamat, tanpaTitikAkhir } from "../logika/format.ts";
import { namaPanggilan, simpanNama } from "../logika/nama.ts";
import { bukanSitusResmi, pesanPenting } from "../logika/situs.ts";
import { SITUS_RESMI } from "../config.ts";
import { statusDiBawah, type StatusAnggota } from "../logika/tampilan.ts";
import { RUTE_APLIKASI } from "../rute.ts";
import { useApp, type Penjalan } from "./konteks.tsx";

export function Bilah({ judul, sub, kembali, merek }: { judul: string; sub?: string; kembali?: boolean; merek?: boolean }) {
  return (
    <header className="bilah">
      {kembali && (
        <a className="kembali" href={RUTE_APLIKASI} aria-label="Kembali ke beranda">
          &#8592;
        </a>
      )}
      <div>
        {merek && <div className="merek">Kocok</div>}
        <h1>{judul}</h1>
        {sub && <p>{sub}</p>}
      </div>
    </header>
  );
}

/** Satu tombol utama dengan petunjuk singkat di atas dan akibat tegas tepat di bawahnya. Baris status selalu
 *  sesudah kalimat akibat, tidak pernah di antara tombol dan kalimatnya, supaya "Berhasil" tidak terbaca
 *  sebagai bagian dari kalimat akibat. */
export function BlokAksi({
  aksi,
  penjalan,
  onTekan,
  status,
  nonaktif,
}: {
  aksi: Aksi;
  penjalan: Penjalan;
  onTekan: () => void;
  status?: ReactNode;
  /** Misalnya saldo kurang: tombol dimatikan sebelum dompet diminta apa pun. */
  nonaktif?: boolean;
}) {
  return (
    <div>
      <p className="petunjuk">{aksi.petunjuk}</p>
      <button className={aksi.utama ? "utama" : "kedua"} disabled={penjalan.sibuk || nonaktif} onClick={onTekan}>
        {penjalan.sibuk ? "Menunggu..." : aksi.label}
      </button>
      <p className="akibat">{aksi.akibat}</p>
      {status}
    </div>
  );
}

const TEKS_KEADAAN: Record<StatusLangkah["keadaan"], string> = {
  "menunggu-dompet": "Menunggu persetujuan di dompet",
  terkirim: "Terkirim, menunggu blok",
  berhasil: "Berhasil",
  dibatalkan: "Dibatalkan",
  gagal: "Gagal",
};

/** Ikon pola centang WhatsApp: jam (menunggu), satu centang (terkirim), dua centang (berhasil). */
function IkonStatus({ keadaan }: { keadaan: StatusLangkah["keadaan"] }) {
  const umum = { width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, className: "ikon", "aria-hidden": true };
  if (keadaan === "menunggu-dompet") {
    return (
      <svg {...umum}>
        <circle cx="10" cy="10" r="7.5" />
        <path d="M10 5.5V10l3 2" />
      </svg>
    );
  }
  if (keadaan === "terkirim") {
    return (
      <svg {...umum}>
        <path d="M4 10.5l3.5 3.5L16 6" />
      </svg>
    );
  }
  return (
    <svg {...umum}>
      <path d="M1.5 10.5L5 14l8-8" />
      <path d="M8.5 13l1 1 8-8" />
    </svg>
  );
}

/** Nama pendek aksi untuk baris "Terakhir: ...". */
const NAMA_AKSI: Record<string, string> = {
  gabung: "gabung",
  keluar: "keluar",
  setor: "setor",
  buka: "buka amplop",
  kocok: "kocok",
  "tarik-hadiah": "tarik hadiah",
  "tarik-sisa": "tarik sisa uang",
};

/** Satu baris status di bawah tombol, tanpa kotak. Tidak hilang sendiri: tetap tampil sampai aksi berikutnya.
 *  "Langkah x dari y" hanya tampil kalau langkahnya lebih dari satu.
 *  Kalau `kunci` diberikan dan berbeda dengan aksi terakhir, status aksi lama hanya tampil kecil sebagai
 *  "Terakhir: gabung berhasil", supaya tidak terbaca sebagai status tombol yang sekarang. */
export function StatusTransaksi({
  penjalan,
  onLanjutTidakStabil,
  kunci,
  lama = "ringkas",
}: {
  penjalan: Penjalan;
  onLanjutTidakStabil?: () => void;
  kunci?: string;
  /** Status aksi lain: "ringkas" = satu baris kecil "Terakhir: ...", "sembunyi" = tidak tampil. */
  lama?: "ringkas" | "sembunyi";
}) {
  const { j } = useApp();
  const { status, galat, tidakStabil, sibuk, reset, ulangi } = penjalan;
  if (!status && !galat) return null;
  if (kunci !== undefined && penjalan.kunci !== undefined && penjalan.kunci !== kunci) {
    if (sibuk || lama === "sembunyi") return null;
    const nama = NAMA_AKSI[penjalan.kunci] ?? penjalan.kunci;
    return (
      <p className="kecil status-lama" role="status">
        Terakhir: {nama} {galat ? "gagal" : status?.keadaan === "berhasil" ? "berhasil" : "belum selesai"}.
        {status?.tautan && (
          <>
            {" "}
            <a href={status.tautan} target="_blank" rel="noreferrer">Lihat bukti</a>
          </>
        )}
      </p>
    );
  }
  const langkah = status && status.total > 1 ? `Langkah ${status.langkah} dari ${status.total}: ` : "";
  const bukti = status?.tautan ? (
    <>
      {" "}
      <a href={status.tautan} target="_blank" rel="noreferrer">Lihat bukti</a>
    </>
  ) : null;

  if (galat) {
    return (
      <div className="status-baris gagal" role="status" aria-live="polite">
        <p>
          <b>! {langkah}{galat}</b>
          {bukti}
        </p>
        {tidakStabil && onLanjutTidakStabil ? (
          <p>
            Kalau lanjut, jangan hapus data browser di HP ini sampai amplop putaran ini dibuka.{" "}
            <button className="tautan" onClick={onLanjutTidakStabil}>Lanjut, buka amplop hanya dari HP ini</button>{" "}
            <button className="tautan" onClick={reset}>Batal</button>
          </p>
        ) : (
          <p>
            <button className="tautan" disabled={sibuk} onClick={() => void ulangi()}>Coba lagi</button>
          </p>
        )}
      </div>
    );
  }

  const s = status!;
  return (
    <div className={`status-baris ${s.keadaan === "berhasil" ? "berhasil" : ""}`} role="status" aria-live="polite">
      <p>
        <IkonStatus keadaan={s.keadaan} />
        <span>
          {langkah}
          {tanpaTitikAkhir(s.judul)}. {TEKS_KEADAAN[s.keadaan]}.
          {s.keadaan === "menunggu-dompet" && (
            <> Dompet akan menampilkan kode panjang. Itu normal. Pastikan jaringannya {j.label}.</>
          )}
          {bukti}
        </span>
      </p>
    </div>
  );
}

/** Peringatan "Penting" di dekat tombol amplop, dengan alamat situs resmi kalau sudah diisi saat build. */
export function PeringatanAmplop() {
  const palsu = bukanSitusResmi(SITUS_RESMI, location.host);
  return (
    <>
      {palsu && (
        <div className="pesan gagal">
          <p><b>! Ini bukan situs resmi Kocok.</b> Situs resmi: {SITUS_RESMI}. Jangan menandatangani apa pun di sini.</p>
        </div>
      )}
      <p className="catatan"><b>Penting:</b> {pesanPenting(SITUS_RESMI)}</p>
    </>
  );
}

/** Petunjuk untuk browser tanpa dompet, misalnya Chrome HP setelah membuka tautan dari WhatsApp. */
function BukaDariDompet() {
  const [disalin, setDisalin] = useState(false);
  const tautan = location.href;
  const salin = () => {
    void navigator.clipboard?.writeText(tautan).then(
      () => setDisalin(true),
      () => setDisalin(false),
    );
  };
  return (
    <div className="pesan peringatan" role="status">
      <p><b>! Browser ini belum punya dompet.</b> Buka halaman yang sama dari aplikasi dompet di HP-mu:</p>
      <ul className="daftar">
        <li><span className="nama">1. Tekan "Salin link" di bawah.</span></li>
        <li><span className="nama">2. Buka aplikasi dompetmu, misalnya MetaMask atau OKX Wallet.</span></li>
        <li><span className="nama">3. Masuk ke menu Browser (di OKX namanya Discover), lalu tempel link di kolom alamat.</span></li>
      </ul>
      <button className="kedua" onClick={salin}>{disalin ? "Link sudah disalin" : "Salin link"}</button>
      <p className="kecil" style={{ overflowWrap: "anywhere", marginTop: 8 }}>{tautan}</p>
      <p className="kecil">Di laptop, pasang ekstensi dompet seperti Rabby, lalu muat ulang halaman ini.</p>
    </div>
  );
}

export function PilihDompet() {
  const { pilihanDompet, pilihDompet, pesanDompet, tanpaDompet } = useApp();
  if (tanpaDompet) return <BukaDariDompet />;
  if (!pilihanDompet) return pesanDompet ? <div className="pesan peringatan"><p>! {pesanDompet}</p></div> : null;
  return (
    <div className="pesan">
      <p><b>Pilih dompet</b></p>
      <ul className="daftar">
        {pilihanDompet.map((d) => (
          <li key={d.id} className="bisa-ditekan" onClick={() => pilihDompet(d)}>
            {d.ikon ? <img src={d.ikon} alt="" width={36} height={36} /> : <span className="inisial">D</span>}
            <span className="nama"><b>{d.nama}</b></span>
          </li>
        ))}
      </ul>
      <button className="tautan" onClick={() => pilihDompet(undefined)}>Batal</button>
    </div>
  );
}

function inisial(nama: string): string {
  return nama.split(/\s+/).map((k) => k[0]).join("").slice(0, 2).toUpperCase();
}

/** Satu baris anggota: nama panggilan (hanya di HP ini) atau alamat singkat, alamat selalu tampil kecil. */
export function BarisAnggota({ alamat, kamu, status, kanan }: { alamat: Address; kamu: boolean; status?: StatusAnggota; kanan?: ReactNode }) {
  const { simpan, j } = useApp();
  const [ubah, setUbah] = useState(false);
  const [teks, setTeks] = useState("");
  const [kembar, setKembar] = useState<Address[]>([]);
  const nama = kamu ? "Kamu" : namaPanggilan(simpan, j.chainId, alamat);
  // status panjang turun ke bawah nama, supaya kolom nama tidak terjepit dan alamat tidak patah (temuan 1 grup 3)
  const bawah = !!status && statusDiBawah(status.teks);

  const simpanNamaIni = () => {
    setKembar(simpanNama(simpan, j.chainId, alamat, teks));
    setUbah(false);
  };

  return (
    <li className={kamu ? "kamu" : undefined}>
      <span className="inisial">{nama ? inisial(nama) : "?"}</span>
      <span className="nama">
        {ubah ? (
          <span className="baris-cari">
            <input type="text" value={teks} maxLength={30} autoFocus onChange={(e) => setTeks(e.target.value)} aria-label="Nama panggilan" />
            <button className="kedua" onClick={simpanNamaIni}>Simpan</button>
          </span>
        ) : (
          <b className={nama ? undefined : "alamat-pendek"}>{nama ?? singkatAlamat(alamat)}</b>
        )}
        <small className="alamat">
          {/* alamat singkat selalu tampil kecil di bawah nama; kalau belum ada nama, alamat sudah jadi judulnya */}
          {(nama || ubah) && <span className="alamat-pendek">{singkatAlamat(alamat)}</span>}
          {!kamu && !ubah && (
            <>
              {nama ? " " : ""}
              <button className="tautan" style={{ minHeight: 0, padding: 0, fontSize: 14 }} onClick={() => { setTeks(nama ?? ""); setUbah(true); }}>
                {nama ? "ubah nama" : "beri nama"}
              </button>
            </>
          )}
        </small>
        {kembar.length > 0 && <small className="status-perhatian">! Nama ini juga dipakai untuk {kembar.map(singkatAlamat).join(", ")}</small>}
        {status && bawah && <small className={`status-bawah status-${status.jenis}`}>{status.teks}</small>}
      </span>
      {status && !bawah && <span className={`kanan status-${status.jenis}`}>{status.teks}</span>}
      {kanan && <span className="kanan">{kanan}</span>}
    </li>
  );
}

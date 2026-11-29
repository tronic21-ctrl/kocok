// Landing Kocok. Dimuat terpisah dari aplikasi (lazy), bersama GSAP dan font. Semua teks dan angka dari isi.ts, dalam
// bahasa pilihan (ID bawaan, EN lewat tombol di navigasi; pilihan disimpan di perangkat dan dipakai aplikasi juga).
// Tanpa animasi (prefers-reduced-motion) atau kalau GSAP gagal, semua konten tetap tampil di posisi akhirnya.
import "@fontsource/anton/latin-400.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-700.css";
import "./landing.css";
import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type RefObject } from "react";
import { aturBahasa, bahasaTersimpan, simpanBahasa, type Bahasa } from "../bahasa/aktif.ts";
import { TombolBahasa } from "../bahasa/TombolBahasa.tsx";
import { bagianLanding } from "../rute.ts";
import { useAnimasiLanding } from "./animasi.ts";
import { RUTE_APLIKASI, angkaIndonesia, isiLanding } from "./isi.ts";

const UNGU = "#3c0d25";

export default function Landing() {
  const [bahasa, setBahasa] = useState<Bahasa>(() => {
    const b = bahasaTersimpan();
    aturBahasa(b);
    return b;
  });
  // fokus keyboard kembali ke tombol bahasa sesudah landing dipasang ulang
  const dariTombol = useRef(false);
  useEffect(() => {
    document.documentElement.lang = bahasa;
  }, [bahasa]);
  const ganti = (b: Bahasa) => {
    if (b === bahasa) return;
    aturBahasa(b);
    simpanBahasa(b);
    dariTombol.current = true;
    setBahasa(b);
  };
  // Ganti bahasa memasang ulang seluruh isi (key): animasi GSAP lama dibatalkan dan judul yang sedang dipecah SplitText
  // tidak dikembalikan ke teks bahasa lama. React mengganti isinya dalam satu langkah, jadi posisi scroll tetap.
  return <IsiLanding key={bahasa} bahasa={bahasa} ganti={ganti} dariTombol={dariTombol} />;
}

/** Hanya sekali per kunjungan, bukan setiap kali bahasa diganti. */
let sudahLompat = false;

function IsiLanding({ bahasa, ganti, dariTombol }: { bahasa: Bahasa; ganti: (b: Bahasa) => void; dariTombol: RefObject<boolean> }) {
  const akar = useRef<HTMLDivElement>(null);
  useAnimasiLanding(akar, bahasa);
  const { teks: k, NAVIGASI, HERO, MASALAH, CARA, MOMEN, BUKTI, BUKTI_UJI, RISIKO, TANYA, AJAKAN, KAKI, TOMBOL_APLIKASI } = isiLanding(bahasa);

  // dibuka dari tautan bagian (misalnya kocokarisan.vercel.app/#bukti): landing dimuat belakangan, jadi lompat manual
  useEffect(() => {
    if (dariTombol.current) {
      dariTombol.current = false;
      akar.current?.querySelector<HTMLButtonElement>('.kl-bahasa button[aria-pressed="true"]')?.focus();
    }
    if (sudahLompat) return;
    sudahLompat = true;
    const id = bagianLanding(location.hash);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="kl" ref={akar}>
      <nav className="kl-nav" aria-label={k.navigasiLabel}>
        <a href="#" className="kl-logo">
          Kocok<i aria-hidden="true" />
        </a>
        <ul>
          {NAVIGASI.map((n) => (
            <li key={n.id}>
              <a href={`#${n.id}`}>{n.teks}</a>
            </li>
          ))}
        </ul>
        <TombolBahasa bahasa={bahasa} ganti={ganti} label={k.pilihBahasa} kelas="kl-bahasa" />
        <a href={RUTE_APLIKASI} className="kl-tombol kl-tombol-utama kl-tombol-kecil" data-buka-aplikasi="">
          {TOMBOL_APLIKASI}
        </a>
      </nav>

      <header className="kl-hero">
        <div className="kl-wadah">
          <h1 className="kl-judul-hero">
            {/* tiga baris tetap, masing-masing blok dengan text-wrap: balance: frasa sorot selalu di barisnya sendiri, dan
                baris lain yang patah di layar sempit terbagi seimbang, tanpa satu kata sendirian */}
            <span className="kl-baris">{HERO.judulAwal}</span>{" "}
            <span className="kl-baris">
              <span className="kl-sorot">{HERO.judulSorot}</span>
            </span>{" "}
            <span className="kl-baris">{HERO.judulAkhir}</span>
          </h1>
          <p className="kl-lead">{HERO.lead}</p>
          <div className="kl-aksi">
            <a href={RUTE_APLIKASI} className="kl-tombol kl-tombol-utama" data-buka-aplikasi="">
              {TOMBOL_APLIKASI}
            </a>
            <a href="#cara" className="kl-tombol kl-tombol-kedua">
              {k.lihatCara}
            </a>
          </div>
          <div className="kl-gelas-wadah" aria-hidden="true">
            {HERO.tiket.map((t, i) => (
              <span key={t} className={`kl-tiket kl-t${i + 1}`}>
                {t}
              </span>
            ))}
            <Gelas />
            <span className="kl-petunjuk">{HERO.petunjuk}</span>
          </div>
        </div>
      </header>

      <Sobek atas="var(--kocok-krem)" bawah="var(--kocok-ungu-tua)" />

      <section className="kl-gelap" aria-labelledby="kl-masalah-judul">
        <div className="kl-wadah">
          <h2 id="kl-masalah-judul" className="kl-judul-gulir">
            {MASALAH.judul}
          </h2>
          <p className="kl-lead">{MASALAH.lead}</p>
          <div className="kl-grid3">
            {MASALAH.kartu.map((k) => (
              <div key={k.judul} className="kl-kartu-gelap kl-muncul">
                <h3>{k.judul}</h3>
                <p>{k.teks}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Sobek atas="var(--kocok-ungu-tua)" bawah="var(--kocok-krem)" />

      <section className="kl-blok" id="cara" aria-labelledby="kl-cara-judul">
        <div className="kl-wadah">
          <span className="kl-label">{CARA.label}</span>
          <h2 id="kl-cara-judul" className="kl-judul-gulir">
            {CARA.judul}
          </h2>
          <ol className="kl-langkah">
            {CARA.langkah.map((l, i) => (
              <li key={l.judul} className="kl-muncul">
                <span className="kl-ikon" aria-hidden="true">
                  <IkonLangkah urutan={i} />
                </span>
                <div>
                  <h3>
                    <span className="kl-nomor">{i + 1}. </span>
                    {l.judul}
                  </h3>
                  <p>{l.teks}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Sobek atas="var(--kocok-krem)" bawah="var(--kocok-kuning)" />

      <section className="kl-momen" aria-labelledby="kl-momen-judul">
        <div className="kl-wadah kl-momen-isi">
          <div>
            <span className="kl-label kl-label-krem">{MOMEN.label}</span>
            <h2 id="kl-momen-judul" className="kl-judul-gulir">
              {MOMEN.judul}
            </h2>
            <p className="kl-lead">{MOMEN.lead}</p>
            <button type="button" className="kl-tombol kl-tombol-kedua kl-kocok-lagi">
              {MOMEN.tombol}
            </button>
          </div>
          <div className="kl-panggung" aria-hidden="true">
            <div className="kl-spanduk">
              <b>{MOMEN.spanduk}</b>
              <small>{MOMEN.spandukKecil}</small>
            </div>
            <GelasBesar />
          </div>
        </div>
      </section>

      <Sobek atas="var(--kocok-kuning)" bawah="var(--kocok-krem-tua)" />

      <section className="kl-blok kl-bukti" id="bukti" aria-labelledby="kl-bukti-judul">
        <div className="kl-wadah">
          <span className="kl-label kl-label-mint">{BUKTI.label}</span>
          <h2 id="kl-bukti-judul" className="kl-judul-gulir">
            {/* setiap kalimat mulai di baris baru, masing-masing seimbang */}
            {BUKTI.judulKalimat.map((k, i) => (
              <Fragment key={k}>
                {i > 0 && " "}
                <span className="kl-kalimat">{k}</span>
              </Fragment>
            ))}
          </h2>
          <p className="kl-sumber" data-label-bukti="">
            {BUKTI_UJI.label}
          </p>
          <p className="kl-lead">{BUKTI.lead}</p>
          <div className="kl-tabel-wadah kl-muncul">
            <table>
              <thead>
                <tr>
                  <th scope="col">{BUKTI.kolom[0]}</th>
                  <th scope="col">{BUKTI.kolom[1]}</th>
                  <th scope="col" className="kl-ke-kanan">
                    {BUKTI.kolom[2]}
                  </th>
                </tr>
              </thead>
              <tbody>
                {BUKTI_UJI.anggota.map((a) => (
                  <tr key={a.huruf}>
                    <td className="kl-siapa">
                      <span className="kl-huruf" aria-label={k.bukti.anggotaLabel(a.huruf)}>
                        {a.huruf}
                      </span>
                    </td>
                    <td>
                      {a.kejadian}
                      <small>{a.rincian}</small>
                      <small className="kl-angka" data-saldo={a.huruf}>
                        {BUKTI.saldo(a.saldoAwal, a.saldoAkhir)}
                      </small>
                    </td>
                    <td
                      className={`kl-selisih kl-angka kl-${a.warna}`}
                      data-hitung={a.selisih}
                      data-bertanda=""
                      data-angka-bukti={a.huruf}
                    >
                      {angkaIndonesia(a.selisih, true, bahasa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="kl-ringkas">
            {BUKTI.ringkas.map((r, i) => (
              <div key={r.teks} className="kl-muncul">
                <b className="kl-angka" data-angka-bukti={`ringkas-${i}`}>
                  {r.angka}
                </b>
                {r.teks}
              </div>
            ))}
          </div>
          <p className="kl-catatan">{BUKTI.catatan}</p>
        </div>
      </section>

      <Sobek atas="var(--kocok-krem-tua)" bawah="var(--kocok-krem)" />

      <section className="kl-blok" id="risiko" aria-labelledby="kl-risiko-judul">
        <div className="kl-wadah">
          <span className="kl-label kl-label-pink">{RISIKO.label}</span>
          <h2 id="kl-risiko-judul" className="kl-judul-gulir">
            {RISIKO.judul}
          </h2>
          <p className="kl-lead">{RISIKO.lead}</p>
          <div className="kl-risiko">
            {RISIKO.kartu.map((k) => (
              <article key={k.judul} className="kl-muncul">
                <h3>{k.judul}</h3>
                <p>{k.teks}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="kl-blok kl-tanpa-atas" id="tanya" aria-labelledby="kl-tanya-judul">
        <div className="kl-wadah">
          <span className="kl-label kl-label-lavender">{TANYA.label}</span>
          <h2 id="kl-tanya-judul" className="kl-judul-gulir">
            {TANYA.judul}
          </h2>
          <div className="kl-faq">
            {TANYA.daftar.map((t) => (
              <Tanya key={t.tanya} tanya={t.tanya} jawab={t.jawab} />
            ))}
          </div>
        </div>
      </section>

      <Sobek atas="var(--kocok-krem)" bawah="var(--kocok-kuning)" />

      <section className="kl-ajakan" aria-labelledby="kl-ajakan-judul">
        <div className="kl-wadah">
          <h2 id="kl-ajakan-judul" className="kl-judul-gulir">
            {AJAKAN.judul}
          </h2>
          <p>{AJAKAN.teks}</p>
          <div className="kl-aksi">
            <a href={RUTE_APLIKASI} className="kl-tombol kl-tombol-utama" data-buka-aplikasi="">
              {TOMBOL_APLIKASI}
            </a>
          </div>
        </div>
      </section>

      <footer className="kl-kaki">
        <div className="kl-wadah">
          <div className="kl-kaki-isi">
            <div>
              <a href="#" className="kl-logo kl-logo-besar">
                Kocok<i aria-hidden="true" />
              </a>
              <p>{KAKI.teks}</p>
            </div>
            <ul>
              <li>
                <a href="#cara">{k.kaki.tautan.cara}</a>
              </li>
              <li>
                <a href="#bukti">{k.kaki.tautan.bukti}</a>
              </li>
              <li>
                <a href="#risiko">{k.kaki.tautan.risiko}</a>
              </li>
              <li>
                <a href={KAKI.tautanKode} target="_blank" rel="noreferrer">
                  {k.kaki.tautan.kode}
                </a>
              </li>
            </ul>
          </div>
          <small>
            {KAKI.catatan}
            {KAKI.situsMainnet && (
              <>
                {" "}
                <a href={`https://${KAKI.situsMainnet}`} target="_blank" rel="noreferrer">
                  {KAKI.situsMainnet}
                </a>
              </>
            )}
          </small>
        </div>
      </footer>
    </div>
  );
}

function Tanya({ tanya, jawab }: { tanya: string; jawab: string }) {
  const [buka, setBuka] = useState(false);
  const id = useId();
  return (
    <div className={`kl-faq-item kl-muncul${buka ? " kl-buka" : ""}`}>
      <h3>
        <button type="button" className="kl-faq-tanya" aria-expanded={buka} aria-controls={id} onClick={() => setBuka(!buka)}>
          {tanya}
        </button>
      </h3>
      <div className="kl-faq-jawab" id={id} inert={!buka}>
        <div>
          <p>{jawab}</p>
        </div>
      </div>
    </div>
  );
}

function Sobek({ atas, bawah }: { atas: string; bawah: string }) {
  return <div className="kl-sobek" style={{ "--warna-atas": atas, "--warna-bawah": bawah } as CSSProperties} aria-hidden="true" />;
}

/** Gelas kocokan berisi gulungan kertas undian (hero). */
function Gelas() {
  return (
    <svg viewBox="0 0 240 260">
      <g className="kl-gelas">
        <g stroke={UNGU} strokeWidth="4" strokeLinejoin="round">
          <g className="kl-gulungan">
            <rect x="62" y="22" width="34" height="96" rx="12" fill="#bdefc5" transform="rotate(-16 79 70)" />
          </g>
          <g className="kl-gulungan">
            <rect x="104" y="6" width="34" height="104" rx="12" fill="#ffdf6e" transform="rotate(4 121 58)" />
          </g>
          <g className="kl-gulungan">
            <rect x="146" y="26" width="34" height="92" rx="12" fill="#f8b4cb" transform="rotate(18 163 72)" />
          </g>
          <g className="kl-gulungan">
            <rect x="88" y="40" width="30" height="80" rx="11" fill="#cec8ff" transform="rotate(-6 103 80)" />
          </g>
        </g>
        <BadanGelas tebal={0.75} />
      </g>
    </svg>
  );
}

/** Gelas di bagian momen kocok, dengan satu gulungan oranye yang melompat keluar. */
function GelasBesar() {
  return (
    <svg viewBox="0 0 240 260">
      <g className="kl-gelas-besar">
        <g stroke={UNGU} strokeWidth="4" strokeLinejoin="round">
          <g className="kl-gul-besar">
            <rect x="62" y="22" width="34" height="96" rx="12" fill="#bdefc5" transform="rotate(-16 79 70)" />
          </g>
          <g className="kl-gul-besar">
            <rect x="146" y="26" width="34" height="92" rx="12" fill="#f8b4cb" transform="rotate(18 163 72)" />
          </g>
          <g className="kl-gul-besar">
            <rect x="88" y="40" width="30" height="80" rx="11" fill="#cec8ff" transform="rotate(-6 103 80)" />
          </g>
        </g>
        <g className="kl-gul-pemenang" stroke={UNGU} strokeWidth="4" strokeLinejoin="round">
          <rect x="112" y="10" width="34" height="104" rx="12" fill="#ff6a4d" transform="rotate(4 129 62)" />
        </g>
        <BadanGelas tebal={0.85} />
      </g>
    </svg>
  );
}

function BadanGelas({ tebal }: { tebal: number }) {
  return (
    <>
      <path d="M40 96 L200 96 L184 238 Q182 250 170 250 L70 250 Q58 250 56 238 Z" fill="#bee1ff" fillOpacity={tebal} stroke={UNGU} strokeWidth="5" strokeLinejoin="round" />
      <path d="M40 96 L200 96" stroke={UNGU} strokeWidth="5" strokeLinecap="round" />
      <path d="M66 118 L78 226" stroke="#fff8e8" strokeWidth="8" strokeLinecap="round" opacity=".8" />
    </>
  );
}

function IkonLangkah({ urutan }: { urutan: number }) {
  const umum = { width: 36, height: 36, viewBox: "0 0 36 36", fill: "none", stroke: UNGU, strokeWidth: 3, strokeLinejoin: "round" as const };
  if (urutan === 0)
    return (
      <svg {...umum}>
        <path d="M18 4 L30 9 V18 C30 25 24 30 18 32 C12 30 6 25 6 18 V9 Z" />
        <path d="M12 18 l4 4 l8 -8" strokeLinecap="round" />
      </svg>
    );
  if (urutan === 1)
    return (
      <svg {...umum}>
        <rect x="5" y="10" width="26" height="18" rx="3" />
        <path d="M5 12 L18 21 L31 12" />
      </svg>
    );
  if (urutan === 2)
    return (
      <svg {...umum}>
        <path d="M8 12 L28 12 L25 32 L11 32 Z" />
        <rect x="12" y="3" width="5" height="12" rx="2" transform="rotate(-12 14 9)" />
        <rect x="19" y="3" width="5" height="12" rx="2" transform="rotate(10 21 9)" />
      </svg>
    );
  return (
    <svg {...umum} strokeLinecap="round">
      <path d="M18 5 V23" />
      <path d="M11 16 L18 23 L25 16" />
      <path d="M6 27 V31 H30 V27" />
    </svg>
  );
}

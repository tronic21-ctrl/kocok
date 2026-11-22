// Cangkang kecil yang memilih landing atau aplikasi dari hash. Keduanya dimuat terpisah (lazy): landing membawa GSAP
// dan font, aplikasi membawa viem dan gaya aplikasi. Cangkang sendiri hanya berisi React.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { bahasaTersimpan } from "./bahasa/aktif.ts";
import { MEMUAT } from "./bahasa/memuat.ts";
import { WARNA_TEMA, jenisHalaman, type JenisHalaman } from "./rute.ts";

const muatLanding = () => import("./landing/Landing.tsx");
const muatAplikasi = () => import("./ui/Aplikasi.tsx");

// bundel untuk halaman pertama mulai diunduh sebelum React pertama kali merender
const awal = jenisHalaman(location.hash);
const janjiAwal = awal === "landing" ? muatLanding() : muatAplikasi();
const Landing = lazy(() => (awal === "landing" ? janjiAwal : muatLanding()) as ReturnType<typeof muatLanding>);
const Aplikasi = lazy(() => (awal === "aplikasi" ? janjiAwal : muatAplikasi()) as ReturnType<typeof muatAplikasi>);

function useJenisHalaman(): JenisHalaman {
  const [jenis, setJenis] = useState(awal);
  useEffect(() => {
    const ubah = () => setJenis(jenisHalaman(location.hash));
    window.addEventListener("hashchange", ubah);
    return () => window.removeEventListener("hashchange", ubah);
  }, []);
  return jenis;
}

export function Cangkang() {
  const jenis = useJenisHalaman();
  const aplikasiPernahTampil = useRef(awal === "aplikasi");
  if (jenis === "aplikasi") aplikasiPernahTampil.current = true;
  const muatUlang = jenis === "landing" && aplikasiPernahTampil.current;

  useEffect(() => {
    // Gaya aplikasi bersifat global (misalnya #root selebar 480 px) dan tidak bisa dilepas lagi sesudah dimuat.
    // Kembali dari aplikasi ke landing (tombol back browser) memuat ulang halaman supaya landing tampil utuh.
    if (muatUlang) location.reload();
  }, [muatUlang]);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", WARNA_TEMA[jenis]);
  }, [jenis]);

  if (muatUlang) return null;
  return <Suspense fallback={<p style={{ margin: 0, padding: 24, fontFamily: "system-ui, sans-serif", color: "#3c0d25", background: "#fff8e8", minHeight: "100vh" }}>{MEMUAT[bahasaTersimpan()]}</p>}>{jenis === "landing" ? <Landing /> : <Aplikasi />}</Suspense>;
}

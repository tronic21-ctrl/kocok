// Layar memuat (fallback Suspense di Cangkang). Markup dan kelasnya sama dengan yang ada di index.html sebelum JS dimuat,
// dan gayanya dari <style> di index.html, jadi tidak ada pergantian tampilan. Kesamaannya dijaga test/pemuat.test.ts.
import { bahasaTersimpan } from "./bahasa/aktif.ts";
import { MEMUAT } from "./bahasa/memuat.ts";

// Waktu mulai animasi CSS di index.html, dibaca sebelum React mengganti isi #root. Animasi CSS yang baru memakai waktu
// mulai yang sama, supaya goyangan tidak melompat ke awal. Tanpa animasi (gerak dikurangi) nilainya undefined.
const mulai = document.querySelector("#root .muat-gelas")?.getAnimations?.()[0]?.startTime ?? undefined;

function lanjutkan(el: HTMLDivElement | null) {
  if (el && mulai !== undefined) for (const a of el.getAnimations?.({ subtree: true }) ?? []) a.startTime = mulai;
}

export function Pemuat() {
  const bahasa = bahasaTersimpan();
  return (
    <div className="muat" role="status" ref={lanjutkan}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <g className="muat-gelas" stroke="#3c0d25" strokeWidth="4" strokeLinejoin="round">
          <g className="muat-stik"><rect x="17" y="13" width="11" height="18" rx="3.5" fill="#bdefc5" transform="rotate(-9 22 30)" /></g>
          <g className="muat-stik muat-stik-2"><rect x="36" y="13" width="11" height="18" rx="3.5" fill="#f8b4cb" transform="rotate(9 42 30)" /></g>
          <g className="muat-stik muat-stik-3"><rect x="26" y="6" width="12" height="26" rx="4" fill="#ff6a4d" /></g>
          <path d="M16 26H48L46 54Q45.6 58 41.6 58H22.4Q18.4 58 18 54Z" fill="#bee1ff" />
        </g>
      </svg>
      <span aria-hidden="true">Kocok</span>
      <span className="muat-baca" lang={bahasa}>{MEMUAT[bahasa]}</span>
    </div>
  );
}

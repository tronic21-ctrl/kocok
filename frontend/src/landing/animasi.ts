// Animasi landing dengan GSAP. Hanya berjalan kalau pengguna tidak meminta gerak dikurangi (gsap.matchMedia), hanya
// menggerakkan transform dan opacity, dan tidak pernah menyembunyikan tombol atau navigasi, jadi tombol bisa ditekan
// sejak halaman tampil. SplitText dikembalikan ke teks asli (revert) begitu animasi judul selesai.
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import type { RefObject } from "react";
import type { Bahasa } from "../bahasa/aktif.ts";
import { angkaIndonesia } from "./isi.ts";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const DURASI = 0.7;
const EASE = "power3.out";
const EASE_TEKS = "power4.out";
const MULAI_KARTU = "top 82%";
const MULAI_JUDUL = "top 85%";
const BATAS_TUNGGU_FONT_MS = 2_000;
const BOLEH_GERAK = "(prefers-reduced-motion: no-preference)";

/** `bahasa` = format angka bukti yang menghitung naik ("1.015" atau "1,015"). */
export function useAnimasiLanding(akar: RefObject<HTMLDivElement | null>, bahasa: Bahasa = "id"): void {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(BOLEH_GERAK, (konteks) => pasangAnimasi(akar.current!, konteks, bahasa), akar.current!);
      return () => mm.revert();
    },
    { scope: akar },
  );
}

/** Dipanggil di dalam konteks matchMedia: semua tween di sini ikut dibatalkan saat konteks di-revert. */
function pasangAnimasi(akar: HTMLElement, konteks: gsap.Context, bahasa: Bahasa): () => void {
  const pilih = gsap.utils.selector(akar);
  const satu = (sel: string): HTMLElement => {
    const el = akar.querySelector<HTMLElement>(sel);
    if (!el) throw new Error(`Elemen landing ${sel} tidak ada`);
    return el;
  };
  const lepas: Array<() => void> = [];
  const dengar = <K extends keyof HTMLElementEventMap>(el: HTMLElement, jenis: K, f: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(jenis, f);
    lepas.push(() => el.removeEventListener(jenis, f));
  };
  let hidup = true;

  // ---------- hero: keadaan awal dipasang sebelum layar pertama digambar, supaya tidak berkedip ----------
  const judulHero = satu(".kl-judul-hero");
  const judulGulir = pilih(".kl-judul-gulir");
  gsap.set([judulHero, ...judulGulir], { autoAlpha: 0 }); // dibuka lagi setelah font siap dan judul dipecah
  const masuk = gsap.timeline({ paused: true, defaults: { ease: EASE } });
  masuk
    .from(".kl-hero .kl-lead", { y: 20, autoAlpha: 0, duration: DURASI }, 0.3)
    .from(".kl-gelas-wadah .kl-gulungan", { y: -160, autoAlpha: 0, duration: 0.9, ease: "bounce.out", stagger: 0.09 }, 0.5)
    .from(".kl-gelas-wadah .kl-tiket", { scale: 0, rotation: (i: number) => [-40, 35, -30][i] ?? 0, duration: 0.6, ease: "back.out(2)", stagger: 0.1 }, 0.9)
    .from(".kl-petunjuk", { autoAlpha: 0, duration: 0.4 }, 1.4);

  // ---------- label pil dan kartu yang muncul saat di-scroll ----------
  for (const label of pilih(".kl-label")) {
    gsap.from(label, {
      scale: 0.4, rotation: -18, autoAlpha: 0, duration: 0.55, ease: "back.out(2.2)",
      scrollTrigger: { trigger: label, start: "top 88%", toggleActions: "play none none none" },
    });
  }
  gsap.set(".kl-muncul", { autoAlpha: 0, y: 40, rotation: -1.5 });
  ScrollTrigger.batch(pilih(".kl-muncul"), {
    start: MULAI_KARTU,
    onEnter: (kumpulan) => gsap.to(kumpulan, { autoAlpha: 1, y: 0, rotation: 0, duration: DURASI, ease: EASE, stagger: 0.1, overwrite: true }),
  });

  // ---------- angka bukti menghitung naik sekali, lalu berhenti di angka asli ----------
  for (const el of akar.querySelectorAll<HTMLElement>("[data-hitung]")) {
    const akhir = Number(el.dataset.hitung);
    const bertanda = el.dataset.bertanda !== undefined;
    const teksAkhir = el.textContent;
    const nilai = { n: 0 };
    el.textContent = angkaIndonesia(0, bertanda, bahasa);
    gsap.to(nilai, {
      n: akhir, duration: 1.2, ease: "power2.out",
      onUpdate: () => void (el.textContent = angkaIndonesia(nilai.n, bertanda, bahasa)),
      onComplete: () => void (el.textContent = teksAkhir),
      scrollTrigger: { trigger: el, start: MULAI_JUDUL, toggleActions: "play none none none" },
    });
    lepas.push(() => void (el.textContent = teksAkhir)); // teks asli kembali kalau animasi dimatikan di tengah jalan
  }

  // ---------- gelas hero: disentuh atau di-hover, bergoyang ----------
  const wadahGelas = satu(".kl-gelas-wadah");
  const kocokHero = konteks.add("kocokHero", () => {
    goyangGelas(satu(".kl-gelas"), 9);
    gsap.to(pilih(".kl-gelas-wadah .kl-gulungan"), { y: -14, duration: 0.1, stagger: { each: 0.04, repeat: 3, yoyo: true }, overwrite: "auto" });
  });
  dengar(wadahGelas, "pointerenter", () => kocokHero());
  dengar(wadahGelas, "click", () => kocokHero());

  // stiker tiket melayang pelan naik turun, bergantian. Memakai yPercent supaya tidak bertabrakan dengan x dan y yang
  // dipakai saat stiker mengikuti kursor di bawah.
  pilih(".kl-gelas-wadah .kl-tiket").forEach((el, i) => {
    gsap.to(el, { yPercent: -16, duration: 2, ease: "sine.inOut", repeat: -1, yoyo: true, delay: i * 0.65 });
  });

  // stiker tiket mengikuti kursor, hanya di perangkat dengan mouse
  if (window.matchMedia("(pointer: fine)").matches) {
    const tiket = pilih(".kl-gelas-wadah .kl-tiket");
    const kedalaman = [18, -14, 10];
    const gerakX = tiket.map((el) => gsap.quickTo(el, "x", { duration: 0.7, ease: "power3" }));
    const gerakY = tiket.map((el) => gsap.quickTo(el, "y", { duration: 0.7, ease: "power3" }));
    dengar(satu(".kl-hero"), "pointermove", (e) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      tiket.forEach((_, i) => {
        gerakX[i]!(nx * (kedalaman[i] ?? 0));
        gerakY[i]!(ny * (kedalaman[i] ?? 0));
      });
    });
  }

  // ---------- momen khas: gelas dikocok, satu gulungan melompat keluar, spanduk "Giliranmu!" terbuka ----------
  const panggung = satu(".kl-panggung");
  const pemenang = satu(".kl-gul-pemenang");
  const spanduk = satu(".kl-spanduk");
  const teksSpanduk = pilih(".kl-spanduk b, .kl-spanduk small");
  const keAwal = () => {
    gsap.set(spanduk, { scaleY: 0, autoAlpha: 0, rotation: 0 });
    gsap.set(teksSpanduk, { autoAlpha: 0, y: 12 });
    gsap.set(pemenang, { x: 0, y: 0, rotation: 0, autoAlpha: 1, scale: 1, transformOrigin: "50% 50%" });
  };
  keAwal();
  const momen = gsap.timeline({ paused: true, onStart: keAwal });
  momen
    .to(satu(".kl-gelas-besar"), { keyframes: { rotation: [0, -11, 11, -11, 11, -9, 9, -5, 0] }, duration: 1.1, ease: "none", transformOrigin: "50% 90%" })
    .to(pilih(".kl-gul-besar"), { y: -16, duration: 0.09, stagger: { each: 0.05, repeat: 5, yoyo: true } }, "<")
    .to(pemenang, { y: -40, duration: 0.12, repeat: 3, yoyo: true }, "<")
    .to(pemenang, { y: -175, rotation: -14, duration: 0.55, ease: "back.out(1.6)" })
    .to(pemenang, { scale: 0.5, autoAlpha: 0, duration: 0.2, ease: "power2.in" }, "-=0.05")
    .to(spanduk, { scaleY: 1, autoAlpha: 1, duration: 0.55, ease: "back.out(1.8)" }, "-=0.1")
    .to(teksSpanduk, { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.08, ease: EASE }, "-=0.25")
    .to(spanduk, { rotation: -3, duration: 0.18, yoyo: true, repeat: 1, ease: "power1.inOut" });
  ScrollTrigger.create({ trigger: panggung.closest("section"), start: "top 55%", onEnter: () => momen.restart() });
  dengar(satu(".kl-kocok-lagi"), "click", () => momen.restart());

  // ---------- judul dipecah per kata atau baris setelah font siap, supaya pemenggalan baris benar ----------
  const pecahJudul = konteks.add("pecahJudul", () => {
    const hero = new SplitText(judulHero, { type: "lines,words", mask: "lines", linesClass: "kl-split-line" });
    gsap.set(judulHero, { autoAlpha: 1 });
    masuk.from(hero.words, { yPercent: 110, duration: 0.9, ease: EASE_TEKS, stagger: 0.06, onComplete: () => hero.revert() }, 0);
    masuk.play();
    for (const judul of judulGulir) {
      const pecah = new SplitText(judul, { type: "lines", mask: "lines", linesClass: "kl-split-line" });
      gsap.set(judul, { autoAlpha: 1 });
      gsap.from(pecah.lines, {
        yPercent: 105, duration: 0.9, ease: EASE_TEKS, stagger: 0.1,
        scrollTrigger: { trigger: judul, start: MULAI_JUDUL, toggleActions: "play none none none" },
        onComplete: () => pecah.revert(),
      });
    }
    ScrollTrigger.refresh();
  });
  void Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, BATAS_TUNGGU_FONT_MS))]).then(() => {
    if (hidup) pecahJudul();
  });

  return () => {
    hidup = false;
    for (const f of lepas) f();
  };
}

function goyangGelas(gelas: Element, kuat: number) {
  gsap.to(gelas, {
    keyframes: { rotation: [0, -kuat, kuat, -kuat, kuat * 0.7, -kuat * 0.4, 0] },
    duration: 0.8, ease: "none", transformOrigin: "50% 90%", overwrite: "auto",
  });
}

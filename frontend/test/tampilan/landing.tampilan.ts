// Landing diuji dari hasil build sungguhan di dist-tampilan/, yang dibuat oleh npm run test:tampilan sebelum tes ini
// berjalan (vite build --manifest). Tes ini tidak ikut npm test.
// 1. Pembagian bundel: cangkang tanpa viem dan GSAP, landing membawa GSAP tanpa viem, aplikasi membawa viem tanpa GSAP.
// 2. Chrome headless di dalam iframe selebar 360 px (jendela headless Chrome tidak bisa lebih sempit dari 500 px).
//    Tanpa gerak (prefers-reduced-motion): tidak ada teks yang keluar layar atau terpotong, semua konten langsung
//    terlihat tanpa di-scroll, tidak ada SplitText, tidak ada kata "pot" atau em dash, angka bukti sama dengan
//    konstanta, dan tombol Buka aplikasi membuka beranda aplikasi. Di aplikasi, semua tautan hash di layar yang
//    dikunjungi tetap menuju aplikasi.
//    Dengan gerak: animasi benar-benar aktif, tidak ada galat, tidak ada overflow di 360 px, dan tombol Buka aplikasi
//    terlihat serta bisa ditekan saat animasi berjalan.
// Batas: di Chrome headless dengan --virtual-time-budget, requestAnimationFrame berhenti di titik acak (dicek dengan
// halaman probe, juga tanpa GSAP), dan tanpa waktu virtual Chrome langsung menulis DOM sesaat setelah load. Jadi akhir
// animasi (semua terlihat, SplitText di-revert) diperiksa lewat kode di landing-isi.test.ts dan dilihat langsung di
// browser, bukan di sini. Bagian Chrome dilewati kalau Chrome tidak ada di mesin ini.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BUKTI_UJI, angkaIndonesia, jumlahSelisih } from "../../src/landing/isi.ts";
import { RUTE_APLIKASI, WARNA_TEMA, jenisHalaman } from "../../src/rute.ts";
import { CHROME, ukurDiIframe } from "./chrome-iframe.ts";

/** Hasil vite build --outDir dist-tampilan --manifest dari npm run test:tampilan. */
const DIST = fileURLToPath(new URL("../../dist-tampilan/", import.meta.url));

interface Manifest {
  [kunci: string]: { file: string; imports?: string[]; dynamicImports?: string[]; css?: string[] };
}

interface HasilUkur {
  mode: string;
  gerakDikurangi: boolean;
  lebar: number;
  galat?: string;
  galatHalaman: string[];
  landing: boolean;
  lebarGulir: number;
  diperiksa: number;
  keluar: string[];
  tersembunyi: string[];
  tombolTersembunyi: string[];
  targetKecil: string[];
  sorot: { jarak: number; tebal: number; ukuranHuruf: number; potongan: number; warnaGaris: string; warnaTeks: string; latar: string; fontSiap: boolean };
  sisaSplit: number;
  teks: string;
  angka: Record<string, string>;
  saldo: Record<string, string>;
  labelBukti: string;
  tombolAplikasi: string[][];
  aplikasiTampil: boolean;
  hashSesudahKlik: string;
  landingHilang: boolean;
  temaLanding: string;
  temaAplikasi: string;
  tautanAplikasi: Record<string, string[]>;
}

/** Diukur di dalam halaman uji (dijalankan oleh Chrome, jadi hanya JavaScript biasa). */
async function ukurDiHalaman() {
  const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const sampai = async (f: () => unknown, batas = 30000) => {
    const t0 = Date.now();
    while (!f()) {
      if (Date.now() - t0 > batas) return false;
      await tunggu(50);
    }
    return true;
  };
  const nama = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} "${(el.textContent ?? "").trim().slice(0, 40)}"`;
  const terlihat = (el: Element) => {
    for (let a: Element | null = el; a && a !== document.documentElement; a = a.parentElement) {
      const g = getComputedStyle(a);
      if (g.visibility !== "visible" || Number(g.opacity) < 0.99) return false;
    }
    return true;
  };
  const galatHalaman: string[] = [];
  addEventListener("error", (e) => galatHalaman.push(String(e.error?.stack ?? e.message).slice(0, 600)));
  addEventListener("unhandledrejection", (e) => galatHalaman.push(String(e.reason?.stack ?? e.reason).slice(0, 600)));
  const mode = new URLSearchParams(location.search).get("mode");
  const hasil: Record<string, unknown> = { mode, gerakDikurangi: matchMedia("(prefers-reduced-motion: reduce)").matches, lebar: innerWidth, galatHalaman };
  try {
    hasil.landing = await sampai(() => document.querySelector(".kl [data-angka-bukti]"));
    await document.fonts.ready;
    await tunggu(1500);
    const kl = document.querySelector(".kl")!;
    hasil.lebarGulir = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const keluar: string[] = [];
    const tersembunyi: string[] = [];
    let diperiksa = 0;
    for (const el of kl.querySelectorAll("*")) {
      const punyaTeks = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
      if (!punyaTeks || el.closest(".kl-faq-jawab")) continue; // jawaban FAQ yang tertutup memang tidak terlihat
      if (!el.getClientRects().length) continue; // display: none (kontrol animasi saat gerak dikurangi)
      diperiksa++;
      const r = el.getBoundingClientRect();
      if (r.left < -0.5 || r.right > innerWidth + 0.5) keluar.push(`keluar layar ${Math.round(r.left)}..${Math.round(r.right)}: ${nama(el)}`);
      if (getComputedStyle(el).display !== "inline" && el.scrollWidth > el.clientWidth + 1) keluar.push(`teks terpotong ${el.scrollWidth}>${el.clientWidth}: ${nama(el)}`);
      if (!terlihat(el)) tersembunyi.push(nama(el));
    }
    hasil.diperiksa = diperiksa;
    hasil.keluar = keluar;
    hasil.tersembunyi = tersembunyi;
    hasil.targetKecil = [...kl.querySelectorAll("a, button")]
      .filter((el) => el.getClientRects().length)
      .map((el) => [el, el.getBoundingClientRect()] as const)
      .filter(([, r]) => r.width < 44 || r.height < 44)
      .map(([el, r]) => `${Math.round(r.width)}x${Math.round(r.height)} ${nama(el)}`);
    // garis bawah "tidak bisa": tepi atas garis harus di bawah tinta huruf terbawah, dengan jarak
    const sorot = kl.querySelector<HTMLElement>(".kl-sorot")!;
    const penanda = document.createElement("i");
    penanda.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
    sorot.appendChild(penanda);
    const garisDasar = penanda.getBoundingClientRect().bottom;
    penanda.remove();
    const gs = getComputedStyle(sorot);
    const kanvas = document.createElement("canvas").getContext("2d")!;
    kanvas.font = `${gs.fontWeight} ${gs.fontSize} ${gs.fontFamily}`;
    const tintaBawah = garisDasar + kanvas.measureText(sorot.textContent ?? "").actualBoundingBoxDescent;
    const tebal = parseFloat(gs.borderBottomWidth);
    const kotak = sorot.getBoundingClientRect();
    hasil.sorot = {
      jarak: kotak.bottom - tebal - tintaBawah, tebal, ukuranHuruf: parseFloat(gs.fontSize), potongan: sorot.getClientRects().length,
      warnaGaris: gs.borderBottomColor, warnaTeks: gs.color, latar: gs.backgroundImage, fontSiap: document.fonts.check(`${gs.fontSize} Anton`),
    };
    hasil.tombolTersembunyi = [...kl.querySelectorAll(".kl-nav a, .kl-aksi a")].filter((a) => !terlihat(a)).map(nama);
    hasil.sisaSplit = kl.querySelectorAll(".kl-split-line").length;
    hasil.teks = (kl as HTMLElement).innerText;
    hasil.angka = Object.fromEntries([...kl.querySelectorAll<HTMLElement>("[data-angka-bukti]")].map((e) => [e.dataset.angkaBukti, e.textContent]));
    hasil.saldo = Object.fromEntries([...kl.querySelectorAll<HTMLElement>("[data-saldo]")].map((e) => [e.dataset.saldo, e.textContent]));
    hasil.labelBukti = kl.querySelector("[data-label-bukti]")?.textContent;
    hasil.tombolAplikasi = [...kl.querySelectorAll("[data-buka-aplikasi]")].map((a) => [a.textContent, a.getAttribute("href")]);

    const warnaTema = () => document.querySelector('meta[name="theme-color"]')?.getAttribute("content");
    hasil.temaLanding = warnaTema();
    // tombol Buka aplikasi di hero, ditekan saat animasi (kalau ada) masih berjalan
    kl.querySelector<HTMLElement>(".kl-hero [data-buka-aplikasi]")!.click();
    // bundel aplikasi dibaca lewat \\wsl.localhost dan bisa lambat saat tes lain berjalan bersamaan
    hasil.aplikasiTampil = await sampai(() => document.querySelector(".bilah"), 240000);
    hasil.hashSesudahKlik = location.hash;
    hasil.landingHilang = !document.querySelector(".kl");
    hasil.temaAplikasi = warnaTema();
    const tautan: Record<string, string[]> = {};
    for (const rute of ["#/aplikasi", "#/buat", "#/tautkan", "#/token-uji"]) {
      location.hash = rute;
      await sampai(() => document.querySelector(".bilah h1"));
      await tunggu(500);
      tautan[rute] = [...document.querySelectorAll("a[href^='#']")].map((a) => a.getAttribute("href")!);
    }
    hasil.tautanAplikasi = tautan;
  } catch (e) {
    hasil.galat = String(e);
  }
  parent.postMessage(JSON.stringify(hasil), "*");
}

async function jalankanChrome(dir: string, mode: "gerak" | "tanpa-gerak", lebar = 360): Promise<HasilUkur> {
  const flag = [mode === "gerak" ? "--force-prefers-no-reduced-motion" : "--force-prefers-reduced-motion"];
  return JSON.parse(await ukurDiIframe({ dir, anak: `uji.html?mode=${mode}`, lebar, flag, virtualMs: 600_000 })) as HasilUkur;
}

/** Garis bawah oranye di "tidak bisa": satu potong, di bawah tinta huruf dengan jarak, teks ungu tanpa latar sorotan. */
function periksaSorot(h: HasilUkur) {
  const s = h.sorot;
  assert.equal(s.fontSiap, true, "font Anton belum siap saat diukur");
  assert.equal(s.potongan, 1, "garis bawah terpotong ke dua baris");
  assert.equal(s.warnaGaris, "rgb(255, 106, 77)");
  assert.equal(s.warnaTeks, "rgb(60, 13, 37)", "teks sorotan harus ungu");
  assert.equal(s.latar, "none", "masih ada latar sorotan yang menimpa huruf");
  assert.ok(s.tebal >= 3, `garis terlalu tipis (${s.tebal} px)`);
  assert.ok(s.jarak >= Math.max(2, s.ukuranHuruf * 0.03), `garis terlalu dekat atau menyentuh huruf: jarak ${s.jarak.toFixed(1)} px pada huruf ${s.ukuranHuruf} px`);
}

/** Berlaku di kedua mode: tidak ada galat, lebar 360 tanpa overflow, tombol tidak pernah disembunyikan animasi, dan
 *  Buka aplikasi membuka aplikasi yang semua tautannya tetap di aplikasi. */
function periksaUmum(h: HasilUkur, lebar = 360) {
  assert.equal(h.galat, undefined, `${h.galat}\n${h.galatHalaman.join("\n")}`);
  assert.deepEqual(h.galatHalaman, []);
  assert.equal(h.lebar, lebar);
  assert.equal(h.landing, true, "landing tidak tampil");
  assert.ok(h.lebarGulir <= lebar, `lebar gulir ${h.lebarGulir} px`);
  assert.ok(h.diperiksa > 60, `hanya ${h.diperiksa} elemen teks diperiksa`);
  assert.deepEqual(h.keluar, []);
  assert.deepEqual(h.tombolTersembunyi, []);
  assert.deepEqual(h.targetKecil, [], "target sentuh di bawah 44 x 44 px");
  assert.deepEqual(h.tombolAplikasi, [["Buka aplikasi", RUTE_APLIKASI], ["Buka aplikasi", RUTE_APLIKASI], ["Buka aplikasi", RUTE_APLIKASI]]);
  assert.equal(h.hashSesudahKlik, RUTE_APLIKASI);
  assert.equal(h.aplikasiTampil, true, "beranda aplikasi tidak tampil");
  assert.equal(h.landingHilang, true);
  assert.equal(h.temaLanding, WARNA_TEMA.landing);
  assert.equal(h.temaAplikasi, WARNA_TEMA.aplikasi);
  assert.deepEqual(Object.keys(h.tautanAplikasi), ["#/aplikasi", "#/buat", "#/tautkan", "#/token-uji"]);
  assert.ok(h.tautanAplikasi["#/buat"]!.includes(RUTE_APLIKASI), "tombol kembali di Buat grup tidak menuju beranda aplikasi");
  for (const [rute, daftar] of Object.entries(h.tautanAplikasi)) for (const href of daftar) assert.equal(jenisHalaman(href), "aplikasi", `${rute}: ${href}`);
}

test("landing: bundel terpisah, 360 px tanpa overflow, konten terlihat tanpa animasi, Buka aplikasi ke aplikasi", { timeout: 900_000 }, async (t) => {
  const dir = DIST;
  assert.ok(existsSync(join(dir, ".vite/manifest.json")), "dist-tampilan belum ada: jalankan lewat npm run test:tampilan, yang membuat build-nya dulu");
  {
    const manifest = JSON.parse(readFileSync(join(dir, ".vite/manifest.json"), "utf8")) as Manifest;

    await t.test("pembagian bundel", () => {
      const isi = (kunci: string) => readFileSync(join(dir, manifest[kunci]!.file), "utf8");
      /** chunk ini dan semua impor statisnya, yaitu yang terunduh begitu chunk ini dimuat */
      const tertutup = (kunci: string, sudah = new Set<string>()): Set<string> => {
        if (sudah.has(kunci)) return sudah;
        sudah.add(kunci);
        for (const k of manifest[kunci]!.imports ?? []) tertutup(k, sudah);
        return sudah;
      };
      const teksGraf = (kunci: string) => [...tertutup(kunci)].map(isi).join("\n");
      assert.deepEqual([...(manifest["index.html"]!.dynamicImports ?? [])].sort(), ["src/landing/Landing.tsx", "src/ui/Aplikasi.tsx"]);
      // penanda: string versi viem di pesan galatnya, dan nama plugin ScrollTrigger
      const cangkang = teksGraf("index.html");
      const landing = teksGraf("src/landing/Landing.tsx");
      const aplikasi = teksGraf("src/ui/Aplikasi.tsx");
      assert.ok(aplikasi.includes("viem@"), "penanda viem tidak ditemukan di bundel aplikasi");
      assert.ok(landing.includes("ScrollTrigger"), "penanda GSAP tidak ditemukan di bundel landing");
      assert.ok(!cangkang.includes("viem@") && !cangkang.includes("ScrollTrigger"), "cangkang membawa viem atau GSAP");
      assert.ok(!landing.includes("viem@"), "landing membawa viem");
      assert.ok(!aplikasi.includes("ScrollTrigger"), "aplikasi membawa GSAP");
      // index.html hanya memuat cangkang, dan font tidak dari Google
      const html = readFileSync(join(dir, "index.html"), "utf8");
      assert.equal([...html.matchAll(/<script|<link rel="modulepreload"|<link rel="stylesheet"/g)].length, 1);
      const css = (manifest["src/landing/Landing.tsx"]!.css ?? []).map((f) => readFileSync(join(dir, f), "utf8")).join("");
      assert.match(css, /anton-latin-400-normal-[\w-]+\.woff2/);
      assert.match(css, /dm-sans-latin-700-normal-[\w-]+\.woff2/);
      for (const f of readdirSync(join(dir, "assets"))) assert.doesNotMatch(readFileSync(join(dir, "assets", f), "latin1"), /fonts\.googleapis\.com/, f);
    });

    if (!CHROME) {
      t.skip("Chrome tidak ditemukan");
      return;
    }
    writeFileSync(join(dir, "uji.html"), readFileSync(join(dir, "index.html"), "utf8").replace("</body>", `<script>(${ukurDiHalaman.toString()})()</script></body>`));

    await t.test("Chrome 360 px, gerak dikurangi: semua konten langsung terlihat", async () => {
      const h = await jalankanChrome(dir, "tanpa-gerak");
      assert.equal(h.gerakDikurangi, true);
      periksaUmum(h);
      assert.deepEqual(h.tersembunyi, [], "ada konten yang disembunyikan walau gerak dikurangi");
      assert.equal(h.sisaSplit, 0, "SplitText berjalan walau gerak dikurangi");
      assert.doesNotMatch(h.teks, /\bpot\b/i);
      assert.doesNotMatch(h.teks, /[—–]/);
      for (const a of BUKTI_UJI.anggota) assert.equal(h.angka[a.huruf], angkaIndonesia(a.selisih, true), a.huruf);
      assert.equal(h.angka["ringkas-0"], angkaIndonesia(jumlahSelisih()));
      assert.equal(h.angka["ringkas-0"], "0");
      assert.equal(h.angka["ringkas-1"], angkaIndonesia(BUKTI_UJI.sisaKontrak));
      assert.equal(h.angka["ringkas-2"], angkaIndonesia(BUKTI_UJI.keeper.selisih, true));
      for (const a of BUKTI_UJI.anggota) assert.equal(h.saldo[a.huruf], `Saldo dompet ${angkaIndonesia(a.saldoAwal)} jadi ${angkaIndonesia(a.saldoAkhir)}`);
      assert.equal(h.labelBukti, BUKTI_UJI.label);
      periksaSorot(h);
    });

    await t.test("Chrome 1366 px, gerak dikurangi: tanpa overflow dan garis bawah judul tidak menyentuh huruf", async () => {
      const h = await jalankanChrome(dir, "tanpa-gerak", 1366);
      periksaUmum(h, 1366);
      assert.deepEqual(h.tersembunyi, []);
      periksaSorot(h);
    });

    await t.test("Chrome 360 px, gerak normal: animasi aktif tanpa galat, tanpa overflow, tombol tetap terlihat", async () => {
      const h = await jalankanChrome(dir, "gerak");
      assert.equal(h.gerakDikurangi, false);
      periksaUmum(h);
      // bukti cabang animasi aktif: kartu di bawah layar menunggu di-scroll
      assert.ok(h.tersembunyi.length > 10, `cabang animasi tidak aktif (${h.tersembunyi.length} elemen tersembunyi)`);
    });
  }
});

// Landing diuji dari hasil build sungguhan (vite build ke folder sementara):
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
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "vite";
import { BUKTI_UJI, angkaIndonesia, jumlahSelisih } from "../src/landing/isi.ts";
import { RUTE_APLIKASI, WARNA_TEMA, jenisHalaman } from "../src/rute.ts";

const CHROME = ["/mnt/c/Program Files/Google/Chrome/Application/chrome.exe", "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => existsSync(p));
const AKAR = fileURLToPath(new URL("..", import.meta.url));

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

const INDUK = (mode: string) =>
  `<!doctype html><html><body style="margin:0"><iframe src="uji.html?mode=${mode}" width="360" height="800" style="border:0;display:block"></iframe>` +
  `<script>addEventListener("message", (e) => document.body.setAttribute("data-hasil", e.data));</script></body></html>`;

/** Path Linux ke URL berkas yang bisa dibuka Chrome (Chrome Windows membaca berkas WSL lewat \\wsl.localhost). */
function urlBerkas(path: string): string {
  if (!CHROME!.startsWith("/mnt/")) return `file://${path}`;
  return `file:${execFileSync("wslpath", ["-w", path], { encoding: "utf8" }).trim().replaceAll("\\", "/")}`;
}

async function jalankanChrome(dir: string, mode: "gerak" | "tanpa-gerak"): Promise<HasilUkur> {
  writeFileSync(join(dir, `induk-${mode}.html`), INDUK(mode));
  const flagGerak = mode === "gerak" ? "--force-prefers-no-reduced-motion" : "--force-prefers-reduced-motion";
  const { stdout } = await promisify(execFile)(
    CHROME!,
    ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=600,900", "--force-device-scale-factor=1", "--allow-file-access-from-files",
      flagGerak, "--virtual-time-budget=600000", "--dump-dom", urlBerkas(join(dir, `induk-${mode}.html`))],
    { encoding: "utf8", timeout: 240_000, maxBuffer: 20_000_000 },
  );
  const mentah = /data-hasil="([^"]*)"/.exec(stdout)?.[1];
  assert.ok(mentah, `hasil ukur tidak terbaca (${mode}): ${stdout.slice(0, 300)}`);
  return JSON.parse(mentah.replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&#39;", "'").replaceAll("&amp;", "&")) as HasilUkur;
}

/** Berlaku di kedua mode: tidak ada galat, lebar 360 tanpa overflow, tombol tidak pernah disembunyikan animasi, dan
 *  Buka aplikasi membuka aplikasi yang semua tautannya tetap di aplikasi. */
function periksaUmum(h: HasilUkur) {
  assert.equal(h.galat, undefined, `${h.galat}\n${h.galatHalaman.join("\n")}`);
  assert.deepEqual(h.galatHalaman, []);
  assert.equal(h.lebar, 360);
  assert.equal(h.landing, true, "landing tidak tampil");
  assert.ok(h.lebarGulir <= 360, `lebar gulir ${h.lebarGulir} px`);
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
  const dir = mkdtempSync(join(tmpdir(), "kocok-landing-"));
  try {
    await build({ root: AKAR, configFile: join(AKAR, "vite.config.ts"), logLevel: "silent", build: { outDir: dir, emptyOutDir: true, manifest: true } });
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
    });

    await t.test("Chrome 360 px, gerak normal: animasi aktif tanpa galat, tanpa overflow, tombol tetap terlihat", async () => {
      const h = await jalankanChrome(dir, "gerak");
      assert.equal(h.gerakDikurangi, false);
      periksaUmum(h);
      // bukti cabang animasi aktif: kartu di bawah layar menunggu di-scroll
      assert.ok(h.tersembunyi.length > 10, `cabang animasi tidak aktif (${h.tersembunyi.length} elemen tersembunyi)`);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Landing dalam bahasa Inggris di Chrome headless selebar 360 px (dua bahasa, tahap 2), gerak dikurangi supaya semua
// konten di posisi akhirnya. Bahasa dipilih lewat localStorage seperti pilihan pengguna. Diperiksa: tidak ada teks
// keluar layar atau terpotong, navigasi (logo, ID / EN, Open the app) satu baris, target sentuh 44 px, tombol bahasa
// dengan EN aktif, angka bukti memakai format Inggris dari BUKTI_UJI, dan tidak ada teks Indonesia yang tertinggal.
// Versi Indonesia diperiksa di landing.tampilan.ts. Dijalankan lewat npm run test:tampilan (sesudah build).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isiLanding } from "../../src/landing/isi.ts";
import { CHROME, ukurDiIframe } from "./chrome-iframe.ts";

const DIST = fileURLToPath(new URL("../../dist-tampilan/", import.meta.url));
const EN = isiLanding("en");

/** Diukur di halaman (dijalankan Chrome, jadi hanya JavaScript biasa). */
async function ukurLandingEn() {
  const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const sampai = async (f: () => unknown, batas = 240000) => {
    const t0 = Date.now();
    while (!f()) {
      if (Date.now() - t0 > batas) return false;
      await tunggu(100);
    }
    return true;
  };
  const hasil: Record<string, unknown> = { lebar: innerWidth };
  try {
    hasil.siap = await sampai(() => document.querySelector(".kl .kl-kaki"));
    await document.fonts.ready;
    const kl = document.querySelector(".kl") as HTMLElement;
    const nama = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} "${(el.textContent ?? "").trim().slice(0, 40)}"`;
    const keluar: string[] = [];
    for (const el of [...kl.querySelectorAll("*")]) {
      if (!el.getClientRects().length || el.closest("[aria-hidden='true']")) continue;
      const teks = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join("").trim();
      if (!teks) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -0.5 || r.right > innerWidth + 0.5) keluar.push(`keluar ${Math.round(r.left)}..${Math.round(r.right)}: ${nama(el)}`);
      if (getComputedStyle(el).display !== "inline" && el.scrollWidth > el.clientWidth + 1) keluar.push(`terpotong ${el.scrollWidth}>${el.clientWidth}: ${nama(el)}`);
    }
    hasil.keluar = keluar;
    hasil.lebarGulir = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    // navigasi satu baris: logo, pilihan bahasa, dan tombol aplikasi di tinggi yang sama
    const nav = document.querySelector(".kl-nav")!;
    hasil.nav = [...nav.children].filter((c) => c.getClientRects().length).map((c) => {
      const r = c.getBoundingClientRect();
      return { kelas: c.className, atas: Math.round(r.top), bawah: Math.round(r.bottom), kanan: Math.round(r.right) };
    });
    hasil.targetKecil = [...kl.querySelectorAll("button, a[href]")]
      .filter((el) => el.getClientRects().length && !el.closest("[aria-hidden='true']"))
      .filter((el) => !(el.tagName === "A" && (el.parentElement?.textContent ?? "").trim().length > (el.textContent ?? "").trim().length + 1))
      .map((el) => [el, el.getBoundingClientRect()] as const)
      .filter(([, r]) => r.width < 44 || r.height < 44)
      .map(([el, r]) => `${Math.round(r.width)}x${Math.round(r.height)} ${nama(el)}`);
    hasil.lang = document.documentElement.lang;
    hasil.tombolBahasa = [...document.querySelectorAll(".kl-bahasa button")].map((b) => `${b.textContent}:${b.getAttribute("aria-pressed")}`);
    hasil.tombolAplikasi = [...kl.querySelectorAll("[data-buka-aplikasi]")].map((a) => (a.textContent ?? "").trim());
    hasil.saldo = Object.fromEntries([...kl.querySelectorAll("[data-saldo]")].map((el) => [el.getAttribute("data-saldo"), (el.textContent ?? "").trim()]));
    hasil.angka = Object.fromEntries([...kl.querySelectorAll("[data-angka-bukti]")].map((el) => [el.getAttribute("data-angka-bukti"), (el.textContent ?? "").trim()]));
    hasil.teks = kl.innerText;
  } catch (e) {
    hasil.galat = String((e as Error)?.stack ?? e);
  }
  parent.postMessage(JSON.stringify(hasil), "*");
}

interface Hasil {
  lebar: number;
  siap: boolean;
  galat?: string;
  keluar: string[];
  lebarGulir: number;
  nav: { kelas: string; atas: number; bawah: number; kanan: number }[];
  targetKecil: string[];
  lang: string;
  tombolBahasa: string[];
  tombolAplikasi: string[];
  saldo: Record<string, string>;
  angka: Record<string, string>;
  teks: string;
}

test("landing bahasa Inggris di Chrome 360 px", { timeout: 600_000 }, async (t) => {
  assert.ok(existsSync(join(DIST, "index.html")), "dist-tampilan belum ada: jalankan lewat npm run test:tampilan");
  if (!CHROME) {
    t.skip("Chrome tidak ditemukan");
    return;
  }
  const html = readFileSync(join(DIST, "index.html"), "utf8")
    .replace("<head>", `<head><script>try { localStorage.setItem("kocok:bahasa", "en"); } catch {}</script>`)
    .replace("</body>", `<script>(${ukurLandingEn.toString()})()</script></body>`);
  writeFileSync(join(DIST, "landing-en.html"), html);
  const h = JSON.parse(await ukurDiIframe({ dir: DIST, anak: "landing-en.html", lebar: 360, tinggi: 800, flag: ["--force-prefers-reduced-motion"], virtualMs: 600_000 })) as Hasil;

  assert.equal(h.galat, undefined, h.galat);
  assert.equal(h.siap, true, "landing tidak pernah tampil");
  assert.equal(h.lebar, 360);
  assert.ok(h.lebarGulir <= 360, `lebar gulir ${h.lebarGulir} px`);
  assert.deepEqual(h.keluar, [], "ada teks yang keluar layar atau terpotong");
  assert.deepEqual(h.targetKecil, [], "target sentuh di bawah 44 x 44 px");
  // navigasi satu baris dan tidak keluar layar
  assert.ok(h.nav.length >= 3, JSON.stringify(h.nav));
  const atas = new Set(h.nav.map((n) => n.atas));
  assert.ok(Math.max(...h.nav.map((n) => n.bawah)) - Math.min(...h.nav.map((n) => n.atas)) <= 60, `navigasi lebih dari satu baris: ${JSON.stringify(h.nav)} (${[...atas].join(", ")})`);
  assert.ok(h.nav.every((n) => n.kanan <= 360), JSON.stringify(h.nav));
  // pilihan bahasa
  assert.equal(h.lang, "en");
  assert.deepEqual(h.tombolBahasa, ["ID:false", "EN:true"]);
  assert.deepEqual(h.tombolAplikasi, [EN.TOMBOL_APLIKASI, EN.TOMBOL_APLIKASI, EN.TOMBOL_APLIKASI]);
  // angka bukti dari BUKTI_UJI, format Inggris (koma ribuan)
  assert.deepEqual(h.saldo, { A: "Wallet balance 974 to 942", B: "Wallet balance 997 to 994", C: "Wallet balance 1,015 to 1,043" });
  assert.deepEqual(h.angka, { A: "-32", B: "-3", C: "+28", "ringkas-0": "0", "ringkas-1": "0", "ringkas-2": "+7" });
  assert.ok(h.teks.includes(EN.BUKTI_UJI.label));
  // tidak ada teks Indonesia yang tertinggal (nama dompet uji tidak tampil)
  assert.doesNotMatch(h.teks, /\b(yang|dan|tidak|setor|jaminan|putaran|Buka aplikasi|Cara kerja|Tanya jawab|anggota|ketua)\b/, "teks Indonesia di landing Inggris");
  assert.doesNotMatch(h.teks, /[—–]/);
});

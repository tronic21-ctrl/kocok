// Landing dalam bahasa Inggris di Chrome headless selebar 360 px (dua bahasa, tahap 2), gerak dikurangi supaya semua
// konten di posisi akhirnya. Bahasa dipilih lewat localStorage seperti pilihan pengguna. Diperiksa: tidak ada teks
// keluar layar atau terpotong, navigasi (logo, ID / EN, Open the app) satu baris, target sentuh 44 px, tombol bahasa
// dengan EN aktif, angka bukti memakai format Inggris dari BUKTI_UJI, dan tidak ada teks Indonesia yang tertinggal.
// Versi Indonesia diperiksa di landing.tampilan.ts. Tes kedua di file ini: tombol bahasa setipis bilah aplikasi dan
// frasa sorot judul hero di barisnya sendiri, ID dan EN, 360 dan 1366 px. Dijalankan lewat npm run test:tampilan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { TINGGI_VISUAL_BAHASA } from "../../src/bahasa/ukuran.ts";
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

/** Tombol bahasa dan judul hero, diukur di halaman (JavaScript biasa). `klik` = tekan tombol EN dulu (ganti bahasa). */
async function ukurNavJudul(cfg: { klik: boolean }) {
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
    if (cfg.klik) {
      (document.querySelector('.kl-bahasa button[lang="en"]') as HTMLButtonElement).click();
      hasil.siap = await sampai(() => document.documentElement.lang === "en" && (document.querySelector(".kl-judul-hero")?.textContent ?? "").startsWith("The arisan"), 30000);
    }
    await document.fonts.ready;
    const tinggi = (el: Element | null) => (el ? Math.round(el.getBoundingClientRect().height * 10) / 10 : -1);
    hasil.lang = document.documentElement.lang;
    hasil.pil = [...document.querySelectorAll(".kl-bahasa button > span")].map(tinggi);
    hasil.areaTekan = [...document.querySelectorAll(".kl-bahasa button")].map((b) => {
      const r = b.getBoundingClientRect();
      return Math.min(r.width, r.height);
    });
    hasil.aksi = tinggi(document.querySelector(".kl-nav .kl-tombol-kecil"));
    // frasa sorot di barisnya sendiri: tidak ada teks judul lain yang titik tengah tegaknya di dalam kotak sorot (kotak
    // teks baris atas dan bawah sedikit bertumpuk karena line-height judul 1,02, jadi tumpukan tepi tidak dihitung)
    const h1 = document.querySelector(".kl-judul-hero")!;
    const sorot = h1.querySelector(".kl-sorot")!;
    const rs = sorot.getBoundingClientRect();
    hasil.potonganSorot = sorot.getClientRects().length;
    const sebaris: string[] = [];
    const jalan = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    for (let n = jalan.nextNode(); n; n = jalan.nextNode()) {
      if (sorot.contains(n) || !(n.textContent ?? "").trim()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const k of r.getClientRects()) {
        const tengah = (k.top + k.bottom) / 2;
        if (k.width > 0 && tengah > rs.top && tengah < rs.bottom) sebaris.push((n.textContent ?? "").trim());
      }
    }
    hasil.sebarisSorot = sebaris;
    // bagian judul (blok), bukan baris di layar: innerText hanya memecah di blok dan <br>, tidak di baris yang patah
    // karena lebarnya. Baris yang sebenarnya diukur dari posisi kata di tes "tidak ada baris satu kata" di bawah.
    hasil.judul = (h1 as HTMLElement).innerText.split("\n").map((b) => b.trim()).filter(Boolean);
  } catch (e) {
    hasil.galat = String((e as Error)?.stack ?? e);
  }
  parent.postMessage(JSON.stringify(hasil), "*");
}

test("tombol bahasa setipis bilah aplikasi dan frasa sorot di barisnya sendiri, ID dan EN, 360 dan 1366 px", { timeout: 1_200_000 }, async (t) => {
  if (!CHROME || !existsSync(join(DIST, "index.html"))) {
    t.skip("Chrome atau dist-tampilan tidak ada");
    return;
  }
  const kasus: { nama: string; bahasa?: "en"; klik?: boolean; lebar: number; sorot: string }[] = [
    { nama: "ID 360", lebar: 360, sorot: isiLanding("id").HERO.judulSorot },
    { nama: "ID 1366", lebar: 1366, sorot: isiLanding("id").HERO.judulSorot },
    { nama: "EN 360", bahasa: "en", lebar: 360, sorot: EN.HERO.judulSorot },
    { nama: "EN 1366", bahasa: "en", lebar: 1366, sorot: EN.HERO.judulSorot },
    // ganti bahasa lewat tombol: judul dipasang ulang dan frasa sorot tetap sendiri
    { nama: "ID ke EN 360", klik: true, lebar: 360, sorot: EN.HERO.judulSorot },
  ];
  for (const k of kasus) {
    await t.test(k.nama, async () => {
      const simpan = k.bahasa ? `try { localStorage.setItem("kocok:bahasa", "en"); } catch {}` : `try { localStorage.removeItem("kocok:bahasa"); } catch {}`;
      const html = readFileSync(join(DIST, "index.html"), "utf8")
        .replace("<head>", `<head><script>${simpan}</script>`)
        .replace("</body>", `<script>(${ukurNavJudul.toString()})(${JSON.stringify({ klik: !!k.klik })})</script></body>`);
      writeFileSync(join(DIST, "landing-nav-judul.html"), html);
      const h = JSON.parse(await ukurDiIframe({ dir: DIST, anak: "landing-nav-judul.html", lebar: k.lebar, tinggi: 900, flag: ["--force-prefers-reduced-motion"], virtualMs: 600_000 })) as {
        galat?: string; siap: boolean; lang: string; pil: number[]; areaTekan: number[]; aksi: number; potonganSorot: number; sebarisSorot: string[]; judul: string[];
      };
      assert.equal(h.galat, undefined, h.galat);
      assert.equal(h.siap, true);
      console.log(`${k.nama}: pil bahasa ${h.pil.join("/")} px, tombol Buka aplikasi ${h.aksi} px, bagian judul ${JSON.stringify(h.judul)}`);
      // tombol bahasa: tinggi pil sama dengan bilah aplikasi (satu CSS), tidak lebih tinggi dari tombol aksi
      for (const p of h.pil) assert.ok(Math.abs(p - TINGGI_VISUAL_BAHASA) <= 0.5, `pil bahasa ${p} px, bilah aplikasi ${TINGGI_VISUAL_BAHASA} px`);
      assert.ok(Math.max(...h.pil) < h.aksi, `pil bahasa ${h.pil} px tidak lebih pendek dari tombol aksi ${h.aksi} px`);
      for (const a of h.areaTekan) assert.ok(a >= 44, `area tekan tombol bahasa ${a} px`);
      // frasa sorot di barisnya sendiri dan satu potong
      assert.equal(h.potonganSorot, 1, "garis sorot terpotong");
      assert.deepEqual(h.sebarisSorot, [], `teks lain sebaris dengan frasa sorot: ${JSON.stringify(h.sebarisSorot)} di ${JSON.stringify(h.judul)}`);
      assert.ok(h.judul.includes(k.sorot), `frasa sorot bukan baris sendiri: ${JSON.stringify(h.judul)}`);
      assert.equal(h.judul.length, 3, `judul hero harus tiga bagian: ${JSON.stringify(h.judul)}`);
    });
  }
});

/** Baris judul hero dan judul bukti dari posisi setiap kata di layar (Range per kata, dikelompokkan per tinggi tengahnya),
 *  bukan dari innerText: innerText hanya memecah di <br> dan blok, tidak di baris yang patah karena lebarnya. */
async function ukurBarisJudul() {
  const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const t0 = Date.now();
  while (!document.querySelector(".kl .kl-kaki") && Date.now() - t0 < 240000) await tunggu(100);
  await document.fonts.ready;
  const barisKata = (el: Element) => {
    const kata: { teks: string; tengah: number; tinggi: number; kalimat: number }[] = [];
    let kalimat = 0;
    const jalan = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = jalan.nextNode(); n; n = jalan.nextNode()) {
      const t = n.textContent ?? "";
      for (const m of t.matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const k = [...r.getClientRects()].find((x) => x.width > 0);
        if (!k) continue;
        kata.push({ teks: m[0], tengah: (k.top + k.bottom) / 2, tinggi: k.height, kalimat });
        if (/[.!?]$/.test(m[0])) kalimat++;
      }
    }
    const baris: { tengah: number; kata: typeof kata }[] = [];
    for (const w of kata) {
      const b = baris.find((x) => Math.abs(x.tengah - w.tengah) < w.tinggi / 2);
      if (b) b.kata.push(w);
      else baris.push({ tengah: w.tengah, kata: [w] });
    }
    return baris.sort((a, b) => a.tengah - b.tengah).map((b) => b.kata.map((w) => ({ teks: w.teks, kalimat: w.kalimat })));
  };
  const hasil = {
    lebar: innerWidth,
    hero: barisKata(document.querySelector(".kl-judul-hero")!),
    sorot: (document.querySelector(".kl-sorot")?.textContent ?? "").trim(),
    bukti: barisKata(document.querySelector("#kl-bukti-judul")!),
  };
  parent.postMessage(JSON.stringify(hasil), "*");
}

test("judul hero dan judul bukti: tidak ada baris satu kata, kalimat kedua judul bukti di baris baru, ID dan EN, 360, 1366, 1920 px", { timeout: 1_800_000 }, async (t) => {
  if (!CHROME || !existsSync(join(DIST, "index.html"))) {
    t.skip("Chrome atau dist-tampilan tidak ada");
    return;
  }
  for (const bahasa of ["id", "en"] as const) {
    for (const lebar of [360, 1366, 1920]) {
      await t.test(`${bahasa.toUpperCase()} ${lebar} px`, async () => {
        const simpan = bahasa === "en" ? `try { localStorage.setItem("kocok:bahasa", "en"); } catch {}` : `try { localStorage.removeItem("kocok:bahasa"); } catch {}`;
        const html = readFileSync(join(DIST, "index.html"), "utf8")
          .replace("<head>", `<head><script>${simpan}</script>`)
          .replace("</body>", `<script>(${ukurBarisJudul.toString()})()</script></body>`);
        writeFileSync(join(DIST, "landing-baris-judul.html"), html);
        const h = JSON.parse(await ukurDiIframe({ dir: DIST, anak: "landing-baris-judul.html", lebar, tinggi: 900, flag: ["--force-prefers-reduced-motion"], virtualMs: 600_000 })) as {
          lebar: number; sorot: string; hero: { teks: string; kalimat: number }[][]; bukti: { teks: string; kalimat: number }[][];
        };
        const tulis = (b: { teks: string }[][]) => b.map((x) => x.map((w) => w.teks).join(" ")).join(" / ");
        console.log(`${bahasa} ${lebar}: hero "${tulis(h.hero)}", bukti "${tulis(h.bukti)}"`);
        assert.equal(h.lebar, lebar);
        for (const [nama, baris] of [["hero", h.hero], ["bukti", h.bukti]] as const) {
          for (const b of baris) assert.ok(b.length >= 2, `${nama}: baris berisi satu kata "${b[0]?.teks}" (${tulis(baris)})`);
        }
        // frasa sorot di barisnya sendiri
        assert.ok(h.hero.some((b) => b.map((w) => w.teks).join(" ") === h.sorot), `frasa sorot "${h.sorot}" tidak di barisnya sendiri: ${tulis(h.hero)}`);
        // judul bukti: setiap baris berisi kata dari satu kalimat saja, jadi kalimat kedua mulai di baris baru
        assert.ok(h.bukti.some((b) => b[0]!.kalimat === 1), "kalimat kedua judul bukti tidak terukur");
        for (const b of h.bukti) assert.equal(new Set(b.map((w) => w.kalimat)).size, 1, `kalimat bercampur di satu baris: ${tulis(h.bukti)}`);
      });
    }
  }
});

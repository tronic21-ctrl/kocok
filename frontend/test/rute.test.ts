// Landing menjadi halaman depan, tapi tautan yang sudah beredar tetap membuka aplikasi: #/grup/N, #/buat, #/tautkan,
// #/token-uji, dan tautan dari bot Telegram. Tes kedua dan ketiga memindai kode supaya tidak ada tautan di dalam
// aplikasi atau pesan bot yang tanpa sengaja membawa pengguna ke landing (misalnya "#/" yang dulu berarti beranda).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { groupLink } from "../../agent/src/pengingat/jadwal.ts";
import { RUTE_APLIKASI, WARNA_TEMA, bagianLanding, jenisHalaman } from "../src/rute.ts";

test("rute lama ke aplikasi, halaman depan dan tautan bagian ke landing", () => {
  for (const h of [RUTE_APLIKASI, "#/grup/1", "#/grup/123456789012", "#/buat", "#/tautkan", "#/token-uji", "#/tidak-dikenal"]) {
    assert.equal(jenisHalaman(h), "aplikasi", h);
  }
  for (const h of ["", "#", "#/", "#cara", "#bukti", "#risiko", "#tanya"]) assert.equal(jenisHalaman(h), "landing", h);
  assert.equal(RUTE_APLIKASI, "#/aplikasi");
  assert.equal(bagianLanding("#bukti"), "bukti");
  assert.equal(bagianLanding("#/grup/1"), undefined);
  assert.equal(bagianLanding("#"), undefined);
  assert.equal(bagianLanding("#<img>"), undefined);
});

test("tautan grup dan /tautkan dari bot Telegram membuka aplikasi", () => {
  const tautan = groupLink("https://kocokarisan.vercel.app", 7).trim().replace(/^Buka grup: /, "");
  assert.equal(new URL(tautan).hash, "#/grup/7");
  assert.equal(jenisHalaman(new URL(tautan).hash), "aplikasi");
  // setiap `${appUrl}/#...` di kode agent harus menuju rute aplikasi
  const berkas = semuaBerkas(new URL("../../agent/src/", import.meta.url));
  let jumlah = 0;
  for (const f of berkas) {
    for (const m of readFileSync(f, "utf8").matchAll(/\$\{appUrl\}\/(#[^\s`"'$]*)/g)) {
      jumlah++;
      assert.equal(jenisHalaman(m[1]!), "aplikasi", `${f.pathname}: ${m[1]}`);
    }
  }
  assert.ok(jumlah >= 2, "tautan /#/grup dan /#/tautkan di agent tidak ditemukan");
});

test("tidak ada tautan di dalam aplikasi yang membawa pengguna ke landing", () => {
  const berkas = semuaBerkas(new URL("../src/ui/", import.meta.url)).filter((f) => f.pathname.endsWith(".tsx"));
  assert.ok(berkas.length >= 8);
  const tujuan: string[] = [];
  for (const f of berkas) {
    const src = readFileSync(f, "utf8");
    const nama = f.pathname.split("/").pop()!;
    // href="..." / href={`...`} / href={X}
    for (const m of src.matchAll(/href=(?:"([^"]*)"|\{`([^`]*)`\}|\{([^}]*)\})/g)) {
      const teks = m[1] ?? m[2];
      if (teks !== undefined) tujuan.push(`${nama}|${teks}`);
      else tujuan.push(`${nama}|{${m[3]}}`);
    }
    // location.hash = "..." atau `...`
    for (const m of src.matchAll(/location\.hash\s*=\s*(?:"([^"]*)"|`([^`]*)`|([^;)\n]*))/g)) {
      tujuan.push(`${nama}|${m[1] ?? m[2] ?? `{${m[3]?.trim()}}`}`);
    }
    // pindah halaman lewat cara lain tidak dipakai di aplikasi
    assert.doesNotMatch(src, /location\.(href|pathname)\s*=(?!=)|location\.(assign|replace)\(|history\.(push|replace)State/, nama);
  }
  // tujuan berupa ekspresi hanya boleh salah satu dari ini (tautan luar atau rute aplikasi)
  const EKSPRESI_LUAR = new Set(["{RUTE_APLIKASI}", "{status.tautan}", "{j.faucet}"]);
  assert.ok(tujuan.some((t) => t.endsWith("|{RUTE_APLIKASI}")), "tombol kembali tidak memakai RUTE_APLIKASI");
  for (const t of tujuan) {
    const [nama, isi] = t.split("|") as [string, string];
    if (isi.startsWith("{`https://")) continue; // template bersarang, misalnya tautan wa.me
    if (isi.startsWith("{")) {
      assert.ok(EKSPRESI_LUAR.has(isi), `${nama}: tujuan ${isi} belum diperiksa, tambahkan ke daftar kalau memang tautan luar`);
      continue;
    }
    if (/^https:\/\//.test(isi)) continue;
    const hash = isi.replace(/\$\{.*$/, "1"); // "#/grup/${id}" -> "#/grup/1"
    assert.ok(hash.startsWith("#"), `${nama}: tujuan ${isi} bukan hash dan bukan https`);
    assert.equal(jenisHalaman(hash), "aplikasi", `${nama}: ${isi} membawa ke landing`);
  }
});

test("warna bilah browser: landing dan aplikasi krem seperti bilah atasnya, diganti cangkang saat pindah halaman", () => {
  assert.equal(WARNA_TEMA.landing, "#fff8e8");
  assert.equal(WARNA_TEMA.aplikasi, "#fff8e8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, new RegExp(`<meta name="theme-color" content="${WARNA_TEMA.aplikasi}" />`));
  // warna bilah browser sama dengan token krem bersama, dan bilah atas aplikasi memakai token itu
  assert.match(readFileSync(new URL("../src/token.css", import.meta.url), "utf8"), new RegExp(`--kocok-krem: ${WARNA_TEMA.aplikasi};`));
  assert.match(readFileSync(new URL("../src/ui/styles.css", import.meta.url), "utf8"), /\.bilah \{\s*background: var\(--kocok-krem\);/);
  const cangkang = readFileSync(new URL("../src/Cangkang.tsx", import.meta.url), "utf8");
  assert.match(cangkang, /setAttribute\("content", WARNA_TEMA\[jenis\]\)/);
});

function semuaBerkas(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? semuaBerkas(new URL(`${e.name}/`, dir)) : /\.tsx?$/.test(e.name) ? [new URL(e.name, dir)] : [],
  );
}

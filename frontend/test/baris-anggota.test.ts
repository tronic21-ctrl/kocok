// Temuan 1 uji testnet grup 3: status panjang ("! Tidak setor, setoran diambil dari jaminan saat kocok") membuat kolom
// nama terjepit, alamat 0x01C8...7752 patah satu huruf per baris, dan status keluar dari kartu. Sekarang alamat pendek
// tidak boleh patah, dan status panjang turun ke baris kedua di bawah nama. Tes kedua mengukur tata letak betulan di
// Chrome headless selebar 360 px dengan stylesheet aplikasi (dilewati kalau Chrome tidak ada di mesin ini).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { STATUS_PENDEK_MAKS, statusDiBawah } from "../src/logika/tampilan.ts";

const TERPANJANG = "Masuk antrean saat kocok, lalu dapat giliran putaran ini";
const PENDEK = ["Sudah buka", "Ikut undian", "! Antre", "! Belum buka", "! Dikeluarkan", "Sudah gabung", "Selesai", "! Belum setor", "Sudah setor"];

test("status pendek tetap di kanan, status panjang turun ke bawah nama", () => {
  for (const s of PENDEK) assert.equal(statusDiBawah(s), false, s);
  for (const s of ["! Tidak setor, setoran diambil dari jaminan saat kocok", TERPANJANG, "Sudah setor (giliran putaran 1)", "! Masuk antrean saat kocok (jaminan tidak cukup)"]) {
    assert.equal(statusDiBawah(s), true, s);
  }
  assert.equal(STATUS_PENDEK_MAKS, 14);
});

test("komponen baris anggota memakai aturan yang sama dan alamat pendek yang tidak patah", () => {
  const src = readFileSync(new URL("../src/ui/komponen.tsx", import.meta.url), "utf8");
  assert.match(src, /statusDiBawah\(status\.teks\)/);
  assert.match(src, /className="alamat-pendek"/);
  const css = readFileSync(new URL("../src/ui/styles.css", import.meta.url), "utf8");
  assert.match(css, /\.alamat-pendek \{[^}]*white-space: nowrap/);
});

const CHROME = ["/mnt/c/Program Files/Google/Chrome/Application/chrome.exe", "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => existsSync(p));

/** Markup sama dengan BarisAnggota di komponen.tsx (nama panggilan, alamat pendek, tombol ubah nama, status). */
function baris(nama: string, alamat: string, status: string, kamu = false): string {
  const bawah = statusDiBawah(status);
  const kelas = status.startsWith("! ") ? "status-perhatian" : "status-biasa";
  return (
    `<li${kamu ? ' class="kamu"' : ""}><span class="inisial">UK</span><span class="nama"><b>${nama}</b>` +
    `<small class="alamat"><span class="alamat-pendek">${alamat}</span> <button class="tautan" style="min-height:0;padding:0;font-size:14px">ubah nama</button></small>` +
    (bawah ? `<small class="status-bawah ${kelas}">${status}</small>` : "") +
    `</span>${bawah ? "" : `<span class="kanan ${kelas}">${status}</span>`}</li>`
  );
}

test("di lebar 360 px alamat pendek tidak patah dan status tidak keluar dari kartu", { skip: CHROME ? false : "Chrome tidak ditemukan", timeout: 200_000 }, () => {
  const css = readFileSync(new URL("../src/ui/styles.css", import.meta.url), "utf8");
  const status = [TERPANJANG, "! Tidak setor, setoran diambil dari jaminan saat kocok", "! Masuk antrean saat kocok (jaminan tidak cukup)", "Sudah dapat giliran (putaran 1)", ...PENDEK];
  const isi = status.map((s, i) => baris(i === 0 ? "Uji Ketua Panjang Sekali" : "Uji 2", "0x01C8...7752", s, i === 1)).join("");
  // setiap baris diukur: alamat pendek harus satu baris, dan tepi kanan isi tidak melewati tepi kanan baris
  const ukur = `<script>
    const hasil = [...document.querySelectorAll("li")].map((li) => {
      const a = li.querySelector(".alamat-pendek"); const r = li.getBoundingClientRect();
      const lebihKanan = [...li.querySelectorAll("*")].some((x) => x.getBoundingClientRect().right > r.right + 0.5);
      return (a.getClientRects().length === 1 && a.scrollWidth <= a.getBoundingClientRect().width + 0.5 ? "utuh" : "patah") + "/" + (lebihKanan ? "keluar" : "di-dalam");
    });
    document.body.setAttribute("data-hasil", hasil.join(","));
  </script>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${css}</style></head>` +
    `<body><div id="root"><main class="isi"><section><ul class="daftar">${isi}</ul></section></main></div>${ukur}</body></html>`;
  const keluar = execFileSync(CHROME!, ["--headless=new", "--disable-gpu", "--window-size=360,2000", "--force-device-scale-factor=1", "--dump-dom",
    `data:text/html;base64,${Buffer.from(html).toString("base64")}`], { encoding: "utf8", timeout: 180_000, stdio: ["ignore", "pipe", "ignore"] });
  const hasil = /data-hasil="([^"]*)"/.exec(keluar)?.[1]?.split(",");
  assert.ok(hasil && hasil.length === status.length, `hasil ukur tidak terbaca: ${keluar.slice(0, 200)}`);
  hasil.forEach((h, i) => assert.equal(h, "utuh/di-dalam", status[i]));
});

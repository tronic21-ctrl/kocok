// Temuan 1 uji testnet grup 3: status panjang ("! Tidak setor, setoran diambil dari jaminan saat kocok") membuat kolom
// nama terjepit, alamat 0x01C8...7752 patah satu huruf per baris, dan status keluar dari kartu. Sekarang alamat pendek
// tidak boleh patah, dan status panjang turun ke baris kedua di bawah nama. Tes ketiga mengukur tata letak betulan di
// Chrome headless selebar 360 px dengan stylesheet aplikasi (dilewati kalau Chrome tidak ada di mesin ini).
// Dulu tes itu memakai --window-size=360, padahal jendela Chrome headless tidak bisa lebih sempit dari 500 px, jadi
// yang terukur 500 px. Sekarang halaman dimuat di iframe selebar 360 px (test/alat/chrome-iframe.ts), dan tata letak
// lama yang rusak (sebelum commit a2a509a) ikut diukur sebagai pembanding: tes harus melihatnya rusak.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { STATUS_PENDEK_MAKS, statusDiBawah } from "../src/logika/tampilan.ts";
import { CHROME, ukurDiIframe } from "./alat/chrome-iframe.ts";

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

const TOMBOL_UBAH = `<button class="tautan" style="min-height:0;padding:0;font-size:14px">ubah nama</button>`;

/** Markup sama dengan BarisAnggota di komponen.tsx. Tanpa nama panggilan, alamat pendek menjadi judul (b) dan baris
 *  kecil di bawahnya hanya berisi tombol ubah nama. */
function baris(nama: string | undefined, alamat: string, status: string, kamu = false): string {
  const bawah = statusDiBawah(status);
  const kelas = status.startsWith("! ") ? "status-perhatian" : "status-biasa";
  const judul = nama ? `<b>${nama}</b>` : `<b class="alamat-pendek">${alamat}</b>`;
  const kecil = nama ? `<span class="alamat-pendek">${alamat}</span> ${TOMBOL_UBAH}` : TOMBOL_UBAH;
  return (
    `<li${kamu ? ' class="kamu"' : ""}><span class="inisial">UK</span><span class="nama">${judul}` +
    `<small class="alamat">${kecil}</small>` +
    (bawah ? `<small class="status-bawah ${kelas}">${status}</small>` : "") +
    `</span>${bawah ? "" : `<span class="kanan ${kelas}">${status}</span>`}</li>`
  );
}

/** Markup sebelum a2a509a: status selalu di kanan, dan alamat tanpa pembungkus .alamat-pendek. */
function barisLama(nama: string | undefined, alamat: string, status: string, kamu = false): string {
  const kelas = status.startsWith("! ") ? "status-perhatian" : "status-biasa";
  return (
    `<li${kamu ? ' class="kamu"' : ""}><span class="inisial">UK</span><span class="nama"><b>${nama ?? alamat}</b>` +
    `<small class="alamat">${nama ? `${alamat} ` : ""}${TOMBOL_UBAH}</small>` +
    `</span><span class="kanan ${kelas}">${status}</span></li>`
  );
}

/** Stylesheet sebelum a2a509a: stylesheet sekarang tanpa empat aturan yang ditambahkan perbaikan itu. */
function cssLama(css: string): string {
  const tambahan = [
    /\.alamat-pendek \{ white-space: nowrap; \}\n/,
    /\.nama b\.alamat-pendek \{ overflow-wrap: normal; \}\n/,
    /\.nama small\.status-bawah \{[^}]*\}\n/,
    /\.nama small\.status-bawah\.status-biasa \{[^}]*\}\n/,
  ];
  for (const r of tambahan) {
    assert.match(css, r, "aturan perbaikan a2a509a tidak ditemukan, pembanding tata letak lama perlu diperbarui");
    css = css.replace(r, "");
  }
  return css;
}

// setiap baris diukur: alamat pendek (atau teks alamat lama) harus satu baris, dan tepi kanan isi tidak melewati tepi
// kanan baris. Hasil dikirim ke halaman induk bersama lebar layar yang sebenarnya.
const UKUR = `<script>
  const ALAMAT = "0x01C8...7752";
  const hasil = [...document.querySelectorAll("li")].map((li) => {
    const r = li.getBoundingClientRect();
    const lebihKanan = [...li.querySelectorAll("*")].some((x) => x.getBoundingClientRect().right > r.right + 0.5);
    // teks alamat diukur lewat Range: utuh kalau semua kotak hurufnya ada di satu baris
    const jalan = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    let simpul; while ((simpul = jalan.nextNode()) && !simpul.textContent.includes(ALAMAT));
    const awal = simpul.textContent.indexOf(ALAMAT);
    const rentang = document.createRange(); rentang.setStart(simpul, awal); rentang.setEnd(simpul, awal + ALAMAT.length);
    const baris = new Set([...rentang.getClientRects()].filter((k) => k.width > 0).map((k) => Math.round(k.top)));
    return (baris.size === 1 ? "utuh" : "patah") + "/" + (lebihKanan ? "keluar" : "di-dalam");
  });
  parent.postMessage(JSON.stringify({ lebar: innerWidth, hasil }), "*");
</script>`;

const STATUS_UJI = [TERPANJANG, "! Tidak setor, setoran diambil dari jaminan saat kocok", "! Masuk antrean saat kocok (jaminan tidak cukup)", "Sudah dapat giliran (putaran 1)", ...PENDEK];

/** Setiap status diuji dua kali: dengan nama panggilan, dan tanpa nama (alamat menjadi judul, kasus temuan 1). */
const BARIS_UJI = STATUS_UJI.flatMap((s, i) => [
  { nama: i === 0 ? "Uji Ketua Panjang Sekali" : "Uji 2", status: s, kamu: i === 1 },
  { nama: undefined, status: s, kamu: false },
]);

async function ukurBaris(dir: string, nama: string, css: string, buatBaris: (n: string | undefined, a: string, s: string, k: boolean) => string) {
  const isi = BARIS_UJI.map((b) => buatBaris(b.nama, "0x01C8...7752", b.status, b.kamu)).join("");
  writeFileSync(
    join(dir, nama),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${css}</style></head>` +
      `<body><div id="root"><main class="isi"><section><ul class="daftar">${isi}</ul></section></main></div>${UKUR}</body></html>`,
  );
  return JSON.parse(await ukurDiIframe({ dir, anak: nama, lebar: 360 })) as { lebar: number; hasil: string[] };
}

test("di lebar 360 px alamat pendek tidak patah dan status tidak keluar dari kartu, dan tata letak lama terlihat rusak", { skip: CHROME ? false : "Chrome tidak ditemukan", timeout: 300_000 }, async () => {
  const css = readFileSync(new URL("../src/ui/styles.css", import.meta.url), "utf8");
  const dir = mkdtempSync(join(tmpdir(), "kocok-baris-"));
  try {
    const sekarang = await ukurBaris(dir, "sekarang.html", css, baris);
    assert.equal(sekarang.lebar, 360, "lebar yang diukur bukan 360 px");
    assert.equal(sekarang.hasil.length, BARIS_UJI.length);
    sekarang.hasil.forEach((h, i) => assert.equal(h, "utuh/di-dalam", `${BARIS_UJI[i]!.nama ?? "tanpa nama"}: ${BARIS_UJI[i]!.status}`));

    // pembanding: tata letak sebelum perbaikan harus terdeteksi rusak di 360 px
    const lama = await ukurBaris(dir, "lama.html", cssLama(css), barisLama);
    assert.equal(lama.lebar, 360);
    // kedua gejala temuan 1 harus terlihat: alamat patah dan status keluar dari kartu
    assert.ok(lama.hasil.some((h) => h.startsWith("patah/")), `alamat patah tidak terdeteksi: ${lama.hasil.join(", ")}`);
    assert.ok(lama.hasil.some((h) => h.endsWith("/keluar")), `status keluar tidak terdeteksi: ${lama.hasil.join(", ")}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

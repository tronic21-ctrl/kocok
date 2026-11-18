// Alat bersama untuk tes tata letak di Chrome headless. Jendela Chrome headless tidak bisa lebih sempit dari 500 px
// (--window-size=360 diabaikan), jadi halaman yang diukur dimuat di dalam iframe selebar yang diminta. Halaman anak
// mengirim hasil ukurnya ke induk lewat postMessage(string), induk menuliskannya ke atribut data-hasil, lalu Chrome
// mencetak DOM induk. Bukan file *.test.ts, jadi tidak dijalankan sendiri oleh npm test.
//
// Halaman disajikan lewat server HTTP kecil di 127.0.0.1, bukan file://, seperti Vercel di produksi. Dengan file://
// (Chrome Windows membaca lewat \\wsl.localhost), jam virtual --virtual-time-budget bisa melaju sementara bundel masih
// dimuat, sehingga batas tunggu di dalam halaman habis dalam beberapa detik nyata. Chrome membuka server itu lewat nama
// host uji (HOST_UJI) yang dipetakan ke 127.0.0.1, karena aplikasi tidak memperingatkan situs palsu di localhost atau
// alamat IP: dengan nama host lain, pemeriksaan kotak "Ini bukan situs resmi Kocok" tetap bermakna.
import { execFile } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";

export const CHROME = [
  "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe",
  "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
].find((p) => existsSync(p));

export interface OpsiIframe {
  /** folder yang berisi halaman anak; halaman induk ditulis ke folder yang sama */
  dir: string;
  /** path halaman anak relatif terhadap dir, boleh dengan query, misalnya "uji.html?mode=gerak" */
  anak: string;
  lebar?: number;
  tinggi?: number;
  /** flag Chrome tambahan, misalnya --force-prefers-reduced-motion */
  flag?: string[];
  virtualMs?: number;
}

export const HOST_UJI = "uji-kocok.test";

const JENIS: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

/** Server HTTP statis untuk satu folder, hanya di 127.0.0.1. Path di luar folder ditolak. */
async function sajikan(dir: string): Promise<{ port: number; tutup: () => Promise<void> }> {
  const akar = resolve(dir);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    const berkas = resolve(akar, `.${path === "/" ? "/index.html" : path}`);
    if (berkas !== akar && !berkas.startsWith(akar + sep)) {
      res.writeHead(403).end();
      return;
    }
    readFile(berkas).then(
      (isi) => res.writeHead(200, { "content-type": JENIS[extname(berkas)] ?? "application/octet-stream", "cache-control": "no-store" }).end(isi),
      () => res.writeHead(404).end(),
    );
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const { port } = server.address() as AddressInfo;
  return { port, tutup: () => new Promise((ok) => server.close(() => ok())) };
}

/** Membuka halaman anak di iframe selebar `lebar` dan mengembalikan string yang dikirim anak lewat postMessage. */
export async function ukurDiIframe({ dir, anak, lebar = 360, tinggi = 800, flag = [], virtualMs = 20_000 }: OpsiIframe): Promise<string> {
  const namaInduk = `induk-${Math.random().toString(36).slice(2)}.html`;
  writeFileSync(
    join(dir, namaInduk),
    `<!doctype html><html><body style="margin:0"><iframe src="${anak}" width="${lebar}" height="${tinggi}" style="border:0;display:block"></iframe>` +
      `<script>addEventListener("message", (e) => document.body.setAttribute("data-hasil", e.data));</script></body></html>`,
  );
  const server = await sajikan(dir);
  let stdout: string;
  try {
    ({ stdout } = await promisify(execFile)(
      CHROME!,
      ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=600,900", "--force-device-scale-factor=1",
        `--host-resolver-rules=MAP ${HOST_UJI} 127.0.0.1`, ...flag, `--virtual-time-budget=${virtualMs}`, "--dump-dom",
        `http://${HOST_UJI}:${server.port}/${namaInduk}`],
      { encoding: "utf8", timeout: 240_000, maxBuffer: 20_000_000 },
    ));
  } finally {
    await server.tutup();
  }
  const mentah = /data-hasil="([^"]*)"/.exec(stdout)?.[1];
  if (mentah === undefined) throw new Error(`hasil ukur tidak terbaca: ${stdout.slice(0, 300)}`);
  return mentah.replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&#39;", "'").replaceAll("&amp;", "&");
}

// Alat bersama untuk tes tata letak di Chrome headless. Jendela Chrome headless tidak bisa lebih sempit dari 500 px
// (--window-size=360 diabaikan), jadi halaman yang diukur dimuat di dalam iframe selebar yang diminta. Halaman anak
// mengirim hasil ukurnya ke induk lewat postMessage(string), induk menuliskannya ke atribut data-hasil, lalu Chrome
// mencetak DOM induk. Bukan file *.test.ts, jadi tidak dijalankan sendiri oleh npm test.
import { execFile, execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

export const CHROME = [
  "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe",
  "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
].find((p) => existsSync(p));

/** Path Linux ke URL berkas yang bisa dibuka Chrome (Chrome Windows membaca berkas WSL lewat \\wsl.localhost). */
export function urlBerkas(path: string): string {
  if (!CHROME!.startsWith("/mnt/")) return `file://${path}`;
  return `file:${execFileSync("wslpath", ["-w", path], { encoding: "utf8" }).trim().replaceAll("\\", "/")}`;
}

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

/** Membuka halaman anak di iframe selebar `lebar` dan mengembalikan string yang dikirim anak lewat postMessage. */
export async function ukurDiIframe({ dir, anak, lebar = 360, tinggi = 800, flag = [], virtualMs = 20_000 }: OpsiIframe): Promise<string> {
  const induk = join(dir, `induk-${Math.random().toString(36).slice(2)}.html`);
  writeFileSync(
    induk,
    `<!doctype html><html><body style="margin:0"><iframe src="${anak}" width="${lebar}" height="${tinggi}" style="border:0;display:block"></iframe>` +
      `<script>addEventListener("message", (e) => document.body.setAttribute("data-hasil", e.data));</script></body></html>`,
  );
  const { stdout } = await promisify(execFile)(
    CHROME!,
    ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=600,900", "--force-device-scale-factor=1", "--allow-file-access-from-files",
      ...flag, `--virtual-time-budget=${virtualMs}`, "--dump-dom", urlBerkas(induk)],
    { encoding: "utf8", timeout: 240_000, maxBuffer: 20_000_000 },
  );
  const mentah = /data-hasil="([^"]*)"/.exec(stdout)?.[1];
  if (mentah === undefined) throw new Error(`hasil ukur tidak terbaca: ${stdout.slice(0, 300)}`);
  return mentah.replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&#39;", "'").replaceAll("&amp;", "&");
}

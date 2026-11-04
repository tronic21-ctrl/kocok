// Bantuan kecil untuk titik masuk proses: argumen, jeda, dan input password tanpa echo.
import { parseArgs } from "node:util";

export function args<T extends Record<string, { type: "string" | "boolean"; default?: string | boolean }>>(options: T) {
  return parseArgs({ options, strict: true, allowPositionals: false }).values;
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Membaca password dari terminal tanpa menampilkannya. Ditolak kalau bukan terminal, supaya password tidak
 *  disimpan di skrip atau dikirim lewat pipe. */
export function promptHidden(question: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) return Promise.reject(new Error("Password keystore harus diketik langsung di terminal"));
  process.stderr.write(question);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  return new Promise((resolve, reject) => {
    let value = "";
    const done = (err?: Error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      process.stderr.write("\n");
      if (err) reject(err);
      else resolve(value);
    };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") return done();
        if (ch === "\u0003") return done(new Error("Dibatalkan"));
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

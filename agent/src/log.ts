// Logger satu baris JSON per kejadian. Setiap teks yang didaftarkan sebagai rahasia (misalnya password keystore)
// diganti sebelum ditulis, termasuk kalau rahasia itu terselip di pesan error.
export type LogLevel = "info" | "warn" | "error";

const REDACTED = "[disembunyikan]";
const secrets = new Set<string>();
let sink: (line: string) => void = (line) => process.stdout.write(line + "\n");

export function registerSecret(value: string): void {
  if (value.length > 0) secrets.add(value);
}

export function redact(text: string): string {
  let out = text;
  for (const secret of secrets) out = out.split(secret).join(REDACTED);
  return out;
}

/** Hanya untuk tes: menangkap keluaran log. */
export function setLogSink(fn: (line: string) => void): void {
  sink = fn;
}

export function createLogger(component: string) {
  const write = (level: LogLevel, msg: string, data?: Record<string, unknown>) => {
    const line = JSON.stringify(
      { t: new Date().toISOString(), level, component, msg, ...data },
      // disamarkan per nilai sebelum di-escape JSON, supaya rahasia berisi tanda kutip tetap tertangkap
      (_key, value) => (typeof value === "bigint" ? value.toString() : typeof value === "string" ? redact(value) : value),
    );
    sink(redact(line));
  };
  return {
    info: (msg: string, data?: Record<string, unknown>) => write("info", msg, data),
    warn: (msg: string, data?: Record<string, unknown>) => write("warn", msg, data),
    error: (msg: string, data?: Record<string, unknown>) => write("error", msg, data),
  };
}

export type Logger = ReturnType<typeof createLogger>;

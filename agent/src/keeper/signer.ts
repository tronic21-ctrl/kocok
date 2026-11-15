// Satu-satunya modul yang menyentuh kunci keeper. Hanya bisa mengirim draw(uint256) ke alamat Kocok dari config.
//
// Kunci tidak pernah ada di proses Node. Transaksi ditandatangani oleh `cast send --account <nama>`.
// cast 1.7.1 hanya menerima password file berupa file biasa (pipe, FIFO, dan /dev/stdin ditolak), jadi password
// ditulis ke file sementara di /dev/shm (RAM):
// - folder pribadi per proses (izin 700), nama file acak (izin 600, gagal kalau sudah ada);
// - file dihapus di finally begitu cast selesai, folder dihapus saat keeper berhenti (juga lewat SIGINT/SIGTERM),
//   dan sisa folder dari proses yang sudah mati dibersihkan saat keeper mulai.
// Password tidak pernah ada di argv, env, disk biasa, atau log. Risiko yang diterima Riko: password ada di RAM
// beberapa detik per transaksi dan bisa masuk swap.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, closeSync, mkdtempSync, openSync, readdirSync, rmSync, statSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";
import type { Address } from "viem";
import { registerSecret } from "../log.ts";

export type SignerMode =
  | {
      kind: "keystore";
      account: string;
      password: string;
      /** Hanya untuk tes di anvil: path keystore sementara buatan tes, menggantikan --account. */
      keystorePath?: string;
    }
  | { kind: "unlocked"; from: Address };

export interface SignerOptions {
  kocok: Address;
  chainId: number;
  mode: SignerMode;
  /** QIE belum tentu menerima transaksi EIP-1559. Kalau true, cast memakai --legacy. */
  legacy: boolean;
  /** Untuk tes: perintah pengganti `cast`. */
  castBin?: string;
}

/** Nilai yang sudah diambil keeper. Kalau semuanya ada, cast hanya mengirim eth_sendRawTransaction. */
export interface DrawExtras {
  nonce?: number | undefined;
  gasLimit?: bigint | undefined;
}

export interface Signer {
  /** Alamat keeper. Untuk keystore, ini juga memeriksa password saat keeper mulai. */
  address: () => Promise<Address>;
  sendDraw: (groupId: bigint, rpcUrl: string, gasPriceWei: bigint, extras?: DrawExtras) => Promise<`0x${string}`>;
}

const ACCOUNT_NAME = /^[A-Za-z0-9_-]{1,64}$/;
export const SECRET_BASE = "/dev/shm";
export const SECRET_PREFIX = "kocok-keeper-";

let secretDir: string | undefined;

function ensureSecretDir(): string {
  if (!secretDir) {
    secretDir = mkdtempSync(join(SECRET_BASE, `${SECRET_PREFIX}${process.pid}-`));
    chmodSync(secretDir, 0o700);
    // folder ikut dihapus saat proses keluar normal, walau pemanggil lupa memasang installSecretCleanup
    process.once("exit", cleanupSecretFiles);
  }
  return secretDir;
}

/** Menghapus folder rahasia proses ini. Aman dipanggil berkali-kali, juga dari handler sinyal. */
export function cleanupSecretFiles(): void {
  if (!secretDir) return;
  rmSync(secretDir, { recursive: true, force: true });
  secretDir = undefined;
}

/** Menghapus folder rahasia milik proses keeper yang sudah tidak hidup (misalnya dibunuh paksa). */
export function cleanupStaleSecretDirs(): number {
  let removed = 0;
  const uid = process.getuid?.();
  for (const name of readdirSync(SECRET_BASE)) {
    const match = new RegExp(`^${SECRET_PREFIX}(\\d+)-`).exec(name);
    if (!match) continue;
    const path = join(SECRET_BASE, name);
    if (uid !== undefined && statSync(path).uid !== uid) continue;
    const pid = Number(match[1]);
    if (pid === process.pid || isAlive(pid)) continue;
    rmSync(path, { recursive: true, force: true });
    removed++;
  }
  return removed;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Bersihkan folder rahasia saat keluar, termasuk saat SIGINT (Ctrl+C) dan SIGTERM. */
export function installSecretCleanup(): void {
  process.on("SIGINT", cleanupSecretFiles);
  process.on("SIGTERM", cleanupSecretFiles);
  process.on("exit", cleanupSecretFiles);
}

/** Menerjemahkan kegagalan cast saat membuka keystore menjadi pesan yang jelas. */
export function explainKeystoreError(account: string, err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  if (/mac mismatch|decrypt|password|keystore/i.test(text)) {
    return `password salah, atau keystore ${account} tidak bisa dibuka (${text.split("|").at(-1)!.trim()})`;
  }
  return `keystore ${account} tidak bisa dibuka: ${text}`;
}

export function createSigner(opts: SignerOptions): Signer {
  if (opts.mode.kind === "unlocked" && opts.chainId !== 31_337) {
    throw new Error("Mode unlocked hanya untuk anvil (chain 31337)");
  }
  if (opts.mode.kind === "keystore") {
    if (!ACCOUNT_NAME.test(opts.mode.account)) throw new Error("Nama akun keystore tidak valid");
    if (opts.mode.keystorePath && opts.chainId !== 31_337) throw new Error("Keystore buatan tes hanya untuk anvil");
    registerSecret(opts.mode.password);
  }
  const keystoreArgs = (m: Extract<SignerMode, { kind: "keystore" }>) =>
    m.keystorePath ? ["--keystore", m.keystorePath] : ["--account", m.account];

  return {
    async address() {
      if (opts.mode.kind === "unlocked") return opts.mode.from;
      const out = await runWithPassword(
        opts.castBin ?? "cast",
        ["wallet", "address", ...keystoreArgs(opts.mode)],
        opts.mode.password,
      );
      const addr = /0x[0-9a-fA-F]{40}/.exec(out)?.[0];
      if (!addr) throw new Error("Alamat keeper tidak terbaca dari keystore");
      return addr as Address;
    },
    async sendDraw(groupId, rpcUrl, gasPriceWei, extras = {}) {
      if (groupId <= 0n) throw new Error("groupId tidak valid");
      if (gasPriceWei <= 0n) throw new Error("gas price tidak valid");
      const { nonce, gasLimit } = extras;
      if (nonce !== undefined && (!Number.isSafeInteger(nonce) || nonce < 0)) throw new Error("nonce tidak valid");
      if (gasLimit !== undefined && (gasLimit <= 0n || gasLimit > 30_000_000n)) throw new Error("gas limit tidak valid");
      const args = [
        "send",
        opts.kocok,
        "draw(uint256)",
        groupId.toString(),
        "--rpc-url",
        rpcUrl,
        "--chain",
        String(opts.chainId),
        "--gas-price",
        gasPriceWei.toString(),
        "--async",
      ];
      if (opts.legacy) args.push("--legacy");
      if (nonce !== undefined) args.push("--nonce", String(nonce));
      if (gasLimit !== undefined) args.push("--gas-limit", gasLimit.toString());
      // tanpa ini cast EIP-1559 menanyakan eth_feeHistory dulu; priority = batas yang sama, jadi biaya tetap <= gas price
      if (!opts.legacy && nonce !== undefined && gasLimit !== undefined) args.push("--priority-gas-price", gasPriceWei.toString());
      if (opts.mode.kind === "keystore") {
        args.push(...keystoreArgs(opts.mode));
      } else {
        args.push("--unlocked", "--from", opts.mode.from);
      }
      const out = await runWithPassword(opts.castBin ?? "cast", args, opts.mode.kind === "keystore" ? opts.mode.password : undefined);
      const hash = /0x[0-9a-fA-F]{64}/.exec(out)?.[0];
      if (!hash) throw new Error(`cast tidak mengembalikan hash transaksi: ${out.slice(0, 200)}`);
      return hash as `0x${string}`;
    },
  };
}

/** Menjalankan perintah. Kalau ada password, perintah mendapat `--password-file <file sementara di /dev/shm>`,
 *  dan file itu dihapus begitu perintah selesai. Env anak tidak berisi password. */
export async function runWithPassword(bin: string, args: string[], password: string | undefined, timeoutMs = 60_000): Promise<string> {
  if (password === undefined) return run(bin, args, timeoutMs);
  const file = join(ensureSecretDir(), randomBytes(16).toString("hex"));
  const fd = openSync(file, "wx", 0o600);
  try {
    writeSync(fd, password);
  } finally {
    closeSync(fd);
  }
  try {
    return await run(bin, [...args, "--password-file", file], timeoutMs);
  } finally {
    try {
      unlinkSync(file);
    } catch {
      // sudah terhapus oleh handler sinyal
    }
  }
}

function run(bin: string, args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env } });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout!.on("data", (d) => (stdout += d));
    child.stderr!.on("data", (d) => (stderr += d));
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(`${bin} gagal (kode ${code}): ${stderr.trim().split("\n").slice(-3).join(" | ")}`));
    });
  });
}

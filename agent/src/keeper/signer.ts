// Satu-satunya modul yang menyentuh kunci keeper. Hanya bisa mengirim draw(uint256) ke alamat Kocok dari config.
//
// Kunci tidak pernah ada di proses Node. Transaksi ditandatangani oleh `cast send --account <nama>`. Password
// keystore dikirim lewat fd 3, lalu bash meneruskannya ke cast sebagai pipe sungguhan (`--password-file <(cat <&3)`).
// Perantara bash dibutuhkan karena fd tambahan dari Node adalah socket, dan /dev/fd/N untuk socket tidak bisa dibuka.
// Password tidak pernah ada di argv, env, disk, atau log. Private key hanya terbuka di dalam proses cast yang
// berumur beberapa detik.
import { spawn } from "node:child_process";
import type { Address } from "viem";
import { registerSecret } from "../log.ts";

export type SignerMode = { kind: "keystore"; account: string; password: string } | { kind: "unlocked"; from: Address };

export interface SignerOptions {
  kocok: Address;
  chainId: number;
  mode: SignerMode;
  /** QIE belum tentu menerima transaksi EIP-1559. Kalau true, cast memakai --legacy. */
  legacy: boolean;
  /** Untuk tes: perintah pengganti `cast`. */
  castBin?: string;
}

export interface Signer {
  /** Alamat keeper. Untuk keystore, ini juga memeriksa password saat keeper mulai. */
  address: () => Promise<Address>;
  sendDraw: (groupId: bigint, rpcUrl: string, gasPriceWei: bigint) => Promise<`0x${string}`>;
}

const ACCOUNT_NAME = /^[A-Za-z0-9_-]{1,64}$/;

export function createSigner(opts: SignerOptions): Signer {
  if (opts.mode.kind === "unlocked" && opts.chainId !== 31_337) {
    throw new Error("Mode unlocked hanya untuk anvil (chain 31337)");
  }
  if (opts.mode.kind === "keystore") {
    if (!ACCOUNT_NAME.test(opts.mode.account)) throw new Error("Nama akun keystore tidak valid");
    registerSecret(opts.mode.password);
  }

  return {
    async address() {
      if (opts.mode.kind === "unlocked") return opts.mode.from;
      const out = await runWithPassword(
        opts.castBin ?? "cast",
        ["wallet", "address", "--account", opts.mode.account],
        opts.mode.password,
      );
      const addr = /0x[0-9a-fA-F]{40}/.exec(out)?.[0];
      if (!addr) throw new Error("Alamat keeper tidak terbaca dari keystore");
      return addr as Address;
    },
    async sendDraw(groupId, rpcUrl, gasPriceWei) {
      if (groupId <= 0n) throw new Error("groupId tidak valid");
      if (gasPriceWei <= 0n) throw new Error("gas price tidak valid");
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
      if (opts.mode.kind === "keystore") {
        args.push("--account", opts.mode.account);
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

/** Menjalankan perintah. Kalau ada password, perintah mendapat `--password-file <pipe>` yang berisi password.
 *  Env anak tidak berisi password. */
export function runWithPassword(bin: string, args: string[], password: string | undefined, timeoutMs = 60_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const [cmd, argv] =
      password === undefined
        ? [bin, args]
        : ["bash", ["-c", 'exec "$0" "$@" --password-file <(cat <&3)', bin, ...args]];
    const child = spawn(cmd, argv, { stdio: ["ignore", "pipe", "pipe", "pipe"], env: { ...process.env } });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout!.on("data", (d) => (stdout += d));
    child.stderr!.on("data", (d) => (stderr += d));
    const fd3 = child.stdio[3] as NodeJS.WritableStream;
    fd3.on("error", () => {}); // anak bisa menutup fd 3 lebih dulu
    fd3.end(password ?? "");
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

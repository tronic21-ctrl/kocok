// Anvil untuk tes integrasi. Akun bawaan anvil dipakai dalam mode unlocked lewat eth_sendTransaction,
// jadi tes tidak pernah memegang private key.
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  getAddress,
  http,
  keccak256,
  toHex,
  type Address,
  type PublicClient,
  type WalletClient,
} from "viem";
import { kocokAbi } from "../../src/abi.ts";

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

export const C = 100_000_000n; // 100 QUSDC
export const G = 100_000_000n;
export const PERIOD = 3600;
export const REVEAL = 1800;

const tokenAbi = [
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;

export interface Anvil {
  url: string;
  accounts: Address[];
  kocok: Address;
  token: Address;
  pub: PublicClient;
  wallet: WalletClient;
  stop: () => void;
}

async function freePort(): Promise<number> {
  const srv = createServer();
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const { port } = srv.address() as AddressInfo;
  await new Promise<void>((r) => srv.close(() => r()));
  return port;
}

function deploy(url: string, from: Address, target: string, args: string[] = []): Address {
  const out = execFileSync(
    "forge",
    ["create", "--rpc-url", url, "--unlocked", "--from", from, "--broadcast", target, ...(args.length ? ["--constructor-args", ...args] : [])],
    { cwd: REPO_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  const match = /Deployed to: (0x[0-9a-fA-F]{40})/.exec(out);
  if (!match) throw new Error(`forge create gagal: ${out}`);
  return getAddress(match[1]!);
}

/** Pesan galat lengkap untuk keluaran tes: viem menaruh rincian di shortMessage, details, dan cause. */
function pesanGalat(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const v = e as Error & { shortMessage?: string; details?: string };
  const bagian = [v.shortMessage ?? v.message, v.details ? `rincian: ${v.details}` : ""];
  if (v.cause !== undefined && v.cause !== e) bagian.push(`sebab: ${pesanGalat(v.cause)}`);
  return bagian.filter(Boolean).join(" | ").slice(0, 2_000);
}

export async function startAnvil(): Promise<Anvil> {
  const mulai = Date.now();
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  // stderr anvil disimpan (ekornya saja) supaya penyebab seperti port terpakai ikut tercetak kalau anvil tidak siap
  const proc: ChildProcess = spawn("anvil", ["--port", String(port), "--silent"], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  proc.stderr?.on("data", (d: Buffer) => {
    stderr = (stderr + d.toString()).slice(-4_000);
  });
  let keadaanProses = "masih berjalan";
  proc.on("exit", (kode, sinyal) => {
    keadaanProses = `sudah berhenti (kode ${kode}, sinyal ${sinyal})`;
  });
  proc.on("error", (e) => {
    keadaanProses = `gagal dijalankan: ${e.message}`;
  });
  const chain = defineChain({
    id: 31_337,
    name: "anvil",
    nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [url] } },
  });
  // Tes menunggu jawaban anvil, bukan batas waktu tetap: bawaan viem 10 detik per permintaan lalu mengulang sampai 3 kali.
  // Di laptop yang sedang berat, satu anvil_mine 600 blok bisa lebih dari 10 detik; ulangannya mengantre di belakang
  // permintaan pertama, ikut habis waktu, dan menambang 600 blok lagi (layanan-mati.test.ts gagal sesudah 4 x 10 detik).
  // Batas 120 detik hanya untuk anvil yang benar-benar macet; anvil lokal tidak perlu diulang.
  const transport = () => http(url, { timeout: 120_000, retryCount: 0 });
  const pub = createPublicClient({ chain, transport: transport(), pollingInterval: 100 }) as PublicClient;
  // batas tunggu tetap 100 x 100 ms; yang berubah hanya pesan galatnya kalau anvil tidak siap
  let siap = false;
  let galatTerakhir: unknown;
  for (let i = 0; i < 100; i++) {
    try {
      await pub.getChainId();
      siap = true;
      break;
    } catch (e) {
      galatTerakhir = e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  if (!siap) {
    proc.kill();
    throw new Error(
      [
        `anvil di ${url} tidak siap sesudah 100 percobaan (${Date.now() - mulai} ms sejak mulai)`,
        `proses anvil: ${keadaanProses}`,
        `galat koneksi terakhir: ${pesanGalat(galatTerakhir)}`,
        `stderr anvil: ${stderr.trim() || "(kosong)"}`,
      ].join("\n"),
      { cause: galatTerakhir },
    );
  }
  const accounts = ((await pub.request({ method: "eth_accounts" as never })) as string[]).map((a) => getAddress(a));
  const token = deploy(url, accounts[0]!, "test/mocks/MockQUSDC.sol:MockQUSDC");
  const kocok = deploy(url, accounts[0]!, "src/Kocok.sol:Kocok", [token, String(PERIOD), String(REVEAL)]);
  const wallet = createWalletClient({ chain, transport: transport() });
  return { url, accounts, kocok, token, pub, wallet, stop: () => proc.kill() };
}

export async function send(a: Anvil, from: Address, to: Address, abi: readonly unknown[], functionName: string, args: unknown[]) {
  const hash = await a.wallet.writeContract({
    account: from,
    chain: a.wallet.chain,
    address: to,
    abi: abi as typeof kocokAbi,
    functionName: functionName as "draw",
    args: args as [bigint],
  });
  const receipt = await a.pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    // alasan revert didapat dengan mengulang panggilan yang sama di blok sebelum transaksi itu
    let alasan = "tidak diketahui";
    try {
      await a.pub.simulateContract({ account: from, address: to, abi: abi as typeof kocokAbi, functionName: functionName as "draw", args: args as [bigint], blockNumber: receipt.blockNumber - 1n });
      alasan = "panggilan ulang tidak revert (kemungkinan keadaan berubah di blok yang sama)";
    } catch (e) {
      alasan = pesanGalat(e);
    }
    throw new Error(`${functionName} gagal: status ${receipt.status}, tx ${hash}, blok ${receipt.blockNumber}, dari ${from}. Alasan: ${alasan}`);
  }
  return receipt;
}

export async function warp(a: Anvil, seconds: number): Promise<void> {
  await a.pub.request({ method: "evm_increaseTime" as never, params: [seconds] as never });
  await a.pub.request({ method: "evm_mine" as never });
}

export function secret(member: Address, round: number): `0x${string}` {
  return keccak256(toHex(`rahasia-${member}-${round}`));
}

/** Membuat grup dan mengisi semua anggota. Anggota memakai akun 1 sampai size. */
export async function createFullGroup(a: Anvil, size: number, opts: { feeBps?: number; coverageBps?: number } = {}) {
  const members = a.accounts.slice(1, 1 + size);
  for (const m of members) {
    await send(a, m, a.token, tokenAbi, "mint", [m, 10_000n * C]);
    await send(a, m, a.token, tokenAbi, "approve", [a.kocok, 2n ** 255n]);
  }
  await send(a, a.accounts[0]!, a.kocok, kocokAbi, "createGroup", [
    size,
    C,
    G,
    PERIOD,
    REVEAL,
    opts.feeBps ?? 100,
    opts.coverageBps ?? 10_000,
  ]);
  const id = await a.pub.readContract({ address: a.kocok, abi: kocokAbi, functionName: "groupCount" });
  for (const m of members) await send(a, m, a.kocok, kocokAbi, "join", [id, G]);
  return { id, members };
}

/** Fase setor untuk anggota yang ada di `payers`. Pemenang lama menyetor dengan commitment kosong. */
export async function contributeAll(a: Anvil, id: bigint, payers: Address[]) {
  const [, , round] = await a.pub.readContract({ address: a.kocok, abi: kocokAbi, functionName: "getGroup", args: [id] });
  for (const m of payers) {
    const info = await a.pub.readContract({ address: a.kocok, abi: kocokAbi, functionName: "getMember", args: [id, m] });
    const commitment = info.won
      ? (`0x${"00".repeat(32)}` as const)
      : await a.pub.readContract({
          address: a.kocok,
          abi: kocokAbi,
          functionName: "computeCommitment",
          args: [secret(m, round), m, id, round],
        });
    await send(a, m, a.kocok, kocokAbi, "contribute", [id, commitment]);
  }
  return round;
}

export async function revealAll(a: Anvil, id: bigint, round: number, revealers: Address[]) {
  for (const m of revealers) await send(a, m, a.kocok, kocokAbi, "reveal", [id, secret(m, round)]);
}

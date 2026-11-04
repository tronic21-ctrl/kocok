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

export async function startAnvil(): Promise<Anvil> {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const proc: ChildProcess = spawn("anvil", ["--port", String(port), "--silent"], { stdio: "ignore" });
  const chain = defineChain({
    id: 31_337,
    name: "anvil",
    nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [url] } },
  });
  const pub = createPublicClient({ chain, transport: http(url), pollingInterval: 100 }) as PublicClient;
  for (let i = 0; i < 100; i++) {
    try {
      await pub.getChainId();
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const accounts = ((await pub.request({ method: "eth_accounts" as never })) as string[]).map((a) => getAddress(a));
  const token = deploy(url, accounts[0]!, "test/mocks/MockQUSDC.sol:MockQUSDC");
  const kocok = deploy(url, accounts[0]!, "src/Kocok.sol:Kocok", [token, String(PERIOD), String(REVEAL)]);
  const wallet = createWalletClient({ chain, transport: http(url) });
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
  if (receipt.status !== "success") throw new Error(`${functionName} gagal`);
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

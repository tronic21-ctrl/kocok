// Putaran kerja keeper. Deterministik: membaca chain, memutuskan dengan decide(), menyimulasikan draw, baru mengirim.
// Tidak membaca indexer, Telegram, atau LLM, jadi data dari luar chain tidak bisa memicu transaksi.
import type { Address } from "viem";
import { kocokAbi } from "../abi.ts";
import type { Chain } from "../chain.ts";
import { chainTime } from "../chain.ts";
import type { NetworkConfig } from "../config.ts";
import { readGroup, readGroupCount, Status, type GroupState } from "../kocok.ts";
import type { Logger } from "../log.ts";
import { decide, RateLimit } from "./decide.ts";
import type { Signer } from "./signer.ts";

export interface KeeperOptions {
  net: NetworkConfig;
  chain: Chain;
  signer: Signer;
  keeper: Address;
  log: Logger;
  maxGasPriceWei: bigint;
  minBalanceWei: bigint;
  rateLimit: RateLimit;
  receiptTimeoutMs: number;
}

export interface KeeperState {
  completed: Set<bigint>; // grup selesai tidak perlu dibaca lagi
  inflight: Map<bigint, { round: number; hash: `0x${string}`; at: number }>;
  lastBalanceCheck: number;
}

export function newKeeperState(): KeeperState {
  return { completed: new Set(), inflight: new Map(), lastBalanceCheck: 0 };
}

/** Satu putaran: kembalikan jumlah draw yang berhasil. */
export async function tick(opts: KeeperOptions, state: KeeperState): Promise<number> {
  const { client } = opts.chain;
  const { net, log } = opts;

  const now = await chainTime(client);
  const count = await readGroupCount(client, net.kocok);
  const groups: GroupState[] = [];
  for (let id = 1n; id <= count; id++) {
    if (state.completed.has(id)) continue;
    const g = await readGroup(client, net.kocok, id);
    if (g.status === Status.Completed) state.completed.add(id);
    groups.push(g);
  }

  // transaksi yang masih menggantung dilupakan kalau putarannya sudah berganti
  for (const [id, pending] of state.inflight) {
    const g = groups.find((x) => x.id === id);
    if (!g || g.status !== Status.Active || g.round !== pending.round) state.inflight.delete(id);
  }

  await checkBalance(opts, state);

  let drawn = 0;
  for (const cand of decide(groups, now.timestamp)) {
    if (state.inflight.has(cand.groupId)) continue;
    try {
      await client.simulateContract({ account: opts.keeper, address: net.kocok, abi: kocokAbi, functionName: "draw", args: [cand.groupId] });
    } catch (err) {
      log.warn("simulasi draw gagal, dilewati", { groupId: cand.groupId, error: shortError(err) });
      continue;
    }
    if (!opts.rateLimit.allow(Date.now())) {
      log.error("batas transaksi per jam tercapai, draw ditunda", { groupId: cand.groupId });
      break;
    }
    const gasPrice = await client.getGasPrice();
    if (gasPrice > opts.maxGasPriceWei) {
      log.error("gas price di atas batas, draw ditunda", { groupId: cand.groupId, gasPrice, max: opts.maxGasPriceWei });
      continue;
    }
    // bayar sedikit di atas harga sekarang, tapi tidak pernah di atas batas
    const price = gasPrice * 2n > opts.maxGasPriceWei ? opts.maxGasPriceWei : gasPrice * 2n || 1n;

    let hash: `0x${string}`;
    try {
      hash = await opts.signer.sendDraw(cand.groupId, opts.chain.preferredUrls()[0]!, price);
    } catch (err) {
      log.error("pengiriman draw gagal", { groupId: cand.groupId, error: shortError(err) });
      continue;
    }
    opts.rateLimit.record(Date.now());
    state.inflight.set(cand.groupId, { round: cand.round, hash, at: Date.now() });
    log.info("draw dikirim", { groupId: cand.groupId, round: cand.round, hash });

    try {
      const receipt = await client.waitForTransactionReceipt({ hash, timeout: opts.receiptTimeoutMs });
      if (receipt.status === "success") {
        drawn++;
        log.info("draw berhasil", { groupId: cand.groupId, round: cand.round, block: receipt.blockNumber });
      } else {
        log.error("draw revert", { groupId: cand.groupId, hash });
      }
    } catch (err) {
      // tetap dicatat inflight: putaran berikutnya membaca status grup dulu sebelum mencoba lagi
      log.warn("receipt draw belum ada", { groupId: cand.groupId, hash, error: shortError(err) });
    }
  }
  return drawn;
}

async function checkBalance(opts: KeeperOptions, state: KeeperState): Promise<void> {
  if (Date.now() - state.lastBalanceCheck < 10 * 60_000) return;
  state.lastBalanceCheck = Date.now();
  const balance = await opts.chain.client.getBalance({ address: opts.keeper });
  if (balance < opts.minBalanceWei) {
    opts.log.warn("saldo keeper menipis, isi ulang dengan QIE kecil", { keeper: opts.keeper, balance });
  }
}

export function shortError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.split("\n")[0]!.slice(0, 300);
}

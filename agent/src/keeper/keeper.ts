// Putaran kerja keeper. Deterministik: membaca chain, memutuskan dengan decide(), menyimulasikan draw, baru mengirim.
// Tidak membaca indexer, Telegram, atau LLM, jadi data dari luar chain tidak bisa memicu transaksi.
//
// Ketahanan (review R2-1 dan R2-2):
// - Setiap draw yang dikirim dicatat per grup. Kalau setelah sejumlah blok (atau waktu, kalau blok berhenti)
//   tidak ada receipt, atau receipt-nya revert, status grup dibaca ulang lalu draw dicoba lagi dengan jeda
//   yang makin panjang. Grup yang macet ditulis ke log.
// - Bacaan yang gagal untuk satu grup hanya melewatkan grup itu. Jumlah panggilan RPC per putaran dibatasi,
//   dan grup dibaca bergiliran dengan jatah minimum separuh anggaran. Receipt diperiksa sebelum giliran baca.
//   Grup Active yang belum jatuh tempo tidak dibaca ulang, dan grup Open
//   hanya dibaca ulang setiap beberapa menit, jadi grup sampah tidak bisa menghabiskan anggaran putaran.
import type { Address } from "viem";
import { kocokAbi } from "../abi.ts";
import type { Chain } from "../chain.ts";
import { chainTime } from "../chain.ts";
import type { NetworkConfig } from "../config.ts";
import { readGroup, readGroupCount, Status, type GroupState } from "../kocok.ts";
import type { Logger } from "../log.ts";
import { decide, RateLimit } from "./decide.ts";
import type { Signer } from "./signer.ts";

export const RECEIPT_TIMEOUT_BLOCKS = 20n; // sekitar 1,5 menit di QIE
export const RECEIPT_TIMEOUT_MS = 3 * 60_000; // cadangan kalau blok berhenti diproduksi
export const OPEN_REFRESH_SECONDS = 300n;
export const DEFAULT_MAX_READS_PER_TICK = 40;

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
  /** Batas panggilan RPC per putaran untuk membaca grup dan receipt. */
  maxReadsPerTick?: number;
}

export interface PendingDraw {
  round: number;
  hash: `0x${string}` | undefined; // undefined = percobaan terakhir gagal, menunggu jeda
  at: number; // waktu kirim terakhir (ms)
  sentBlock: bigint;
  attempts: number; // jumlah percobaan yang gagal
  retryAtBlock: bigint;
}

interface CachedGroup {
  status: number;
  round: number;
  revealDeadline: bigint;
  readAt: bigint; // timestamp blok saat terakhir dibaca
}

export interface KeeperState {
  completed: Set<bigint>; // grup selesai tidak perlu dibaca lagi
  inflight: Map<bigint, PendingDraw>;
  cache: Map<bigint, CachedGroup>;
  cursor: bigint; // posisi giliran baca
  lastBalanceCheck: number;
}

export function newKeeperState(): KeeperState {
  return { completed: new Set(), inflight: new Map(), cache: new Map(), cursor: 0n, lastBalanceCheck: 0 };
}

/** Jeda sebelum mencoba lagi, dalam blok: 0, 2, 4, 8, ... paling lama 64 blok. */
export function backoffBlocks(attempts: number): bigint {
  return attempts <= 1 ? 0n : BigInt(Math.min(2 ** (attempts - 1), 64));
}

/** Grup yang draw-nya pernah gagal dan belum tuntas. */
export function stuckGroups(state: KeeperState) {
  return [...state.inflight.entries()]
    .filter(([, p]) => p.attempts > 0)
    .map(([groupId, p]) => ({ groupId, round: p.round, attempts: p.attempts, retryAtBlock: p.retryAtBlock }));
}

/** Satu putaran: kembalikan jumlah draw yang berhasil. */
export async function tick(opts: KeeperOptions, state: KeeperState): Promise<number> {
  const { client } = opts.chain;
  const { net, log } = opts;

  const now = await chainTime(client);
  const count = await readGroupCount(client, net.kocok);
  const maxReads = opts.maxReadsPerTick ?? DEFAULT_MAX_READS_PER_TICK;
  let budget = maxReads;
  const fresh = new Map<bigint, GroupState>();
  let failedReads = 0;

  const read = async (id: bigint) => {
    if (budget <= 0 || fresh.has(id) || state.completed.has(id)) return;
    budget--;
    try {
      const g = await readGroup(client, net.kocok, id);
      fresh.set(id, g);
      state.cache.set(id, { status: g.status, round: g.round, revealDeadline: g.revealDeadline, readAt: now.timestamp });
      if (g.status === Status.Completed) state.completed.add(id);
    } catch {
      failedReads++;
    }
  };

  // 1. grup yang draw-nya sedang ditunggu, lalu langsung periksa receipt-nya, sebelum grup lain sempat
  //    menghabiskan anggaran (review K-1)
  for (const id of state.inflight.keys()) await read(id);
  const markFailed = (id: bigint, p: PendingDraw, reason: string) => {
    p.hash = undefined;
    p.attempts++;
    p.retryAtBlock = now.number + backoffBlocks(p.attempts);
    log.warn("draw macet, akan dicoba lagi", { groupId: id, round: p.round, attempts: p.attempts, reason, retryAtBlock: p.retryAtBlock });
  };

  for (const [id, p] of state.inflight) {
    const g = fresh.get(id);
    if (!g) continue; // gagal dibaca, periksa di putaran berikutnya
    if (g.status !== Status.Active || g.round !== p.round) {
      state.inflight.delete(id);
      if (p.attempts > 0) log.info("draw yang macet sudah tuntas", { groupId: id, round: p.round, attempts: p.attempts });
      continue;
    }
    if (!p.hash || budget <= 0) continue;
    budget--;
    let receipt: { status: string } | undefined;
    try {
      receipt = await client.getTransactionReceipt({ hash: p.hash });
    } catch {
      receipt = undefined; // belum ada, atau RPC tidak menjawab
    }
    if (receipt?.status === "reverted") markFailed(id, p, "revert");
    else if (!receipt && (now.number - p.sentBlock >= RECEIPT_TIMEOUT_BLOCKS || Date.now() - p.at >= RECEIPT_TIMEOUT_MS)) {
      markFailed(id, p, "receipt tidak ada");
    }
  }

  // 2. grup yang sudah jatuh tempo (deadline tertua dulu), tapi separuh anggaran disisakan untuk giliran baca,
  //    supaya tumpukan grup jatuh tempo tidak menghentikan penemuan grup baru (review K-2)
  const reserveForScan = Math.floor(maxReads / 2);
  const due = [...state.cache.entries()]
    .filter(([, c]) => c.status === Status.Active && now.timestamp > c.revealDeadline)
    .sort(([, a], [, b]) => (a.revealDeadline < b.revealDeadline ? -1 : a.revealDeadline > b.revealDeadline ? 1 : 0));
  for (const [id] of due) {
    if (budget <= reserveForScan) break;
    await read(id);
  }

  // 3. sisanya bergiliran
  for (let scanned = 0n; scanned < count && budget > 0; scanned++) {
    state.cursor = (state.cursor % count) + 1n;
    const id = state.cursor;
    const c = state.cache.get(id);
    if (c?.status === Status.Active && now.timestamp <= c.revealDeadline) continue; // deadline sudah diketahui
    if (c?.status === Status.Open && now.timestamp - c.readAt < OPEN_REFRESH_SECONDS) continue;
    await read(id);
  }
  if (failedReads > 0) log.warn("sebagian grup gagal dibaca, dilewati di putaran ini", { gagal: failedReads });


  await checkBalance(opts, state);

  let drawn = 0;
  for (const cand of decide([...fresh.values()], now.timestamp)) {
    const pending = state.inflight.get(cand.groupId);
    if (pending?.hash) continue; // masih menunggu receipt
    if (pending && now.number < pending.retryAtBlock) continue; // masih dalam jeda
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

    // dicatat sebelum kirim: cast bisa gagal setelah transaksi sempat disiarkan
    opts.rateLimit.record(Date.now());
    const p: PendingDraw = pending ?? { round: cand.round, hash: undefined, at: 0, sentBlock: 0n, attempts: 0, retryAtBlock: 0n };
    p.round = cand.round;
    p.at = Date.now();
    p.sentBlock = now.number;
    state.inflight.set(cand.groupId, p);

    try {
      p.hash = await opts.signer.sendDraw(cand.groupId, opts.chain.preferredUrls()[0]!, price);
    } catch (err) {
      markFailed(cand.groupId, p, `kirim gagal: ${shortError(err)}`);
      continue;
    }
    log.info("draw dikirim", { groupId: cand.groupId, round: cand.round, hash: p.hash, percobaan: p.attempts + 1 });

    try {
      const receipt = await client.waitForTransactionReceipt({ hash: p.hash, timeout: opts.receiptTimeoutMs });
      if (receipt.status === "success") {
        drawn++;
        state.inflight.delete(cand.groupId);
        log.info("draw berhasil", { groupId: cand.groupId, round: cand.round, block: receipt.blockNumber });
      } else {
        markFailed(cand.groupId, p, "revert");
      }
    } catch (err) {
      // tetap tercatat: putaran berikutnya memeriksa receipt dan status grup sebelum mencoba lagi
      log.warn("receipt draw belum ada", { groupId: cand.groupId, hash: p.hash, error: shortError(err) });
    }
  }

  const stuck = stuckGroups(state);
  if (stuck.length > 0) log.warn("grup dengan draw macet", { grup: stuck });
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

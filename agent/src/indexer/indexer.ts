// Indexer: membaca event Kocok per potongan blok, lalu memotret status grup dan anggota lewat eth_call.
// Event dipakai untuk riwayat dan untuk period/revealWindow (tidak ada di getGroup). Angka uang selalu
// diambil dari status kontrak, bukan dihitung ulang dari event. Status dipotret di blok `safe`, blok yang sama
// dengan event terakhir yang dibaca, supaya keadaan dan event selalu sejalan: pesan dari keadaan (pengingat setor
// putaran baru, antre) tidak mendahului pesan dari event (potongan), dan buku besar cocok (temuan 2 uji C1).
import type { PublicClient } from "viem";
import { kocokAbi } from "../abi.ts";
import type { NetworkConfig } from "../config.ts";
import { readGroupCount, readGroupFull, Status, type GroupFull } from "../kocok.ts";
import type { Logger } from "../log.ts";
import { getMeta, setMeta, toJson, type Db } from "./db.ts";
import { errorText } from "../jaringan.ts";

const LAST_BLOCK = "lastIndexedBlock";

export interface SyncResult {
  fromBlock: bigint;
  toBlock: bigint;
  newEvents: number;
  refreshedGroups: number;
}

export async function syncOnce(client: PublicClient, net: NetworkConfig, db: Db, log: Logger): Promise<SyncResult | undefined> {
  const latest = await client.getBlockNumber({ cacheTime: 0 });
  let safe = latest - net.confirmations;
  if (safe < net.startBlock) return undefined;
  // Keadaan dipotret di `safe`, selalu `confirmations` blok di belakang ujung chain berapa pun lamanya layanan mati.
  // Jalan pengganti kalau RPC menolak eth_call di blok lama (node yang membuang state lama): event dan keadaan
  // sama-sama dibaca sampai blok terbaru, supaya tetap sejalan.
  let count: bigint;
  try {
    count = await readGroupCount(client, net.kocok, safe);
  } catch (err) {
    log.warn("RPC menolak baca keadaan di blok lama, event dan keadaan dibaca sampai blok terbaru", { block: safe, error: errorText(err) });
    safe = latest;
    count = await readGroupCount(client, net.kocok);
  }
  const blokKeadaan = safe === latest ? undefined : safe;

  const stored = getMeta(db, LAST_BLOCK);
  const last = stored === undefined ? net.startBlock - 1n : BigInt(stored);
  // pindai ulang beberapa blok terakhir; event yang sama tidak tersimpan dua kali karena kunci (tx, log_index)
  let from = last + 1n - net.confirmations;
  if (from < net.startBlock) from = net.startBlock;

  const insert = db.prepare(
    "INSERT OR IGNORE INTO events (tx, log_index, block, name, group_id, args) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const touched = new Set<bigint>();
  let newEvents = 0;
  for (let start = from; start <= safe; start += net.logChunk) {
    const end = start + net.logChunk - 1n < safe ? start + net.logChunk - 1n : safe;
    const logs = await client.getContractEvents({ address: net.kocok, abi: kocokAbi, fromBlock: start, toBlock: end });
    for (const l of logs) {
      const args = (l.args ?? {}) as Record<string, unknown>;
      const groupId = typeof args.groupId === "bigint" ? args.groupId : undefined;
      if (groupId !== undefined) touched.add(groupId);
      const res = insert.run(l.transactionHash, l.logIndex, Number(l.blockNumber), l.eventName, groupId ?? null, toJson(args));
      newEvents += Number(res.changes);
    }
    setMeta(db, LAST_BLOCK, end.toString());
  }

  // grup baru, grup yang ada event-nya, dan grup yang belum selesai selalu dipotret ulang
  const known = db.prepare("SELECT id, status FROM groups").all() as { id: number; status: number }[];
  const knownIds = new Map(known.map((g) => [BigInt(g.id), g.status]));
  for (let id = 1n; id <= count; id++) {
    const status = knownIds.get(id);
    if (status === undefined || status !== Status.Completed) touched.add(id);
  }

  for (const id of touched) {
    const full = await readGroupFull(client, net.kocok, id, blokKeadaan);
    saveGroup(db, full, safe);
  }

  if (newEvents > 0 || touched.size > 0) {
    log.info("sinkron", { fromBlock: from, toBlock: safe, newEvents, refreshedGroups: touched.size });
  }
  return { fromBlock: from, toBlock: safe, newEvents, refreshedGroups: touched.size };
}

function phaseLengths(db: Db, id: bigint): { period: number | null; revealWindow: number | null } {
  const row = db.prepare("SELECT args FROM events WHERE group_id = ? AND name = 'GroupCreated' LIMIT 1").get(Number(id)) as
    | { args: string }
    | undefined;
  if (!row) return { period: null, revealWindow: null };
  const args = JSON.parse(row.args) as { period: number; revealWindow: number };
  return { period: Number(args.period), revealWindow: Number(args.revealWindow) };
}

export function saveGroup(db: Db, full: GroupFull, block: bigint): void {
  const { group: g } = full;
  const phases = phaseLengths(db, g.id);
  // satu transaksi per grup, supaya API tidak pernah melihat grup baru dengan anggota lama
  db.exec("BEGIN");
  try {
    writeGroup(db, full, block, phases);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function writeGroup(
  db: Db,
  full: GroupFull,
  block: bigint,
  phases: { period: number | null; revealWindow: number | null },
): void {
  const { group: g } = full;
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution,
       min_collateral, period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count,
       uncovered_debt, updated_block)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET creator = excluded.creator, size = excluded.size, round = excluded.round,
       unwon_active = excluded.unwon_active, fee_bps = excluded.fee_bps, coverage_bps = excluded.coverage_bps,
       status = excluded.status, contribution = excluded.contribution, min_collateral = excluded.min_collateral,
       period = excluded.period, reveal_window = excluded.reveal_window,
       contribute_deadline = excluded.contribute_deadline, reveal_deadline = excluded.reveal_deadline,
       pot = excluded.pot, deferred_count = excluded.deferred_count, uncovered_debt = excluded.uncovered_debt,
       updated_block = excluded.updated_block`,
  ).run(
    Number(g.id),
    g.creator,
    g.size,
    g.round,
    g.unwonActive,
    g.feeBps,
    full.coverageBps,
    g.status,
    g.contribution.toString(),
    g.minCollateral.toString(),
    phases.period,
    phases.revealWindow,
    Number(g.contributeDeadline),
    Number(g.revealDeadline),
    g.pot.toString(),
    full.deferredCount,
    full.uncoveredDebt.toString(),
    Number(block),
  );

  const upsert = db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
       revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(group_id, address) DO UPDATE SET position = excluded.position, won = excluded.won,
       expelled = excluded.expelled, won_round = excluded.won_round, last_paid_round = excluded.last_paid_round,
       commit_round = excluded.commit_round, revealed_round = excluded.revealed_round,
       deferred_round = excluded.deferred_round, miss_count = excluded.miss_count, collateral = excluded.collateral,
       withheld = excluded.withheld, claimable = excluded.claimable, debt = excluded.debt, credit = excluded.credit,
       updated_block = excluded.updated_block`,
  );
  // anggota yang keluar sebelum grup mulai (leave) tidak ada lagi di getMembers
  db.prepare("DELETE FROM members WHERE group_id = ?").run(Number(g.id));
  for (const m of full.members) {
    upsert.run(
      Number(g.id),
      m.address,
      m.position,
      m.won ? 1 : 0,
      m.expelled ? 1 : 0,
      m.wonRound,
      m.lastPaidRound,
      m.commitRound,
      m.revealedRound,
      m.deferredRound,
      m.missCount,
      m.collateral.toString(),
      m.withheld.toString(),
      m.claimable.toString(),
      m.debt.toString(),
      m.credit.toString(),
      Number(block),
    );
  }
}

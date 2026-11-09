// Bacaan dari sqlite untuk API, pengingat, dan penjelas. Tabel contacts sengaja tidak dibaca di sini.
import type { Db } from "./db.ts";

export interface GroupRow {
  id: number;
  creator: string;
  size: number;
  round: number;
  unwonActive: number;
  feeBps: number;
  coverageBps: number;
  status: number;
  contribution: string;
  minCollateral: string;
  period: number | null;
  revealWindow: number | null;
  contributeDeadline: number;
  revealDeadline: number;
  pot: string;
  deferredCount: number;
  uncoveredDebt: string;
  updatedBlock: number;
}

export interface MemberRow {
  groupId: number;
  address: string;
  position: number;
  won: boolean;
  expelled: boolean;
  wonRound: number;
  lastPaidRound: number;
  commitRound: number;
  revealedRound: number;
  deferredRound: number;
  missCount: number;
  collateral: string;
  withheld: string;
  claimable: string;
  debt: string;
  credit: string;
  updatedBlock: number;
}

const GROUP_COLUMNS = `id, creator, size, round, unwon_active AS unwonActive, fee_bps AS feeBps,
  coverage_bps AS coverageBps, status, contribution, min_collateral AS minCollateral, period,
  reveal_window AS revealWindow, contribute_deadline AS contributeDeadline, reveal_deadline AS revealDeadline,
  pot, deferred_count AS deferredCount, uncovered_debt AS uncoveredDebt, updated_block AS updatedBlock`;

const MEMBER_COLUMNS = `group_id AS groupId, address, position, won, expelled, won_round AS wonRound,
  last_paid_round AS lastPaidRound, commit_round AS commitRound, revealed_round AS revealedRound,
  deferred_round AS deferredRound, miss_count AS missCount, collateral, withheld, claimable, debt, credit,
  updated_block AS updatedBlock`;

function toMember(row: Record<string, unknown>): MemberRow {
  return { ...(row as unknown as MemberRow), won: row.won === 1, expelled: row.expelled === 1 };
}

export function listGroups(db: Db): GroupRow[] {
  return db.prepare(`SELECT ${GROUP_COLUMNS} FROM groups ORDER BY id`).all() as unknown as GroupRow[];
}

export function getGroupRow(db: Db, id: number): GroupRow | undefined {
  return db.prepare(`SELECT ${GROUP_COLUMNS} FROM groups WHERE id = ?`).get(id) as unknown as GroupRow | undefined;
}

export function listMembers(db: Db, groupId: number): MemberRow[] {
  const rows = db.prepare(`SELECT ${MEMBER_COLUMNS} FROM members WHERE group_id = ? ORDER BY position`).all(groupId);
  return rows.map((r) => toMember(r as Record<string, unknown>));
}

export function listMemberships(db: Db, address: string): MemberRow[] {
  const rows = db
    .prepare(`SELECT ${MEMBER_COLUMNS} FROM members WHERE lower(address) = lower(?) ORDER BY group_id`)
    .all(address);
  return rows.map((r) => toMember(r as Record<string, unknown>));
}

export interface EventRow {
  tx: string;
  logIndex: number;
  block: number;
  name: string;
  groupId: number | null;
  args: Record<string, unknown>;
}

export function listEvents(db: Db, groupId: number, limit = 200): EventRow[] {
  const rows = db
    .prepare(
      `SELECT tx, log_index AS logIndex, block, name, group_id AS groupId, args FROM events
       WHERE group_id = ? ORDER BY block DESC, log_index DESC LIMIT ?`,
    )
    .all(groupId, limit) as { tx: string; logIndex: number; block: number; name: string; groupId: number; args: string }[];
  return rows.map((r) => ({ ...r, args: JSON.parse(r.args) as Record<string, unknown> }));
}

/** Semua event satu grup, urut seperti terjadi di chain (untuk buku besar pelunasan). */
export function listGroupEvents(db: Db, groupId: number): EventRow[] {
  const rows = db
    .prepare(
      `SELECT tx, log_index AS logIndex, block, name, group_id AS groupId, args FROM events
       WHERE group_id = ? ORDER BY block ASC, log_index ASC`,
    )
    .all(groupId) as { tx: string; logIndex: number; block: number; name: string; groupId: number; args: string }[];
  return rows.map((r) => ({ ...r, args: JSON.parse(r.args) as Record<string, unknown> }));
}

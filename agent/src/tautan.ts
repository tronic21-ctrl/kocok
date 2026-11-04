// Menautkan alamat wallet ke chat pribadi Telegram. Bukti kepemilikan: tanda tangan pesan (EIP-191) dari alamat itu.
import { randomBytes } from "node:crypto";
import { getAddress, isAddress, verifyMessage, type Address, type Hex } from "viem";
import type { Db } from "./indexer/db.ts";

export const LINK_TTL_SECONDS = 15 * 60;

export function linkMessage(address: Address, chatId: string, nonce: string, expiresAt: number): string {
  return [
    "Kocok: tautkan alamat ke chat Telegram",
    `alamat: ${address}`,
    `chat: ${chatId}`,
    `nonce: ${nonce}`,
    `berlaku sampai: ${expiresAt}`,
  ].join("\n");
}

export function startLink(db: Db, chatId: string, rawAddress: string, now: number): { message: string } | { error: string } {
  if (!isAddress(rawAddress, { strict: false })) return { error: "Alamat tidak valid." };
  const address = getAddress(rawAddress);
  const nonce = randomBytes(16).toString("hex");
  const expiresAt = now + LINK_TTL_SECONDS;
  db.prepare(
    `INSERT INTO pending_links (chat_id, address, nonce, expires_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(chat_id) DO UPDATE SET address = excluded.address, nonce = excluded.nonce, expires_at = excluded.expires_at`,
  ).run(chatId, address, nonce, expiresAt);
  return { message: linkMessage(address, chatId, nonce, expiresAt) };
}

export async function finishLink(db: Db, chatId: string, signature: string, now: number): Promise<{ address: Address } | { error: string }> {
  const pending = db.prepare("SELECT address, nonce, expires_at FROM pending_links WHERE chat_id = ?").get(chatId) as
    | { address: Address; nonce: string; expires_at: number }
    | undefined;
  if (!pending) return { error: "Belum ada permintaan tautan. Mulai dengan /tautkan <alamat>." };
  if (now > pending.expires_at) {
    db.prepare("DELETE FROM pending_links WHERE chat_id = ?").run(chatId);
    return { error: "Permintaan tautan sudah kedaluwarsa. Mulai lagi dengan /tautkan <alamat>." };
  }
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) return { error: "Tanda tangan tidak valid." };

  const message = linkMessage(pending.address, chatId, pending.nonce, pending.expires_at);
  let ok = false;
  try {
    ok = await verifyMessage({ address: pending.address, message, signature: signature as Hex });
  } catch {
    ok = false;
  }
  if (!ok) return { error: "Tanda tangan tidak cocok dengan alamat itu." };

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO contacts (address, chat_id, linked_at) VALUES (?, ?, ?)
       ON CONFLICT(address) DO UPDATE SET chat_id = excluded.chat_id, linked_at = excluded.linked_at`,
    ).run(pending.address, chatId, now);
    db.prepare("DELETE FROM pending_links WHERE chat_id = ?").run(chatId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return { address: pending.address };
}

export function unlink(db: Db, chatId: string): number {
  return Number(db.prepare("DELETE FROM contacts WHERE chat_id = ?").run(chatId).changes);
}

export function linkedAddresses(db: Db, chatId: string): Address[] {
  return (db.prepare("SELECT address FROM contacts WHERE chat_id = ?").all(chatId) as { address: Address }[]).map(
    (r) => r.address,
  );
}

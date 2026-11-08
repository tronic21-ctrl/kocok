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

/** Paling banyak sekian permintaan yang berlaku bersamaan per chat. Yang paling lama dibuang lebih dulu. */
export const MAX_REQUESTS_PER_CHAT = 5;

export function startLink(
  db: Db,
  chatId: string,
  rawAddress: string,
  now: number,
): { message: string; expiresAt: number } | { error: string } {
  if (!isAddress(rawAddress, { strict: false })) return { error: "Alamat tidak valid." };
  const address = getAddress(rawAddress);
  const nonce = randomBytes(16).toString("hex");
  const expiresAt = now + LINK_TTL_SECONDS;
  db.prepare("DELETE FROM link_requests WHERE chat_id = ? AND expires_at < ?").run(chatId, now);
  db.prepare("INSERT INTO link_requests (nonce, chat_id, address, expires_at) VALUES (?, ?, ?, ?)").run(nonce, chatId, address, expiresAt);
  db.prepare(
    `DELETE FROM link_requests WHERE chat_id = ? AND nonce NOT IN (
       SELECT nonce FROM link_requests WHERE chat_id = ? ORDER BY expires_at DESC, rowid DESC LIMIT ?)`,
  ).run(chatId, chatId, MAX_REQUESTS_PER_CHAT);
  return { message: linkMessage(address, chatId, nonce, expiresAt), expiresAt };
}

/** Semua permintaan yang belum kedaluwarsa tetap berlaku. Tanda tangan dicocokkan ke setiap permintaan itu;
 *  yang cocok adalah permintaan yang alamatnya benar-benar menandatangani pesannya. */
export async function finishLink(db: Db, chatId: string, signature: string, now: number): Promise<{ address: Address } | { error: string }> {
  const requests = db.prepare("SELECT address, nonce, expires_at FROM link_requests WHERE chat_id = ?").all(chatId) as {
    address: Address;
    nonce: string;
    expires_at: number;
  }[];
  if (requests.length === 0) return { error: "Belum ada permintaan tautan. Mulai dengan /tautkan <alamat>." };
  const live = requests.filter((r) => now <= r.expires_at);
  if (live.length === 0) {
    db.prepare("DELETE FROM link_requests WHERE chat_id = ?").run(chatId);
    return { error: "Permintaan tautan sudah kedaluwarsa. Mulai lagi dengan /tautkan <alamat>." };
  }
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) return { error: "Tanda tangan tidak valid." };

  let match: (typeof live)[number] | undefined;
  for (const r of live) {
    const message = linkMessage(r.address, chatId, r.nonce, r.expires_at);
    try {
      if (await verifyMessage({ address: r.address, message, signature: signature as Hex })) {
        match = r;
        break;
      }
    } catch {
      /* tanda tangan rusak: anggap tidak cocok */
    }
  }
  if (!match) {
    return { error: "Tanda tangan tidak cocok dengan pesan yang masih berlaku. Pakai pesan terakhir dari bot, lalu tanda tangani lagi." };
  }

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO contacts (address, chat_id, linked_at) VALUES (?, ?, ?)
       ON CONFLICT(address) DO UPDATE SET chat_id = excluded.chat_id, linked_at = excluded.linked_at`,
    ).run(match.address, chatId, now);
    db.prepare("DELETE FROM link_requests WHERE nonce = ?").run(match.nonce);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return { address: match.address };
}

export function unlink(db: Db, chatId: string): number {
  return Number(db.prepare("DELETE FROM contacts WHERE chat_id = ?").run(chatId).changes);
}

export function linkedAddresses(db: Db, chatId: string): Address[] {
  return (db.prepare("SELECT address FROM contacts WHERE chat_id = ?").all(chatId) as { address: Address }[]).map(
    (r) => r.address,
  );
}

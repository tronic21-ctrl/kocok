// Klien Telegram Bot API dengan fetch bawaan. Token dibaca dari file di luar repo saat proses mulai,
// dan didaftarkan sebagai rahasia supaya tidak pernah muncul di log (token ada di URL API).
import { readFileSync, statSync } from "node:fs";
import { registerSecret, type Logger } from "./log.ts";

export interface TelegramMessage {
  message_id: number;
  chat: { id: number; type: string };
  text?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

/** Membaca file rahasia (token, API key). Memperingatkan kalau file bisa dibaca orang lain. */
export function readSecretFile(path: string, log: Logger): string | undefined {
  let mode: number;
  try {
    mode = statSync(path).mode;
  } catch {
    return undefined;
  }
  if ((mode & 0o077) !== 0) log.warn("file rahasia bisa dibaca pengguna lain, jalankan chmod 600", { path });
  const value = readFileSync(path, "utf8").trim();
  if (value.length === 0) return undefined;
  registerSecret(value);
  return value;
}

export function createTelegram(token: string) {
  registerSecret(token);
  const base = `https://api.telegram.org/bot${token}`;

  async function call<T>(method: string, body: Record<string, unknown>, timeoutMs = 35_000): Promise<T> {
    const res = await fetch(`${base}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!data.ok) throw new Error(`Telegram ${method} gagal: ${data.description ?? res.status}`);
    return data.result as T;
  }

  return {
    // tanpa parse_mode: teks dikirim apa adanya, tidak ada markup yang bisa disisipkan
    sendMessage: async (chatId: string, text: string) => {
      await call("sendMessage", { chat_id: chatId, text: text.slice(0, 4000), disable_web_page_preview: true });
    },
    getUpdates: (offset: number) =>
      call<TelegramUpdate[]>("getUpdates", { offset, timeout: 25, allowed_updates: ["message"] }),
  };
}

export type Telegram = ReturnType<typeof createTelegram>;

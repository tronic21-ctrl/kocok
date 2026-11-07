// Panggilan Claude lewat HTTPS (fetch bawaan, tanpa SDK, keputusan Riko di rencana Lapisan 2).
// Tanpa tools: model hanya bisa mengembalikan teks, dan teks itu hanya dikirim ke penanya.
import { errorText } from "../jaringan.ts";
export const MODEL = "claude-haiku-5-5";
const ENDPOINT = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2026-10-21";

export type FetchFn = typeof fetch;

export interface ClaudeResult {
  ok: boolean;
  text: string;
  reason: string; // stop_reason atau penyebab gagal, untuk log
}

export async function askClaude(opts: {
  apiKey: string;
  system: string;
  user: string;
  fetchFn?: FetchFn;
  timeoutMs?: number;
}): Promise<ClaudeResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  let res: Response;
  try {
    res = await fetchFn(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": opts.apiKey,
        "anthropic-version": API_VERSION,
      },
      body: JSON.stringify({
        model: MODEL,
        // cukup untuk penalaran singkat plus jawaban pendek; jawaban tetap dipotong di sisi kita
        max_tokens: 4000,
        output_config: { effort: "low" },
        system: opts.system,
        messages: [{ role: "user", content: opts.user }],
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
    });
  } catch (err) {
    return { ok: false, text: "", reason: `jaringan: ${errorText(err)}` };
  }

  if (!res.ok) return { ok: false, text: "", reason: `http ${res.status}` };

  const data = (await res.json()) as {
    stop_reason?: string;
    content?: { type: string; text?: string }[];
  };
  const stop = data.stop_reason ?? "tidak diketahui";
  if (stop === "refusal") return { ok: false, text: "", reason: "refusal" };
  const text = (data.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("\n")
    .trim();
  if (!text) return { ok: false, text: "", reason: `kosong (${stop})` };
  return { ok: true, text, reason: stop };
}

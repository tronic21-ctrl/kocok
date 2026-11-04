import { test } from "node:test";
import assert from "node:assert/strict";
import { createLogger, registerSecret, setLogSink } from "../src/log.ts";

test("rahasia yang didaftarkan tidak pernah muncul di log, juga di dalam error dan data", () => {
  const lines: string[] = [];
  setLogSink((line) => lines.push(line));
  const secret = 'pass"word\\palsu-123';
  registerSecret(secret);

  const log = createLogger("tes");
  log.info("mulai");
  log.error(`gagal membuka keystore dengan ${secret}`, { detail: `cast: ${secret}`, nested: { s: secret } });

  const all = lines.join("\n");
  assert.ok(!all.includes("palsu-123"), all);
  assert.ok(all.includes("[disembunyikan]"));
  for (const line of lines) JSON.parse(line);
});

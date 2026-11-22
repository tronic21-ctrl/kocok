// Uji testnet: pesan "Pulih" di chat admin masih menulis jam UTC mentah ("2026-11-16T11:14:20.961Z"). Sekarang jamnya
// memakai format WIT yang sama dengan pesan pengingat dan bot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateAlarms, processAlarms, type AlarmInput } from "../src/alarm.ts";
import { jamDuaZona } from "../src/format.ts";
import { openDb } from "../src/indexer/db.ts";
import { createLogger, setLogSink } from "../src/log.ts";

setLogSink(() => {});
const log = createLogger("alarm-wit-tes");
// 16 Nov 2026 11.14.20 UTC = 16 Nov 2026 20.14 WIT
const SEJAK = Date.UTC(2026, 10, 16, 11, 14, 20, 961);

function input(extra: Partial<AlarmInput> = {}): AlarmInput {
  return {
    network: "testnet",
    nowMs: SEJAK,
    startedAtMs: SEJAK - 10_000,
    keeper: undefined,
    overdue: [],
    keeperBalanceWei: undefined,
    minBalanceWei: 0n,
    rpcFailingSinceMs: undefined,
    ...extra,
  };
}

test("pesan pulih menyebut jam alarm dalam WIT, bukan jam UTC mentah", async () => {
  const db = openDb(":memory:");
  const sent: string[] = [];
  const send = async (t: string) => void sent.push(t);
  await processAlarms(db, evaluateAlarms(input({ overdue: [{ groupId: 4, round: 1, lewatDetik: 130 }] })), "testnet", send, SEJAK, log);
  await processAlarms(db, evaluateAlarms(input()), "testnet", send, SEJAK + 60_000, log);
  assert.equal(sent.length, 2);
  assert.equal(sent[1], `Pulih Kocok testnet - grup 4 putaran 1 sudah dikocok (alarm sejak ${jamDuaZona(Math.floor(SEJAK / 1000))})`);
  // dua zona sejak tahap 4 dua bahasa: WIT lalu WIB
  assert.match(sent[1]!, /alarm sejak 16 Nov,? 20[.:]14 WIT \(18[.:]14 WIB\)\)$/);
  assert.doesNotMatch(sent.join("\n"), /\d{4}-\d{2}-\d{2}T|Z\)/, "tanpa format ISO UTC");
});

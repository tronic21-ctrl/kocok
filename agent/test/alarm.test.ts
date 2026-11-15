// Alarm admin (Lapisan 4): kondisi, tidak dobel walau layanan restart, pesan pulih sekali, dan hanya ke chat admin.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateAlarms, KEEPER_SILENT_MS, parseAdminChatId, processAlarms, RPC_DOWN_MS, type AlarmInput } from "../src/alarm.ts";
import { openDb } from "../src/indexer/db.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { handleMessage } from "../src/bot.ts";

const dir = mkdtempSync(join(tmpdir(), "kocok-alarm-"));
after(() => rmSync(dir, { recursive: true, force: true }));
setLogSink(() => {});
const log = createLogger("alarm-tes");
const T0 = 1_800_000_000_000;
const QIE = 10n ** 18n;

function input(extra: Partial<AlarmInput> = {}): AlarmInput {
  return {
    network: "mainnet",
    nowMs: T0,
    startedAtMs: T0 - 10_000,
    keeper: { address: "0x1dF1322324d355F8AeFE588ffB659EcD57b57134", heartbeat: { pid: 42, network: "mainnet", keeper: "0x1", at: T0 - 4_000, lastOkAt: T0 - 4_000, failStreak: 0, lastError: undefined } },
    overdue: [],
    keeperBalanceWei: QIE,
    minBalanceWei: QIE / 20n,
    rpcFailingSinceMs: undefined,
    ...extra,
  };
}

const keys = (i: AlarmInput) => evaluateAlarms(i).active.map((a) => a.key);

test("semua sehat: tidak ada alarm", () => {
  assert.deepEqual(keys(input()), []);
});

test("keeper mati: detak jantung lebih tua dari 3 menit, atau belum pernah ada 3 menit sesudah layanan mulai", () => {
  const hb = input().keeper!.heartbeat!;
  assert.deepEqual(keys(input({ keeper: { address: "0x1", heartbeat: { ...hb, at: T0 - KEEPER_SILENT_MS - 1 } } })), ["keeper-mati"]);
  assert.deepEqual(keys(input({ keeper: { address: "0x1", heartbeat: undefined } })), [], "baru mulai: masih diberi waktu");
  assert.deepEqual(keys(input({ startedAtMs: T0 - KEEPER_SILENT_MS - 1, keeper: { address: "0x1", heartbeat: undefined } })), ["keeper-mati"]);
});

test("RPC keeper gagal terus lebih dari 5 menit, draw terlambat, saldo QIE rendah, RPC layanan mati", () => {
  const hb = input().keeper!.heartbeat!;
  assert.deepEqual(keys(input({ keeper: { address: "0x1", heartbeat: { ...hb, failStreak: 80, lastOkAt: T0 - RPC_DOWN_MS - 1 } } })), ["rpc-keeper"]);
  assert.deepEqual(keys(input({ overdue: [{ groupId: 3, round: 1, lewatDetik: 130 }] })), ["draw-terlambat:3:1"]);
  assert.deepEqual(keys(input({ keeperBalanceWei: QIE / 100n })), ["saldo-qie"]);
  assert.deepEqual(keys(input({ rpcFailingSinceMs: T0 - RPC_DOWN_MS - 1 })), ["rpc-layanan"]);
  assert.deepEqual(keys(input({ rpcFailingSinceMs: T0 - 60_000 })), [], "gangguan sebentar bukan alarm");
  const text = evaluateAlarms(input({ keeperBalanceWei: QIE / 100n })).active[0]!.text;
  assert.match(text, /0\.01 QIE, di bawah ambang 0\.05 QIE/);
});

test("alarm dikirim sekali, tidak dobel sesudah restart (db sama), lalu satu pesan pulih", async () => {
  const path = join(dir, "a.sqlite");
  const sent: string[] = [];
  const send = async (t: string) => void sent.push(t);
  const late = input({ overdue: [{ groupId: 3, round: 1, lewatDetik: 130 }] });

  let db = openDb(path);
  assert.equal(await processAlarms(db, evaluateAlarms(late), "mainnet", send, T0, log), 1);
  assert.equal(await processAlarms(db, evaluateAlarms(late), "mainnet", send, T0 + 4_000, log), 0);
  db.close();

  db = openDb(path); // layanan restart
  assert.equal(await processAlarms(db, evaluateAlarms(late), "mainnet", send, T0 + 8_000, log), 0, "tidak dobel sesudah restart");
  assert.equal(await processAlarms(db, evaluateAlarms(input()), "mainnet", send, T0 + 12_000, log), 1);
  assert.equal(await processAlarms(db, evaluateAlarms(input()), "mainnet", send, T0 + 16_000, log), 0);
  db.close();

  assert.equal(sent.length, 2);
  assert.match(sent[0]!, /^ALARM Kocok mainnet - Draw grup 3 putaran 1 terlambat/);
  assert.match(sent[1]!, /^Pulih Kocok mainnet - grup 3 putaran 1 sudah dikocok/);
  assert.ok(!sent.join("").includes("—"), "tanpa em dash");
});

test("saat chain tidak terbaca, alarm draw terlambat tidak dianggap pulih", async () => {
  const db = openDb(join(dir, "b.sqlite"));
  const sent: string[] = [];
  const send = async (t: string) => void sent.push(t);
  await processAlarms(db, evaluateAlarms(input({ overdue: [{ groupId: 3, round: 1, lewatDetik: 130 }] })), "mainnet", send, T0, log);
  await processAlarms(db, evaluateAlarms(input({ overdue: undefined, keeperBalanceWei: undefined })), "mainnet", send, T0 + 4_000, log);
  assert.equal(sent.length, 1, "tidak ada pesan pulih palsu");
  db.close();
});

test("Telegram gagal: alarm belum ditandai terkirim, dicoba lagi di siklus berikutnya", async () => {
  const db = openDb(join(dir, "c.sqlite"));
  let fail = true;
  const sent: string[] = [];
  const send = async (t: string) => {
    if (fail) throw new Error("fetch failed");
    sent.push(t);
  };
  const dead = input({ rpcFailingSinceMs: T0 - RPC_DOWN_MS - 1 });
  assert.equal(await processAlarms(db, evaluateAlarms(dead), "mainnet", send, T0, log), 0);
  fail = false;
  assert.equal(await processAlarms(db, evaluateAlarms(dead), "mainnet", send, T0 + 4_000, log), 1);
  assert.equal(sent.length, 1);
  db.close();
});

test("chat ID admin harus angka; /idchat membalas chat ID pengirim", async () => {
  assert.equal(parseAdminChatId(" 123456789\n"), "123456789");
  assert.equal(parseAdminChatId("-100200300"), "-100200300");
  assert.equal(parseAdminChatId(undefined), undefined);
  assert.throws(() => parseAdminChatId("@riko"), /angka/);
  const db = openDb(join(dir, "d.sqlite"));
  const replies: [string, string][] = [];
  await handleMessage({ message_id: 1, chat: { id: 777, type: "private" }, text: "/idchat" }, { db, now: () => 0, reply: async (c, t) => void replies.push([c, t]) });
  assert.deepEqual(replies, [["777", "ID chat ini: 777"]]);
  db.close();
});

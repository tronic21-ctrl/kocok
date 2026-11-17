// Uji testnet grup 4: kiriman Telegram yang gagal tidak terlihat di log, hanya getUpdates yang gagal. Sekarang setiap
// kiriman yang gagal tercatat "kiriman gagal" dengan jenis pesan, grup, putaran, dan alasan, dan jumlah pesan yang
// masih tertahan bisa dibaca di /health.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alarmTertahan, evaluateAlarms, processAlarms, type AlarmInput } from "../src/alarm.ts";
import { openDb, toJson, type Db } from "../src/indexer/db.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { kirimPengingat, type Channel } from "../src/pengingat/kirim.ts";

const T0 = 1_800_000_000;
const baris: Record<string, unknown>[] = [];
setLogSink((l) => void baris.push(JSON.parse(l) as Record<string, unknown>));
const log = createLogger("tes");
const gagalSemua = (): Record<string, unknown>[] => baris.filter((b) => b.msg === "kiriman gagal");

/** Grup berjalan di awal fase setor putaran 2. 0xA: potongan putaran 1 lalu pengingat setor; 0xB: pengingat setor. */
function siapkanDb(): Db {
  const db = openDb(":memory:");
  db.prepare(
    `INSERT INTO groups (id, creator, size, round, unwon_active, fee_bps, coverage_bps, status, contribution, min_collateral,
      period, reveal_window, contribute_deadline, reveal_deadline, pot, deferred_count, uncovered_debt, updated_block)
     VALUES (7, '0x0', 3, 2, 2, 100, 10000, 2, '100000000', '100000000', 3600, 1800, ?, ?, '0', 0, '0', 1)`,
  ).run(T0 + 3600, T0 + 5400);
  const tambah = db.prepare(
    `INSERT INTO members (group_id, address, position, won, expelled, won_round, last_paid_round, commit_round,
      revealed_round, deferred_round, miss_count, collateral, withheld, claimable, debt, credit, updated_block)
     VALUES (7, ?, ?, 0, 0, 0, 1, 0, 0, 0, ?, ?, '0', '0', '0', '0', 1)`,
  );
  tambah.run("0xA", 0, 1, "0");
  tambah.run("0xB", 1, 0, "100000000");
  db.prepare("INSERT INTO events (tx, log_index, block, name, group_id, args) VALUES (?, ?, ?, ?, ?, ?)").run(
    "0x1", 0, 5, "DueCovered", 7, toJson({ groupId: 7n, round: 1, member: "0xA", fromWithheld: 0n, fromCollateral: 100_000_000n }),
  );
  return db;
}

test("setiap pengingat yang gagal tercatat dengan jenis, grup, putaran, dan alasan; yang ditahan ikut dihitung", async () => {
  baris.length = 0;
  const db = siapkanDb();
  const putus: Channel = { name: "telegram", target: (a) => a, send: async () => { throw new TypeError("fetch failed"); } };
  const hasil = await kirimPengingat(db, putus, T0 + 10, log);
  // 0xA: potongan gagal, pengingat setor ditahan di belakangnya. 0xB: pengingat setor gagal.
  assert.deepEqual(hasil, { terkirim: 0, gagal: 2, tertahan: 3 });
  const gagal = gagalSemua();
  assert.equal(gagal.length, 2, "satu baris per kiriman yang gagal");
  for (const g of gagal) {
    assert.equal(g.level, "warn");
    assert.equal(g.grup, 7);
    assert.ok(typeof g.jenis === "string" && g.jenis.length > 0);
    assert.ok(typeof g.putaran === "number");
    assert.match(String(g.alasan), /fetch failed/);
  }
  assert.deepEqual(gagal.map((g) => [g.address, g.jenis, g.putaran]), [["0xA", "potong", 1], ["0xB", "setor", 2]]);
  assert.equal(baris.filter((b) => String(b.msg).startsWith("kiriman ditahan")).length, 1);

  // Telegram pulih: semua sampai, tidak ada lagi yang tertahan
  const pulih: Channel = { name: "telegram", target: (a) => a, send: async () => {} };
  assert.deepEqual(await kirimPengingat(db, pulih, T0 + 20, log), { terkirim: 3, gagal: 0, tertahan: 0 });
});

const T0_MS = T0 * 1000;
function input(extra: Partial<AlarmInput> = {}): AlarmInput {
  return {
    network: "testnet", nowMs: T0_MS, startedAtMs: T0_MS - 10_000, keeper: undefined, overdue: [],
    keeperBalanceWei: undefined, minBalanceWei: 0n, rpcFailingSinceMs: undefined, ...extra,
  };
}

test("alarm admin yang gagal tercatat dengan grup dan putaran, dan dihitung tertahan sampai terkirim", async () => {
  baris.length = 0;
  const db = openDb(":memory:");
  const telat = evaluateAlarms(input({ overdue: [{ groupId: 4, round: 1, lewatDetik: 130 }] }));
  const putus = async () => { throw new TypeError("fetch failed"); };
  assert.equal(await processAlarms(db, telat, "testnet", putus, T0_MS, log), 0);
  assert.equal(alarmTertahan(db, telat), 1);
  const [g] = gagalSemua();
  assert.equal(g?.jenis, "alarm");
  assert.equal(g?.grup, 4);
  assert.equal(g?.putaran, 1);
  assert.match(String(g?.alasan), /fetch failed/);

  assert.equal(await processAlarms(db, telat, "testnet", async () => {}, T0_MS + 5_000, log), 1);
  assert.equal(alarmTertahan(db, telat), 0);
  // kondisi hilang: pesan pulih belum terkirim dihitung tertahan
  const beres = evaluateAlarms(input());
  assert.equal(alarmTertahan(db, beres), 1);
  await processAlarms(db, beres, "testnet", putus, T0_MS + 10_000, log);
  assert.equal(gagalSemua().at(-1)?.jenis, "pulih");
  assert.equal(alarmTertahan(db, beres), 1);
  await processAlarms(db, beres, "testnet", async () => {}, T0_MS + 15_000, log);
  assert.equal(alarmTertahan(db, beres), 0);
});

// File password keeper untuk service (izin 600) dan detak jantung keeper untuk alarm.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { heartbeatPath, readHeartbeat, writeHeartbeat } from "../src/detak.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { readStrictSecret } from "../src/rahasia.ts";

const dir = mkdtempSync(join(tmpdir(), "kocok-rahasia-"));
after(() => rmSync(dir, { recursive: true, force: true }));

test("file password harus izin 600: 644 ditolak, 600 diterima, satu baris baru di akhir dibuang", () => {
  const file = join(dir, "keeper_password");
  writeFileSync(file, "kata sandi palsu\n", { mode: 0o644 });
  chmodSync(file, 0o644);
  assert.throws(() => readStrictSecret(file), /chmod 600/);
  chmodSync(file, 0o600);
  assert.equal(readStrictSecret(file), "kata sandi palsu");
  assert.throws(() => readStrictSecret(join(dir, "tidak-ada")), /tidak ditemukan/);
  writeFileSync(join(dir, "kosong"), "\n", { mode: 0o600 });
  assert.throws(() => readStrictSecret(join(dir, "kosong")), /kosong/);
});

test("password dari file otomatis disamarkan di log", () => {
  const file = join(dir, "pw2");
  writeFileSync(file, "rahasia-dari-file-xyz", { mode: 0o600 });
  readStrictSecret(file);
  const lines: string[] = [];
  setLogSink((l) => lines.push(l));
  createLogger("tes").warn("galat cast", { error: "gagal dengan rahasia-dari-file-xyz" });
  assert.ok(!lines.join("").includes("rahasia-dari-file-xyz"));
});

test("detak jantung ditulis utuh dengan izin 600 dan bisa dibaca ulang; path ikut XDG_STATE_HOME", () => {
  const path = heartbeatPath("mainnet", { XDG_STATE_HOME: dir });
  assert.equal(path, join(dir, "kocok", "keeper-mainnet.json"));
  writeHeartbeat(path, { pid: 1, network: "mainnet", keeper: "0x1", at: 5, lastOkAt: 5, failStreak: 0, lastError: undefined });
  assert.equal(readHeartbeat(path)?.at, 5);
  assert.equal(statSync(path).mode & 0o777, 0o600);
  assert.equal(readHeartbeat(join(dir, "tidak-ada.json")), undefined);
});

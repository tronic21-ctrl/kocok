import { after, test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decide, RateLimit } from "../src/keeper/decide.ts";
import { backoffBlocks, newKeeperState, stuckGroups, tick } from "../src/keeper/keeper.ts";
import { createSigner } from "../src/keeper/signer.ts";
import { Status, type GroupState } from "../src/kocok.ts";
import { createLogger, setLogSink } from "../src/log.ts";

const KOCOK = "0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A" as const;
const FAKE_CAST = fileURLToPath(new URL("./helpers/fake-cast.mjs", import.meta.url));
chmodSync(FAKE_CAST, 0o755);
const workDir = mkdtempSync(join(tmpdir(), "kocok-keeper-test-"));
after(() => rmSync(workDir, { recursive: true, force: true }));

function group(id: bigint, status: number, revealDeadline: bigint): GroupState {
  return {
    id,
    creator: KOCOK,
    size: 5,
    round: 1,
    unwonActive: 5,
    feeBps: 100,
    status,
    contribution: 1n,
    minCollateral: 1n,
    contributeDeadline: revealDeadline - 1800n,
    revealDeadline,
    pot: 0n,
  };
}

test("decide hanya memilih grup Active yang revealDeadline-nya sudah lewat, yang paling lama dulu", () => {
  const groups = [
    group(1n, Status.Active, 1000n),
    group(2n, Status.Active, 900n),
    group(3n, Status.Active, 2000n), // belum lewat
    group(4n, Status.Completed, 100n),
    group(5n, Status.Open, 0n),
  ];
  assert.deepEqual(
    decide(groups, 1000n).map((c) => c.groupId),
    [2n],
    "tepat di deadline belum boleh: kontrak memakai >",
  );
  assert.deepEqual(
    decide(groups, 1001n).map((c) => c.groupId),
    [2n, 1n],
  );
});

test("rate limit menahan transaksi berlebih dalam satu jendela", () => {
  const rl = new RateLimit(2, 1000);
  assert.ok(rl.allow(0));
  rl.record(0);
  rl.record(10);
  assert.ok(!rl.allow(500));
  assert.ok(rl.allow(1001));
});

test("password keystore dikirim lewat file sementara, tidak lewat argv, env, atau log", async () => {
  const report = join(workDir, "report.json");
  process.env.FAKE_CAST_REPORT = report;
  const password = "kata-sandi-palsu-untuk-tes";
  const lines: string[] = [];
  setLogSink((l) => lines.push(l));

  const signer = createSigner({
    kocok: KOCOK,
    chainId: 1983,
    mode: { kind: "keystore", account: "kocok-keeper", password },
    legacy: true,
    castBin: FAKE_CAST,
  });
  const hash = await signer.sendDraw(7n, "https://rpc1testnet.qie.digital", 14n);
  assert.equal(hash, "0x" + "ab".repeat(32));

  const seen = JSON.parse(readFileSync(report, "utf8")) as { argv: string[]; env: string; fd3: string };
  assert.equal(seen.fd3, password);
  assert.ok(!seen.argv.join(" ").includes(password), "password tidak ada di argv");
  assert.ok(!seen.env.includes(password), "password tidak ada di env");
  assert.deepEqual(seen.argv.slice(0, 4), ["send", KOCOK, "draw(uint256)", "7"], "tujuan dan fungsi terkunci");
  assert.ok(seen.argv.includes("--legacy"));
  const passwordFile = seen.argv[seen.argv.indexOf("--password-file") + 1]!;
  assert.match(passwordFile, /^\/dev\/shm\/kocok-keeper-\d+-[^/]+\/[0-9a-f]{32}$/, "password lewat file sementara di /dev/shm (opsi A)");
  assert.ok(!existsSync(passwordFile), "file password dihapus begitu cast selesai");

  createLogger("tes").error(`cast gagal dengan ${password}`);
  assert.ok(!lines.join("\n").includes(password), "password otomatis disamarkan di log");

  assert.equal(await signer.address(), "0x00000000000000000000000000000000000000aa");
});

test("mode unlocked ditolak di luar anvil, nama akun aneh ditolak", () => {
  const from = "0x00000000000000000000000000000000000000aa" as const;
  assert.throws(
    () => createSigner({ kocok: KOCOK, chainId: 1983, mode: { kind: "unlocked", from }, legacy: false }),
    /anvil/,
  );
  assert.throws(
    () =>
      createSigner({
        kocok: KOCOK,
        chainId: 1983,
        mode: { kind: "keystore", account: "../../etc/passwd", password: "x" },
        legacy: false,
      }),
    /tidak valid/,
  );
});

test("jeda coba lagi makin panjang: 0, 2, 4, ... paling lama 64 blok", () => {
  assert.deepEqual([1, 2, 3, 4, 7, 10].map(backoffBlocks), [0n, 2n, 4n, 8n, 64n, 64n]);
});

test("draw yang terus revert dicoba lagi dengan jeda, dan grupnya tercatat macet di log", async () => {
  let block = 100n;
  const g = group(1n, Status.Active, 1000n);
  const client = {
    getBlock: async () => ({ number: block, timestamp: 2000n }),
    readContract: async ({ functionName }: { functionName: string }) => {
      if (functionName === "groupCount") return 1n;
      return [g.creator, 5, 1, 5, 100, Status.Active, 1n, 1n, 800n, 1000n, 0n];
    },
    simulateContract: async () => ({}),
    getGasPrice: async () => 1n,
    waitForTransactionReceipt: async () => ({ status: "reverted", blockNumber: block }),
    getTransactionReceipt: async () => ({ status: "reverted" }),
    getBalance: async () => 10n ** 18n,
  };
  const sends: bigint[] = [];
  const lines: string[] = [];
  setLogSink((l) => lines.push(l));
  const opts = {
    net: { kocok: KOCOK } as never,
    chain: { client, health: () => [], preferredUrls: () => ["http://127.0.0.1:1"] } as never,
    signer: { address: async () => KOCOK, sendDraw: async (id: bigint) => (sends.push(id), `0x${"11".repeat(32)}` as const) },
    keeper: KOCOK,
    log: createLogger("keeper"),
    maxGasPriceWei: 10n ** 9n,
    minBalanceWei: 0n,
    rateLimit: new RateLimit(100, 60 * 60_000),
    receiptTimeoutMs: 10,
  };
  const state = newKeeperState();

  await tick(opts, state); // percobaan 1 revert
  await tick(opts, state); // jeda 0: percobaan 2 revert
  assert.equal(sends.length, 2);
  await tick(opts, state); // percobaan berikutnya baru boleh di blok 102
  assert.equal(sends.length, 2, "masih dalam jeda 2 blok");
  block = 102n;
  await tick(opts, state);
  assert.equal(sends.length, 3);
  assert.deepEqual(stuckGroups(state).map((s) => [s.groupId, s.attempts]), [[1n, 3]]);
  assert.ok(lines.some((l) => l.includes("grup dengan draw macet")));
});

test("penanda tangan hanya punya alamat dan draw, tidak ada fungsi transfer token", () => {
  const signer = createSigner({
    kocok: KOCOK,
    chainId: 1983,
    mode: { kind: "keystore", account: "kocok-keeper", password: "x" },
    legacy: false,
  });
  assert.deepEqual(Object.keys(signer).sort(), ["address", "sendDraw"]);
});

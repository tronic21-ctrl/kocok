import { after, test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decide, RateLimit } from "../src/keeper/decide.ts";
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

test("password keystore dikirim lewat fd 3, tidak lewat argv, env, atau log", async () => {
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
  assert.match(seen.argv[seen.argv.indexOf("--password-file") + 1]!, /^\/dev\/fd\/\d+$/, "password lewat pipe, bukan file");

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

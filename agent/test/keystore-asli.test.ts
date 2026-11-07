// Tes dengan cast asli dan keystore buatan tes ini sendiri (kunci acak, password palsu, folder sementara).
// Tujuannya supaya cast tiruan tidak menipu lagi: cast 1.7.1 menolak pipe sebagai password file.
// Keystore asli milik Riko tidak pernah disentuh.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { chmodSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getAddress, parseEther, type Address } from "viem";
import { kocokAbi } from "../src/abi.ts";
import { createChain } from "../src/chain.ts";
import { loadConfig } from "../src/config.ts";
import { RateLimit } from "../src/keeper/decide.ts";
import { newKeeperState, tick } from "../src/keeper/keeper.ts";
import { cleanupSecretFiles, createSigner, explainKeystoreError, SECRET_BASE, SECRET_PREFIX } from "../src/keeper/signer.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { contributeAll, createFullGroup, PERIOD, REVEAL, revealAll, startAnvil, warp, type Anvil } from "./helpers/anvil.ts";

const PASSWORD = "password-palsu-khusus-tes";
const AGENT_DIR = fileURLToPath(new URL("../", import.meta.url));
let anvil: Anvil;
let dir: string;
let keystorePath: string;
let testAddress: Address;

const leftovers = (pid = process.pid) => {
  const dirs = readdirSync(SECRET_BASE).filter((n) => n.startsWith(`${SECRET_PREFIX}${pid}-`));
  const files = dirs.flatMap((d) => readdirSync(join(SECRET_BASE, d)));
  return { dirs, files };
};

before(async () => {
  setLogSink(() => {});
  anvil = await startAnvil();
  dir = mkdtempSync(join(tmpdir(), "kocok-keystore-tes-"));
  const out = execFileSync("cast", ["wallet", "new", dir, "tes", "--unsafe-password", PASSWORD], { encoding: "utf8" });
  testAddress = getAddress(/0x[0-9a-fA-F]{40}/.exec(out)![0]);
  keystorePath = join(dir, "tes");
  // modal gas untuk keeper tes dari akun bawaan anvil
  const hash = await anvil.wallet.sendTransaction({
    account: anvil.accounts[0]!,
    chain: anvil.wallet.chain,
    to: testAddress,
    value: parseEther("10"),
  });
  await anvil.pub.waitForTransactionReceipt({ hash });
});

after(() => {
  anvil?.stop();
  rmSync(dir, { recursive: true, force: true });
});

const signerWith = (password: string) =>
  createSigner({
    kocok: anvil.kocok,
    chainId: 31_337,
    mode: { kind: "keystore", account: "tes", password, keystorePath },
    legacy: false,
  });

test("cast asli membuka keystore tes lewat file password di /dev/shm, dan file langsung terhapus", async () => {
  assert.equal(await signerWith(PASSWORD).address(), testAddress);
  assert.deepEqual(leftovers().files, [], "file password sudah dihapus setelah cast selesai");
});

test("password salah: ditolak dengan pesan yang jelas, tanpa file tertinggal", async () => {
  await assert.rejects(signerWith("password-yang-salah").address(), (err: Error) => {
    assert.match(explainKeystoreError("tes", err), /password salah/);
    return true;
  });
  assert.deepEqual(leftovers().files, []);
});

test("draw sungguhan di anvil ditandatangani keystore tes oleh cast asli", async () => {
  const net = loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: anvil.url });
  const { id, members } = await createFullGroup(anvil, 3, { feeBps: 100 });
  const round = await contributeAll(anvil, id, members);
  await warp(anvil, PERIOD + 1);
  await revealAll(anvil, id, round, members);
  await warp(anvil, REVEAL + 1);

  const drawn = await tick(
    {
      net,
      chain: createChain(net),
      signer: signerWith(PASSWORD),
      keeper: testAddress,
      log: createLogger("keeper"),
      maxGasPriceWei: 100_000_000_000n,
      minBalanceWei: 0n,
      rateLimit: new RateLimit(10, 60 * 60_000),
      receiptTimeoutMs: 30_000,
    },
    newKeeperState(),
  );
  assert.equal(drawn, 1);
  const [, , newRound] = await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "getGroup", args: [id] });
  assert.equal(newRound, 2);

  const feeBalance = await anvil.pub.readContract({
    address: anvil.token,
    abi: [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] }],
    functionName: "balanceOf",
    args: [testAddress],
  });
  assert.ok(feeBalance > 0n, "fee draw masuk ke alamat keystore tes, jadi transaksi memang ditandatangani kunci itu");

  assert.deepEqual(leftovers().files, []);
  cleanupSecretFiles();
  assert.deepEqual(leftovers(), { dirs: [], files: [] }, "tidak ada yang tertinggal di /dev/shm");
});

test("SIGINT saat cast masih berjalan: folder password di /dev/shm ikut terhapus", async () => {
  const slow = fileURLToPath(new URL("./helpers/fake-cast-lambat.mjs", import.meta.url));
  chmodSync(slow, 0o755);
  const child = spawn(process.execPath, ["test/helpers/signer-child.ts", slow], { cwd: AGENT_DIR, stdio: "ignore" });
  const pid = child.pid!;
  const exited = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));

  let seen = false;
  for (let i = 0; i < 100 && !seen; i++) {
    await new Promise((r) => setTimeout(r, 100));
    seen = leftovers(pid).files.length === 1;
  }
  assert.ok(seen, "file password ada selama cast berjalan");

  child.kill("SIGINT");
  assert.equal(await exited, 130);
  assert.deepEqual(leftovers(pid), { dirs: [], files: [] }, "folder dan file password terhapus setelah SIGINT");
});

test("keeper berhenti dengan pesan jelas dan kode keluar 1, tanpa stack trace", () => {
  let status = 0;
  let stderr = "";
  try {
    execFileSync(
      process.execPath,
      [
        "src/keeper/main.ts",
        "--network",
        "anvil",
        "--kocok",
        "0x0000000000000000000000000000000000000001",
        "--rpc",
        "http://127.0.0.1:1",
        "--unlocked-from",
        "0x0000000000000000000000000000000000000002",
      ],
      { cwd: AGENT_DIR, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" },
    );
  } catch (err) {
    status = (err as { status: number }).status;
    stderr = (err as { stderr: string }).stderr;
  }
  assert.equal(status, 1);
  assert.match(stderr, /^Keeper berhenti: RPC tidak bisa dihubungi/m);
  assert.doesNotMatch(stderr, /^\s+at /m, "tidak ada stack trace");
});

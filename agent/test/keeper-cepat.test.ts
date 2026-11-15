// Keeper blok pertama tanpa anvil: argumen cast, nonce berurutan, dan pemantau blok yang hanya aktif menjelang batas.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RateLimit } from "../src/keeper/decide.ts";
import { nearestDeadline, newKeeperState, tick, watchBlocks, WATCH_SECONDS, type KeeperOptions } from "../src/keeper/keeper.ts";
import { createSigner, type DrawExtras } from "../src/keeper/signer.ts";
import { Status } from "../src/kocok.ts";
import { createLogger, setLogSink } from "../src/log.ts";

const KOCOK = "0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A" as const;
const KEEPER = "0x1dF1322324d355F8AeFE588ffB659EcD57b57134" as const;
const FAKE_CAST = fileURLToPath(new URL("./helpers/fake-cast.mjs", import.meta.url));
chmodSync(FAKE_CAST, 0o755);
const workDir = mkdtempSync(join(tmpdir(), "kocok-keeper-cepat-"));
after(() => rmSync(workDir, { recursive: true, force: true }));
setLogSink(() => {});

async function castArgs(legacy: boolean, extras?: DrawExtras): Promise<string[]> {
  const report = join(workDir, `r-${Math.random()}.json`);
  process.env.FAKE_CAST_REPORT = report;
  const signer = createSigner({ kocok: KOCOK, chainId: 1990, mode: { kind: "keystore", account: "kocok-keeper", password: "x" }, legacy, castBin: FAKE_CAST });
  await signer.sendDraw(4n, "https://rpc1mainnet.qie.digital", 2_250_000_000n, extras);
  delete process.env.FAKE_CAST_REPORT;
  return (JSON.parse(readFileSync(report, "utf8")) as { argv: string[] }).argv;
}

const after_ = (argv: string[], flag: string) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);

test("nonce dan gas limit dari keeper diteruskan ke cast, jadi cast tidak perlu menanyakannya ke RPC", async () => {
  const argv = await castArgs(false, { nonce: 7, gasLimit: 260_000n });
  assert.deepEqual(argv.slice(0, 4), ["send", KOCOK, "draw(uint256)", "4"], "tujuan dan fungsi tetap terkunci");
  assert.equal(after_(argv, "--nonce"), "7");
  assert.equal(after_(argv, "--gas-limit"), "260000");
  assert.equal(after_(argv, "--priority-gas-price"), "2250000000", "EIP-1559: priority diisi supaya cast tidak memanggil eth_feeHistory");

  const legacy = await castArgs(true, { nonce: 7, gasLimit: 260_000n });
  assert.ok(legacy.includes("--legacy") && !legacy.includes("--priority-gas-price"));

  const tanpa = await castArgs(false);
  assert.ok(!tanpa.includes("--nonce") && !tanpa.includes("--gas-limit") && !tanpa.includes("--priority-gas-price"), "tanpa nilai: perilaku lama");
});

test("nonce dan gas limit yang tidak masuk akal ditolak sebelum cast dipanggil", async () => {
  const signer = createSigner({ kocok: KOCOK, chainId: 1990, mode: { kind: "keystore", account: "kocok-keeper", password: "x" }, legacy: false, castBin: FAKE_CAST });
  await assert.rejects(() => signer.sendDraw(4n, "https://x", 1n, { nonce: -1 }), /nonce/);
  await assert.rejects(() => signer.sendDraw(4n, "https://x", 1n, { nonce: 1.5 }), /nonce/);
  await assert.rejects(() => signer.sendDraw(4n, "https://x", 1n, { gasLimit: 0n }), /gas limit/);
  await assert.rejects(() => signer.sendDraw(4n, "https://x", 1n, { gasLimit: 31_000_000n }), /gas limit/);
});

// ---------- dunia tiruan ----------

interface FakeGroup {
  status: number;
  round: number;
  revealDeadline: bigint;
}

function fakeWorld(groups: Map<bigint, FakeGroup>, opts: { sendFailsFor?: bigint } = {}) {
  const w = { block: 100n, now: 1_000n, getBlockCalls: 0, nonceCalls: 0, sends: [] as { id: bigint; extras: DrawExtras | undefined }[] };
  const client = {
    getBlock: async () => (w.getBlockCalls++, { number: w.block, timestamp: w.now }),
    readContract: async ({ functionName, args }: { functionName: string; args?: readonly bigint[] }) => {
      if (functionName === "groupCount") return BigInt(groups.size);
      const g = groups.get(args![0]!)!;
      return [KOCOK, 3, g.round, 3, 100, g.status, 1n, 1n, g.revealDeadline - 100n, g.revealDeadline, 0n];
    },
    simulateContract: async ({ args }: { args: readonly bigint[] }) => {
      const g = groups.get(args[0]!)!;
      if (g.status !== Status.Active || w.now <= g.revealDeadline) throw new Error("revert TooEarly");
      return {};
    },
    estimateContractGas: async () => 200_000n,
    getTransactionCount: async () => (w.nonceCalls++, 5),
    getGasPrice: async () => 1_125_000_000n,
    waitForTransactionReceipt: async () => ({ status: "success", blockNumber: w.block }),
    getTransactionReceipt: async () => ({ status: "success", blockNumber: w.block }),
    getBalance: async () => 10n ** 18n,
  };
  const options: KeeperOptions = {
    net: { kocok: KOCOK, pollMs: 4_000 } as never,
    chain: { client, health: () => [], preferredUrls: () => ["http://127.0.0.1:1"] } as never,
    signer: {
      address: async () => KEEPER,
      sendDraw: async (id, _url, _price, extras) => {
        w.sends.push({ id, extras });
        if (id === opts.sendFailsFor) throw new Error("cast gagal");
        const g = groups.get(id)!;
        g.round++;
        g.revealDeadline = w.now + 5_400n;
        return `0x${id.toString(16).padStart(64, "0")}`;
      },
    },
    keeper: KEEPER,
    log: createLogger("keeper-tes"),
    maxGasPriceWei: 10_000_000_000n,
    minBalanceWei: 0n,
    rateLimit: new RateLimit(30, 60 * 60_000),
    receiptTimeoutMs: 10,
    fastPollMs: 1,
  };
  return { w, options };
}

test("dua grup jatuh tempo di putaran yang sama: nonce 5 lalu 6, gas limit 30% di atas perkiraan", async () => {
  const groups = new Map<bigint, FakeGroup>([
    [1n, { status: Status.Active, round: 1, revealDeadline: 900n }],
    [2n, { status: Status.Active, round: 1, revealDeadline: 950n }],
  ]);
  const { w, options } = fakeWorld(groups);
  assert.equal(await tick(options, newKeeperState()), 2);
  assert.deepEqual(w.sends.map((s) => [s.id, s.extras?.nonce, s.extras?.gasLimit]), [
    [1n, 5, 260_000n],
    [2n, 6, 260_000n],
  ]);
  assert.equal(w.nonceCalls, 1, "nonce hanya ditanyakan sekali per putaran");
});

test("kalau kiriman pertama gagal, nonce berikutnya diambil ulang dari RPC, bukan ditebak", async () => {
  const groups = new Map<bigint, FakeGroup>([
    [1n, { status: Status.Active, round: 1, revealDeadline: 900n }],
    [2n, { status: Status.Active, round: 1, revealDeadline: 950n }],
  ]);
  const { w, options } = fakeWorld(groups, { sendFailsFor: 1n });
  await tick(options, newKeeperState());
  assert.equal(w.nonceCalls, 2);
  assert.deepEqual(w.sends.map((s) => s.extras?.nonce), [5, 5]);
});

test("RPC tanpa estimateGas atau nonce: draw tetap dikirim, cast yang mengambil nilainya", async () => {
  const groups = new Map<bigint, FakeGroup>([[1n, { status: Status.Active, round: 1, revealDeadline: 900n }]]);
  const { w, options } = fakeWorld(groups);
  const client = (options.chain as unknown as { client: Record<string, unknown> }).client;
  client.estimateContractGas = async () => {
    throw new Error("method not found");
  };
  client.getTransactionCount = async () => {
    throw new Error("timeout");
  };
  assert.equal(await tick(options, newKeeperState()), 1);
  assert.deepEqual(w.sends[0]!.extras, { nonce: undefined, gasLimit: undefined });
});

test("pemantau blok diam kalau batas masih jauh, dan menembak di blok pertama yang melewati batas", async () => {
  const groups = new Map<bigint, FakeGroup>([[1n, { status: Status.Active, round: 1, revealDeadline: 1_000n + WATCH_SECONDS + 100n }]]);
  const { w, options } = fakeWorld(groups);
  const state = newKeeperState();
  await tick(options, state); // mengisi cache dan blok terakhir
  assert.equal(nearestDeadline(state), 1_000n + WATCH_SECONDS + 100n);

  // batas masih 160 detik lagi: tidak ada pembacaan blok tambahan
  const before = w.getBlockCalls;
  await watchBlocks(options, state, 20, () => false, async () => {});
  assert.equal(w.getBlockCalls, before, "di luar jendela pantau tidak ada panggilan RPC tambahan");

  // masuk jendela pantau: blok baru tiap pembacaan, 4 detik per blok
  w.now = 1_000n + 100n + 10n; // batas tinggal 50 detik
  w.block++;
  await tick(options, state);
  let reads = 0;
  const wait = async () => {
    reads++;
    w.block++;
    w.now += 4n;
  };
  const drawn = await watchBlocks(options, state, 60_000, () => w.sends.length > 0, wait);
  assert.equal(drawn, 1);
  const deadline = 1_000n + WATCH_SECONDS + 100n;
  assert.ok(w.now > deadline && w.now - 4n <= deadline, "draw dikirim di blok pertama dengan timestamp > batas");
  assert.ok(reads <= 15, `jumlah baca blok selama 50 detik: ${reads}`);
});

test("grup yang batasnya sudah lama lewat tidak membuat pemantau aktif terus (diurus putaran biasa)", async () => {
  const groups = new Map<bigint, FakeGroup>([[1n, { status: Status.Active, round: 1, revealDeadline: 900n }]]);
  const { w, options } = fakeWorld(groups);
  options.maxGasPriceWei = 1n; // draw ditahan batas gas, jadi grup tetap jatuh tempo
  const state = newKeeperState();
  await tick(options, state);
  assert.equal(nearestDeadline(state), undefined);
  const before = w.getBlockCalls;
  await watchBlocks(options, state, 20, () => false, async () => {});
  assert.equal(w.getBlockCalls, before);
});

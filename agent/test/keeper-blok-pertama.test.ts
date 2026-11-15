// Keeper menembak di blok pertama (Lapisan 4). Anvil diubah ke mode blok berkala (seperti QIE, bukan blok per
// transaksi), lalu keeper sungguhan (cast send --unlocked) dibiarkan berjalan melewati batas buka amplop.
// Syarat: draw masuk di blok batas (blok pertama dengan timestamp > revealDeadline) atau satu blok sesudahnya.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { parseEventLogs } from "viem";
import { kocokAbi } from "../src/abi.ts";
import { createChain } from "../src/chain.ts";
import { loadConfig } from "../src/config.ts";
import { RateLimit } from "../src/keeper/decide.ts";
import { newKeeperState, runKeeper, WATCH_SECONDS, type KeeperOptions } from "../src/keeper/keeper.ts";
import { createSigner } from "../src/keeper/signer.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { contributeAll, createFullGroup, PERIOD, revealAll, startAnvil, warp, type Anvil } from "./helpers/anvil.ts";

// QIE: 3,5 sampai 4,5 detik per blok. Di sini 3 detik, sedikit lebih ketat dari QIE.
const BLOCK_SECONDS = 3;

let anvil: Anvil;
const lines: string[] = [];

before(async () => {
  anvil = await startAnvil();
  setLogSink((l) => lines.push(l));
});

after(() => anvil?.stop());

async function rpc(method: string, params: unknown[] = []) {
  return anvil.pub.request({ method: method as never, params: params as never });
}

test("menjelang batas keeper memantau setiap blok, dan draw masuk di blok batas atau batas+1", { timeout: 120_000 }, async () => {
  const { id, members } = await createFullGroup(anvil, 3, { feeBps: 100 });
  const round = await contributeAll(anvil, id, members);
  await warp(anvil, PERIOD + 1);
  await revealAll(anvil, id, round, members);
  const g = await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "getGroup", args: [id] });
  const deadline = g[9];

  // batas tinggal sekitar 12 detik waktu chain, di dalam jendela pantau
  const now = (await anvil.pub.getBlock()).timestamp;
  await warp(anvil, Number(deadline - now) - 12);
  await rpc("evm_setAutomine", [false]);
  await rpc("evm_setIntervalMining", [BLOCK_SECONDS]);
  const startBlock = await anvil.pub.getBlockNumber({ cacheTime: 0 });

  // pollMs besar: putaran biasa hanya sekali di awal, jadi yang menembak draw pasti pemantau blok
  const base = loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: anvil.url });
  const net = { ...base, pollMs: 60_000 };
  const chain = createChain(base); // client tetap memakai jeda baca anvil (500 ms) untuk menunggu receipt
  const keeper = anvil.accounts[9]!;
  const opts: KeeperOptions = {
    net,
    chain,
    signer: createSigner({ kocok: net.kocok, chainId: net.chainId, mode: { kind: "unlocked", from: keeper }, legacy: false }),
    keeper,
    log: createLogger("keeper"),
    maxGasPriceWei: 100_000_000_000n,
    minBalanceWei: 0n,
    rateLimit: new RateLimit(10, 60 * 60_000),
    receiptTimeoutMs: 30_000,
  };
  const state = newKeeperState();

  let drawn = false;
  let ticks = 0;
  const started = Date.now();
  let drawSeenAt = 0;
  const loop = runKeeper(opts, state, {
    stop: () => drawn || Date.now() - started > 90_000,
    onTick: () => ticks++,
  });
  // berhenti begitu ronde grup berganti
  while (!drawn && Date.now() - started < 90_000) {
    await new Promise((r) => setTimeout(r, 500));
    const now = await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "getGroup", args: [id] });
    drawn = now[2] !== round;
    if (drawn) drawSeenAt = Date.now();
  }
  await loop;
  await rpc("evm_setIntervalMining", [0]);
  await rpc("evm_setAutomine", [true]);
  assert.ok(drawn, "draw tidak terjadi dalam 90 detik");
  assert.ok(ticks >= 1);
  // draw dikirim tepat sekali, dan oleh pemantau blok (baris "blok pertama lewat batas" muncul tepat sebelumnya)
  const sentAt = lines.findIndex((l) => l.includes('"draw dikirim"'));
  assert.equal(lines.filter((l) => l.includes('"draw dikirim"')).length, 1);
  assert.ok(sentAt > 0 && lines[sentAt - 1]!.includes("blok pertama lewat batas"), "draw dikirim oleh pemantau blok, bukan putaran biasa");

  // blok batas = blok pertama dengan timestamp > revealDeadline
  const latest = await anvil.pub.getBlockNumber({ cacheTime: 0 });
  let batas: bigint | undefined;
  let drawBlock: bigint | undefined;
  for (let n = startBlock; n <= latest; n++) {
    const block = await anvil.pub.getBlock({ blockNumber: n, includeTransactions: false });
    if (batas === undefined && block.timestamp > deadline) batas = n;
    if (drawBlock === undefined) {
      const logs = await anvil.pub.getLogs({ address: anvil.kocok, fromBlock: n, toBlock: n });
      if (parseEventLogs({ abi: kocokAbi, logs, eventName: "Drawn" }).length > 0) drawBlock = n;
    }
  }
  assert.ok(batas !== undefined && drawBlock !== undefined);
  const late = drawBlock - batas;
  assert.ok(late === 0n || late === 1n, `draw di blok ${drawBlock}, blok batas ${batas} (terlambat ${late} blok)`);

  // jumlah panggilan RPC selama pemantauan, untuk laporan biaya RPC
  const calls = chain.health().reduce((a, h) => a + h.ok + h.fail, 0);
  const seconds = (drawSeenAt - started) / 1000;
  process.stdout.write(
    `# blok batas ${batas}, draw di blok ${drawBlock} (+${late}), ${calls} panggilan RPC keeper dalam ${seconds.toFixed(1)} detik, ` +
      `jendela pantau ${WATCH_SECONDS} detik\n`,
  );
});

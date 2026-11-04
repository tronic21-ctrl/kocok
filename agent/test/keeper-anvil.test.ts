// Keeper sungguhan (cast send --unlocked) di anvil.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { kocokAbi } from "../src/abi.ts";
import { createChain } from "../src/chain.ts";
import { loadConfig } from "../src/config.ts";
import { RateLimit } from "../src/keeper/decide.ts";
import { newKeeperState, tick, type KeeperOptions } from "../src/keeper/keeper.ts";
import { createSigner } from "../src/keeper/signer.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { contributeAll, createFullGroup, PERIOD, REVEAL, revealAll, startAnvil, warp, type Anvil } from "./helpers/anvil.ts";

let anvil: Anvil;
let opts: KeeperOptions;
const lines: string[] = [];

before(async () => {
  anvil = await startAnvil();
  setLogSink((l) => lines.push(l));
  const net = loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: anvil.url });
  const keeper = anvil.accounts[9]!;
  opts = {
    net,
    chain: createChain(net),
    signer: createSigner({ kocok: net.kocok, chainId: net.chainId, mode: { kind: "unlocked", from: keeper }, legacy: false }),
    keeper,
    log: createLogger("keeper"),
    maxGasPriceWei: 100_000_000_000n,
    minBalanceWei: 0n,
    rateLimit: new RateLimit(10, 60 * 60_000),
    receiptTimeoutMs: 30_000,
  };
});

after(() => anvil?.stop());

test("keeper menunggu sampai revealDeadline lewat, lalu draw sekali, dan tidak dobel", async () => {
  const { id, members } = await createFullGroup(anvil, 3, { feeBps: 100 });
  const state = newKeeperState();

  const round = await contributeAll(anvil, id, members);
  assert.equal(await tick(opts, state), 0, "fase setor: belum boleh draw");

  await warp(anvil, PERIOD + 1);
  await revealAll(anvil, id, round, members);
  assert.equal(await tick(opts, state), 0, "fase buka: belum boleh draw");

  await warp(anvil, REVEAL + 1);
  assert.equal(await tick(opts, state), 1, "setelah revealDeadline: draw");
  const [, , newRound] = await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "getGroup", args: [id] });
  assert.equal(newRound, 2);

  assert.equal(await tick(opts, state), 0, "putaran baru belum jatuh tempo, tidak ada draw kedua");
  assert.ok(lines.some((l) => l.includes("draw berhasil")));
});

test("satu RPC mati di depan daftar: keeper tetap membaca dan mengirim lewat RPC yang hidup", async () => {
  const net = loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: `http://127.0.0.1:1,${anvil.url}` });
  const chain = createChain(net);
  const state = newKeeperState();
  const local = { ...opts, net, chain };

  const { id, members } = await createFullGroup(anvil, 3, { feeBps: 0 });
  const round = await contributeAll(anvil, id, members);
  await warp(anvil, PERIOD + 1);
  await revealAll(anvil, id, round, members.slice(0, 1));
  await warp(anvil, REVEAL + 1);

  // grup pertama dari tes sebelumnya juga sudah lewat deadline putaran 2 karena warp, jadi bisa ada 2 draw
  const drawn = await tick(local, state);
  assert.ok(drawn >= 1);
  const [, , newRound] = await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "getGroup", args: [id] });
  assert.equal(newRound, 2);
  assert.equal(chain.preferredUrls()[0], anvil.url, "cast memakai RPC yang hidup");
});

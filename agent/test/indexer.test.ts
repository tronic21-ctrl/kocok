// Tes integrasi indexer dan API di anvil.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { kocokAbi } from "../src/abi.ts";
import { startApi } from "../src/api.ts";
import { createChain } from "../src/chain.ts";
import { loadConfig, type NetworkConfig } from "../src/config.ts";
import { openDb, type Db } from "../src/indexer/db.ts";
import { syncOnce } from "../src/indexer/indexer.ts";
import { getGroupRow, listEvents, listMembers } from "../src/indexer/queries.ts";
import { createLogger } from "../src/log.ts";
import { contributeAll, createFullGroup, PERIOD, REVEAL, revealAll, send, startAnvil, warp, type Anvil } from "./helpers/anvil.ts";

let anvil: Anvil;
let net: NetworkConfig;
let db: Db;
let api: Server;
const log = createLogger("tes");

before(async () => {
  anvil = await startAnvil();
  net = { ...loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: anvil.url }), logChunk: 3n };
  db = openDb(":memory:");
  api = await startApi({ db, port: 0, health: () => ({ ok: true }) });
});

after(() => {
  api?.close();
  anvil?.stop();
});

test("indexer memotret grup, anggota, dan event, sama dengan status on-chain", async () => {
  const chain = createChain(net);
  const { id, members } = await createFullGroup(anvil, 3);

  await syncOnce(chain.client, net, db, log);
  let group = getGroupRow(db, Number(id))!;
  assert.equal(group.status, 2, "Active");
  assert.equal(group.period, PERIOD, "period dari event GroupCreated");
  assert.equal(group.revealWindow, REVEAL);
  assert.equal(listMembers(db, Number(id)).length, 3);

  // putaran 1: semua menyetor, anggota pertama tidak membuka amplop
  const round = await contributeAll(anvil, id, members);
  await warp(anvil, PERIOD + 1);
  await revealAll(anvil, id, round, members.slice(1));
  await warp(anvil, REVEAL + 1);
  await send(anvil, anvil.accounts[9]!, anvil.kocok, kocokAbi, "draw", [id]);

  const result = await syncOnce(chain.client, net, db, log);
  assert.ok(result && result.newEvents > 0);
  group = getGroupRow(db, Number(id))!;
  assert.equal(group.round, 2);

  for (const row of listMembers(db, Number(id))) {
    const onChain = await anvil.pub.readContract({
      address: anvil.kocok,
      abi: kocokAbi,
      functionName: "getMember",
      args: [id, row.address as `0x${string}`],
    });
    assert.equal(row.won, onChain.won);
    assert.equal(row.collateral, onChain.collateral.toString());
    assert.equal(row.withheld, onChain.withheld.toString());
    assert.equal(row.claimable, onChain.claimable.toString());
    assert.equal(row.debt, onChain.debt.toString());
    assert.equal(row.credit, onChain.credit.toString());
    assert.equal(row.deferredRound, onChain.deferredRound);
  }
  const winners = listMembers(db, Number(id)).filter((m) => m.won);
  assert.equal(winners.length, 1);
  assert.notEqual(winners[0]!.address, members[0], "yang tidak membuka amplop tidak ikut undian");

  const names = listEvents(db, Number(id)).map((e) => e.name);
  for (const n of ["GroupCreated", "Joined", "GroupStarted", "Contributed", "Revealed", "Drawn", "NextRound"]) {
    assert.ok(names.includes(n), `event ${n} tercatat`);
  }

  const again = await syncOnce(chain.client, net, db, log);
  assert.equal(again?.newEvents, 0, "pindai ulang tidak menggandakan event");
});

test("API hanya GET, tidak membocorkan kontak, dan 404 untuk grup yang tidak ada", async () => {
  db.prepare("INSERT INTO contacts (address, chat_id, linked_at) VALUES (?, ?, ?)").run(
    anvil.accounts[1]!,
    "chat-rahasia-123",
    1,
  );
  const base = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;

  const members = await fetch(`${base}/groups/1/members`);
  assert.equal(members.status, 200);
  const text = await members.text();
  assert.equal((JSON.parse(text) as unknown[]).length, 3);
  assert.ok(!text.includes("chat-rahasia-123"));

  assert.equal((await fetch(`${base}/groups/99`)).status, 404);
  assert.equal((await fetch(`${base}/groups`, { method: "POST" })).status, 405);
  assert.deepEqual(await (await fetch(`${base}/health`)).json(), { ok: true });
});

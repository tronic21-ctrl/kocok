// Temuan 2 uji C1 testnet: urutan pesan Telegram sesudah kocok terbalik, dua kali. Yang datang lebih dulu pengingat
// setor atau pesan antre, potongan paling akhir. Sebabnya: indexer memotret keadaan grup di blok terbaru, tapi event
// baru dibaca sampai latest - confirmations. Sesudah kocok, putaran baru (pengingat setor, antre) sudah terlihat
// beberapa blok sebelum event DueCovered (potongan) masuk. Sekarang keadaan dipotret di blok yang sama dengan event,
// dan pesan satu grup dikirim berurutan: potongan, ucapan selamat, antre, denda, lalu pengingat setor dan buka.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { kocokAbi } from "../src/abi.ts";
import { createChain } from "../src/chain.ts";
import { loadConfig, type NetworkConfig } from "../src/config.ts";
import { openDb } from "../src/indexer/db.ts";
import { syncOnce } from "../src/indexer/indexer.ts";
import { getGroupRow, listEvents, listMembers, type EventRow, type GroupRow, type MemberRow } from "../src/indexer/queries.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { pesanGrup } from "../src/pengingat/jadwal.ts";
import { sendDueReminders, type Channel } from "../src/pengingat/kirim.ts";
import { contributeAll, createFullGroup, PERIOD, REVEAL, revealAll, send, startAnvil, warp, type Anvil } from "./helpers/anvil.ts";

const T0 = 1_800_000_000;
// uji C1 putaran 3, awal fase setor: Uji 2 (0xD) baru masuk antrean di kocok putaran 2 dan belum setor
const g: GroupRow = {
  id: 2, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
};
const d: MemberRow = {
  groupId: 2, address: "0xD", position: 1, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 0,
  revealedRound: 0, deferredRound: 2, missCount: 2, collateral: "0", withheld: "0", claimable: "0", debt: "100000000",
  credit: "0", updatedBlock: 1,
};
const potong: EventRow = {
  tx: "0x1", logIndex: 0, block: 10, name: "DueCovered", groupId: 2,
  args: { groupId: "2", round: 2, member: "0xD", fromWithheld: "0", fromCollateral: "0" },
};

test("pesan satu grup sesudah kocok berurutan: potongan, antre, lalu pengingat setor", () => {
  const kinds = pesanGrup(g, [d], [potong], T0 + 10).map((r) => r.kind);
  assert.deepEqual(kinds, ["potong", "antre", "setor"]);
});

test("ucapan selamat sebelum antre, dan denda sesudah ucapan selamat", () => {
  const menang: MemberRow = { ...d, address: "0xK", position: 0, won: true, wonRound: 2, deferredRound: 0, debt: "0", claimable: "198000000", lastPaidRound: 2 };
  const kinds = pesanGrup(g, [menang, d], [potong], T0 + 10).map((r) => r.kind);
  assert.deepEqual(kinds, ["potong", "menang", "antre", "setor", "setor"]);
});

let anvil: Anvil;
before(async () => {
  anvil = await startAnvil();
  setLogSink(() => {});
});
after(() => anvil?.stop());

test("indexer dengan konfirmasi: putaran baru dan potongannya terlihat di sinkron yang sama", async () => {
  const net: NetworkConfig = { ...loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: anvil.url }), confirmations: 2n };
  const chain = createChain(net);
  const db = openDb(":memory:");
  const log = createLogger("tes");
  const { id, members } = await createFullGroup(anvil, 3);
  const [, tidakSetor, x] = members as [`0x${string}`, `0x${string}`, `0x${string}`];

  // putaran 1: anggota kedua tidak setor, setorannya diambil dari jaminan saat kocok
  await contributeAll(anvil, id, [members[0]!, x]);
  await warp(anvil, PERIOD + 1);
  await revealAll(anvil, id, 1, [members[0]!, x]);
  await warp(anvil, REVEAL + 1);
  await send(anvil, anvil.accounts[9]!, anvil.kocok, kocokAbi, "draw", [id]);

  // blok kocok belum melewati konfirmasi: keadaan grup masih putaran 1, belum ada pengingat putaran 2
  await syncOnce(chain.client, net, db, log);
  assert.equal(getGroupRow(db, Number(id))!.round, 1, "keadaan dipotret di blok yang sama dengan event");
  assert.equal(listEvents(db, Number(id)).some((e) => e.name === "DueCovered"), false);

  // sesudah 2 blok: putaran 2 dan event DueCovered masuk bersamaan, potongan dikirim lebih dulu
  for (let i = 0; i < 2; i++) await anvil.pub.request({ method: "evm_mine" as never });
  await syncOnce(chain.client, net, db, log);
  assert.equal(getGroupRow(db, Number(id))!.round, 2);
  const outbox: { untuk: string; teks: string }[] = [];
  const channel: Channel = { name: "tes", target: (a) => a, send: async (untuk, teks) => void outbox.push({ untuk, teks }) };
  const waktu = Number(getGroupRow(db, Number(id))!.contributeDeadline) - PERIOD + 10;
  await sendDueReminders(db, channel, waktu, log);
  const untukTidakSetor = outbox.filter((o) => o.untuk.toLowerCase() === tidakSetor.toLowerCase()).map((o) => o.teks);
  assert.ok(untukTidakSetor.length >= 2, "potongan dan pengingat setor");
  assert.match(untukTidakSetor[0]!, /kamu belum setor di putaran 1, jadi setoran 100 QUSDC diambil dari jaminanmu/);
  assert.match(untukTidakSetor[1]!, /putaran 2: setoran 100 QUSDC belum masuk/);
  assert.equal(listMembers(db, Number(id)).length, 3);
});

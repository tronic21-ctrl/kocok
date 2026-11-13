// Pertanyaan Riko sesudah nomor 2: apa yang terjadi kalau layanan mati lama (di testnet pernah 2,5 jam, lebih dari
// satu putaran) lalu menyala lagi? Indexer memotret keadaan di latest - confirmations berapa pun lamanya mati, jadi
// pembacaan blok lama tidak bertambah jauh. Yang dulu hilang: potongan kocok selain kocok terakhir, dan ucapan
// selamat untuk pemenang yang sudah menarik hadiah selama layanan mati. Sekarang keduanya tetap dikirim, berurutan,
// sedangkan pengingat setor dan buka amplop yang sudah lewat waktunya tidak dikirim. Kalau RPC menolak eth_call di
// blok lama, event dan keadaan sama-sama dibaca sampai blok terbaru (jalan pengganti).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { PublicClient } from "viem";
import { kocokAbi } from "../src/abi.ts";
import { createChain } from "../src/chain.ts";
import { loadConfig, type NetworkConfig } from "../src/config.ts";
import { openDb } from "../src/indexer/db.ts";
import { syncOnce } from "../src/indexer/indexer.ts";
import { getGroupRow, listEvents, type EventRow, type GroupRow, type MemberRow } from "../src/indexer/queries.ts";
import { createLogger, setLogSink } from "../src/log.ts";
import { dueReminders, potonganNotices } from "../src/pengingat/jadwal.ts";
import { sendDueReminders, type Channel } from "../src/pengingat/kirim.ts";
import { contributeAll, createFullGroup, PERIOD, REVEAL, revealAll, send, startAnvil, warp, type Anvil } from "./helpers/anvil.ts";

const g: GroupRow = {
  id: 1, creator: "0x0", size: 3, round: 3, unwonActive: 1, feeBps: 100, coverageBps: 10_000, status: 2,
  contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
  contributeDeadline: 0, revealDeadline: 0, pot: "0", deferredCount: 1, uncoveredDebt: "0", updatedBlock: 1,
};
const m = (address: string, o: Partial<MemberRow> = {}): MemberRow => ({
  groupId: 1, address, position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 2, commitRound: 0,
  revealedRound: 0, deferredRound: 2, missCount: 2, collateral: "0", withheld: "0", claimable: "0", debt: "100000000",
  credit: "0", updatedBlock: 1, ...o,
});
const ev = (name: string, block: number, args: Record<string, unknown>): EventRow => ({
  tx: `0x${name}${block}`, logIndex: 0, block, name, groupId: 1, args: { groupId: "1", ...args },
});
// listEvents mengembalikan event terbaru lebih dulu
const potong1 = ev("DueCovered", 100, { round: 1, member: "0xB", fromWithheld: "0", fromCollateral: "100000000" });
const potong2 = ev("DueCovered", 200, { round: 2, member: "0xB", fromWithheld: "0", fromCollateral: "0" });

test("tanpa batas blok: hanya kocok terakhir (perilaku lama, supaya grup lama tidak dibanjiri saat layanan baru dipasang)", () => {
  assert.deepEqual(potonganNotices(g, [m("0xB")], [potong2, potong1]).map((r) => r.round), [2]);
});

test("sesudah layanan mati: potongan setiap kocok sejak batas blok dikirim, urut putaran, sisa jaminan hanya untuk yang terakhir", () => {
  const pesan = potonganNotices(g, [m("0xB")], [potong2, potong1], undefined, 50);
  assert.deepEqual(pesan.map((r) => r.round), [1, 2]);
  assert.match(pesan[0]!.text, /kamu belum setor di putaran 1, jadi setoran 100 QUSDC diambil dari jaminanmu\. Putaran ini dicatat\. .*saat arisan selesai\.$/);
  assert.match(pesan[1]!.text, /Sisa jaminanmu sekarang 0 QUSDC\.$/);
  assert.deepEqual(potonganNotices(g, [m("0xB")], [potong2, potong1], undefined, 150).map((r) => r.round), [2], "sebelum batas: lama");
});

test("pemenang yang sudah menarik hadiah selama layanan mati tetap diberi ucapan selamat", () => {
  const menang = m("0xA", { won: true, wonRound: 2, deferredRound: 0, debt: "0", lastPaidRound: 3, claimable: "0" });
  const events = [
    ev("Claimed", 210, { member: "0xA", amount: "198000000" }),
    ev("Drawn", 200, { round: 2, winner: "0xA", toClaim: "198000000", withheld: "0", fee: "2000000" }),
  ];
  const r = dueReminders(g, [menang], 0, undefined, undefined, events, 50).find((x) => x.kind === "menang")!;
  assert.equal(r.text, "Kocok grup #1: selamat, kamu dapat giliran putaran 2! Hadiah 198 QUSDC dari giliran ini sudah kamu tarik.");
  assert.equal(dueReminders(g, [menang], 0, undefined, undefined, events, 250).some((x) => x.kind === "menang"), false, "sebelum batas");
  assert.equal(dueReminders(g, [menang], 0).some((x) => x.kind === "menang"), false, "tanpa event: perilaku lama");
});

let anvil: Anvil;
before(async () => {
  anvil = await startAnvil();
  setLogSink(() => {});
});
after(() => anvil?.stop());

/** Satu putaran: semua kecuali `bolos` setor, yang belum menang membuka amplop, lalu kocok. Mengembalikan pemenangnya. */
async function putaran(id: bigint, members: `0x${string}`[], bolos: `0x${string}`) {
  const [, , round] = await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "getGroup", args: [id] });
  const bayar = members.filter((x) => x !== bolos);
  await contributeAll(anvil, id, bayar);
  await warp(anvil, PERIOD + 1);
  const belumMenang: `0x${string}`[] = [];
  for (const x of bayar) {
    const info = await anvil.pub.readContract({ address: anvil.kocok, abi: kocokAbi, functionName: "getMember", args: [id, x] });
    if (!info.won) belumMenang.push(x);
  }
  await revealAll(anvil, id, round, belumMenang);
  await warp(anvil, REVEAL + 1);
  await send(anvil, anvil.accounts[9]!, anvil.kocok, kocokAbi, "draw", [id]);
}

test("layanan mati dua kocok dan lebih dari 500 blok: semua potongan dan ucapan selamat terkirim berurutan", async () => {
  const net: NetworkConfig = { ...loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: anvil.url }), confirmations: 2n };
  const chain = createChain(net);
  const db = openDb(":memory:");
  const log = createLogger("tes");
  const outbox: { untuk: string; teks: string }[] = [];
  const channel: Channel = { name: "tes", target: (a) => a, send: async (untuk, teks) => void outbox.push({ untuk, teks }) };
  const waktu = async () => Number((await anvil.pub.getBlock()).timestamp);

  const { id, members } = await createFullGroup(anvil, 3);
  const bolos = members[1]!;
  for (let i = 0; i < 2; i++) await anvil.pub.request({ method: "evm_mine" as never });
  await syncOnce(chain.client, net, db, log);
  await sendDueReminders(db, channel, await waktu(), log); // layanan menyala di awal putaran 1

  // layanan mati: dua kocok, pemenang putaran 1 menarik hadiahnya, lalu 600 blok lewat
  await putaran(id, members, bolos);
  const [w1] = (await anvil.pub.getContractEvents({ address: anvil.kocok, abi: kocokAbi, eventName: "Drawn", args: { groupId: id }, fromBlock: 0n })).map((e) => e.args.winner!);
  await send(anvil, w1!, anvil.kocok, kocokAbi, "claim", [id]);
  await putaran(id, members, bolos);
  await anvil.pub.request({ method: "anvil_mine" as never, params: ["0x258"] as never });
  outbox.length = 0;

  // layanan menyala lagi
  await syncOnce(chain.client, net, db, log);
  const latest = await anvil.pub.getBlockNumber({ cacheTime: 0 });
  assert.equal(getGroupRow(db, Number(id))!.updatedBlock, Number(latest - 2n), "keadaan dipotret 2 blok di belakang ujung, bukan di blok lama");
  assert.equal(getGroupRow(db, Number(id))!.round, 3);
  await sendDueReminders(db, channel, await waktu(), log);

  const untukBolos = outbox.filter((o) => o.untuk.toLowerCase() === bolos.toLowerCase()).map((o) => o.teks);
  assert.match(untukBolos[0]!, /kamu belum setor di putaran 1, jadi setoran 100 QUSDC diambil dari jaminanmu\./);
  assert.match(untukBolos[1]!, /kamu belum setor di putaran 2, dan jaminanmu sudah habis/);
  assert.match(untukBolos[2]!, /kamu sedang antre sejak putaran 2/);
  assert.equal(untukBolos.some((t) => /putaran [12]: setoran 100 QUSDC belum masuk/.test(t)), false, "pengingat setor yang lewat waktu tidak dikirim");
  const untukW1 = outbox.filter((o) => o.untuk.toLowerCase() === w1!.toLowerCase()).map((o) => o.teks);
  assert.ok(untukW1.some((t) => /selamat, kamu dapat giliran putaran 1! Hadiah 197 QUSDC dari giliran ini sudah kamu tarik\./.test(t)));

  // dikirim sekali saja
  outbox.length = 0;
  await sendDueReminders(db, channel, await waktu(), log);
  assert.equal(outbox.length, 0);
});

test("RPC menolak eth_call di blok lama: keadaan dan event dibaca sampai blok terbaru, tetap sejalan", async () => {
  const net: NetworkConfig = { ...loadConfig({ network: "anvil", kocok: anvil.kocok, rpcUrls: anvil.url }), confirmations: 2n };
  const asli = createChain(net).client;
  // node yang membuang state lama: setiap eth_call dengan nomor blok ditolak
  const client = {
    ...asli,
    readContract: (a: Parameters<PublicClient["readContract"]>[0]) =>
      a.blockNumber !== undefined ? Promise.reject(new Error("missing trie node")) : asli.readContract(a),
  } as PublicClient;
  const db = openDb(":memory:");
  const peringatan: string[] = [];
  setLogSink((baris) => void peringatan.push(String(baris)));
  const { id, members } = await createFullGroup(anvil, 3);
  await putaran(id, members, members[1]!);
  await syncOnce(client, net, db, createLogger("tes"));
  setLogSink(() => {});
  assert.equal(getGroupRow(db, Number(id))!.round, 2, "keadaan terbaru");
  assert.ok(listEvents(db, Number(id)).some((e) => e.name === "DueCovered"), "event kocok ikut terbaca, jadi potongan tidak tertinggal");
  assert.ok(peringatan.some((p) => p.includes("blok terbaru")));
});

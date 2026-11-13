// Proses B: layanan baca. Indexer, API localhost, pengingat, bot Telegram, dan penjelas AI.
// Proses ini tidak punya kunci keeper dan tidak meng-import modul penandatangan (dijaga test/import-graph.test.ts).
//
// Testnet:  node src/layanan.ts --network testnet
// Anvil:    node src/layanan.ts --network anvil --kocok 0x... --kanal konsol
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { erc20Abi, getAddress, parseUnits } from "viem";
import { kocokAbi } from "./abi.ts";
import { startApi } from "./api.ts";
import { handleMessage } from "./bot.ts";
import { buatKunci } from "./kunci.ts";
import { cobaUlang } from "./ulang.ts";
import { chainTime, createChain } from "./chain.ts";
import { args, sleep } from "./cli.ts";
import { keeperFeeStatus, overdueDraws } from "./health.ts";
import { loadConfig } from "./config.ts";
import { aturSimbolToken } from "./format.ts";
import { getMeta, openDb } from "./indexer/db.ts";
import { aturJaringan, errorText } from "./jaringan.ts";
import { syncOnce } from "./indexer/indexer.ts";
import { listGroups } from "./indexer/queries.ts";
import { createLogger } from "./log.ts";
import { createExplainer } from "./penjelas/penjelas.ts";
import { consoleChannel, sendDueReminders, telegramChannel } from "./pengingat/kirim.ts";
import { createTelegram, readSecretFile } from "./telegram.ts";

aturJaringan();
const SECRET_DIR = join(homedir(), ".config", "kocok");

const opt = args({
  network: { type: "string", default: "testnet" },
  kocok: { type: "string" },
  token: { type: "string" }, // hanya untuk anvil
  rpc: { type: "string" },
  port: { type: "string", default: "8787" },
  db: { type: "string" },
  kanal: { type: "string" },
  keeper: { type: "string" }, // alamat publik wallet keeper, untuk memantau fee QUSDC yang menumpuk
  "batas-fee-qusdc": { type: "string", default: "50" },
  once: { type: "boolean", default: false },
});

const log = createLogger("layanan");
const net = loadConfig({ network: opt.network!, kocok: opt.kocok, token: opt.token, rpcUrls: opt.rpc ?? process.env.KOCOK_RPC_URLS });
aturSimbolToken(net.tokenSymbol);
const kanal = opt.kanal ?? (net.name === "anvil" ? "konsol" : "telegram");
if (kanal !== "telegram" && kanal !== "konsol") throw new Error("--kanal harus telegram atau konsol");

const dbPath = opt.db ?? fileURLToPath(new URL(`../data/${net.name}.sqlite`, import.meta.url));
const db = openDb(dbPath);
const chain = createChain(net);

// keeper dianggap terlambat kalau draw belum terjadi 2 menit setelah revealDeadline
const DRAW_GRACE_SECONDS = 120;
const keeperAddress = opt.keeper ? getAddress(opt.keeper) : undefined;
const feeLimit = parseUnits(opt["batas-fee-qusdc"]!, 6);

const status = {
  lastSyncAt: undefined as string | undefined,
  latestBlock: undefined as string | undefined,
  lastError: undefined as string | undefined,
  drawTerlambat: [] as ReturnType<typeof overdueDraws>,
  feeKeeper: undefined as ReturnType<typeof keeperFeeStatus> | undefined,
};
let lastFeeCheck = 0;

async function checkKeeper(chainTimestamp: number) {
  const overdue = overdueDraws(listGroups(db), chainTimestamp, DRAW_GRACE_SECONDS);
  if (overdue.length > 0 && overdue.length !== status.drawTerlambat.length) {
    log.warn("draw terlambat, periksa keeper", { grup: overdue });
  }
  status.drawTerlambat = overdue;

  if (!keeperAddress || !net.token || Date.now() - lastFeeCheck < 60_000) return;
  lastFeeCheck = Date.now();
  const balance = await chain.client.readContract({ address: net.token, abi: erc20Abi, functionName: "balanceOf", args: [keeperAddress] });
  const fee = keeperFeeStatus(keeperAddress, balance, feeLimit);
  if (fee.lewatBatas && !status.feeKeeper?.lewatBatas) {
    log.warn("fee QUSDC di wallet keeper melewati batas, pindahkan manual (lihat README)", fee);
  }
  status.feeKeeper = fee;
}

const anthropicKey = readSecretFile(join(SECRET_DIR, "anthropic_key"), log);
const explainer = createExplainer({
  db,
  log: createLogger("penjelas"),
  apiKey: anthropicKey,
  perChatPerDay: 10,
  totalPerDay: 200,
  today: () => new Date().toISOString().slice(0, 10),
  minCoverageBps: async (size) =>
    Number(await chain.client.readContract({ address: net.kocok, abi: kocokAbi, functionName: "minCoverageBps", args: [BigInt(size)] })),
});

let telegram: ReturnType<typeof createTelegram> | undefined;
if (kanal === "telegram") {
  const token = readSecretFile(join(SECRET_DIR, "telegram_token"), log);
  if (!token) throw new Error("Token bot tidak ditemukan. Ikuti langkah BotFather di README, atau pakai --kanal konsol");
  telegram = createTelegram(token);
}
const channel = telegram ? telegramChannel(db, telegram.sendMessage) : consoleChannel(createLogger("pengingat"));

const api = await startApi({
  db,
  port: Number(opt.port),
  health: () => ({
    network: net.name,
    kocok: net.kocok,
    lastIndexedBlock: getMeta(db, "lastIndexedBlock"),
    ...status,
    kanal,
    penjelasAI: anthropicKey ? "aktif" : "template saja",
    rpc: chain.health(),
  }),
});
log.info("layanan mulai", { network: net.name, kocok: net.kocok, api: `http://127.0.0.1:${opt.port}`, kanal, db: dbPath });

// kunci kirim bersama: penautan (/bukti) dan loop pengingat tidak mengirim bersamaan (temuan 8 uji testnet grup 3)
const kunci = buatKunci();

let stopping = false;
process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));

async function botLoop() {
  if (!telegram) return;
  let offset = 0;
  while (!stopping) {
    try {
      for (const update of await telegram.getUpdates(offset)) {
        offset = update.update_id + 1;
        if (!update.message) continue;
        await handleMessage(update.message, {
          db,
          now: () => Math.floor(Date.now() / 1000),
          // balasan dicoba ulang kalau jaringan putus sesaat (pesan pengguna sudah dianggap diproses)
          reply: (chat, teks) => cobaUlang(() => telegram.sendMessage(chat, teks)),
          explain: explainer.explain,
          suggest: explainer.suggest,
          appUrl: net.appUrl,
          kunci,
        }).catch((err) => log.warn("pesan bot gagal diproses", { error: errorText(err) }));
      }
    } catch (err) {
      log.warn("getUpdates gagal, dicoba lagi", { error: errorText(err) });
      await sleep(5_000);
    }
  }
}

async function mainLoop() {
  while (!stopping) {
    try {
      await syncOnce(chain.client, net, db, log);
      const now = await chainTime(chain.client);
      status.latestBlock = now.number.toString();
      status.lastSyncAt = new Date().toISOString();
      status.lastError = undefined;
      await checkKeeper(Number(now.timestamp));
      await kunci(() => sendDueReminders(db, channel, Number(now.timestamp), log, net.appUrl));
    } catch (err) {
      status.lastError = errorText(err);
      log.warn("sinkron gagal, dicoba lagi", { error: status.lastError });
    }
    if (opt.once) break;
    await sleep(net.pollMs);
  }
}

if (opt.once) {
  await mainLoop();
  stopping = true;
} else {
  await Promise.all([mainLoop(), botLoop()]);
}
api.close();
db.close();
log.info("layanan berhenti");

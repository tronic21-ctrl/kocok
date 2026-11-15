// Proses A: keeper. Satu-satunya proses yang menandatangani transaksi.
//
// Testnet (Riko yang menjalankan, password diketik di terminal):
//   node src/keeper/main.ts --network testnet --account kocok-keeper
// Sebagai service (tanpa terminal, password dari file izin 600, lihat docs/jalankan-server.md):
//   node src/keeper/main.ts --network mainnet --account kocok-keeper --password-file ~/.config/kocok/keeper_password
// Anvil (akun bawaan anvil, tanpa kunci):
//   node src/keeper/main.ts --network anvil --kocok 0x... --unlocked-from 0x...
import { getAddress, parseGwei } from "viem";
import { args, promptHidden } from "../cli.ts";
import { createChain } from "../chain.ts";
import { loadConfig } from "../config.ts";
import { aturJaringan, errorText } from "../jaringan.ts";
import { heartbeatPath, writeHeartbeat, type Heartbeat } from "../detak.ts";
import { createLogger, redact } from "../log.ts";
import { readStrictSecret } from "../rahasia.ts";
import { RateLimit } from "./decide.ts";
import { newKeeperState, runKeeper } from "./keeper.ts";
import { cleanupStaleSecretDirs, createSigner, explainKeystoreError, installSecretCleanup, type SignerMode } from "./signer.ts";

aturJaringan();
const log = createLogger("keeper");

/** Kesalahan saat mulai yang ditampilkan sebagai satu kalimat, tanpa stack trace. */
class StartError extends Error {}

async function main() {
  const opt = args({
    network: { type: "string", default: "testnet" },
    kocok: { type: "string" },
    rpc: { type: "string" },
    account: { type: "string" },
    "unlocked-from": { type: "string" },
    "password-file": { type: "string" },
    heartbeat: { type: "string" },
    "max-gas-gwei": { type: "string" },
    "max-tx-per-hour": { type: "string", default: "30" },
    "min-balance-qie": { type: "string", default: "0.01" },
    legacy: { type: "boolean", default: false },
    once: { type: "boolean", default: false },
  });

  const net = loadConfig({ network: opt.network!, kocok: opt.kocok, rpcUrls: opt.rpc ?? process.env.KOCOK_RPC_URLS });

  installSecretCleanup();
  const stale = cleanupStaleSecretDirs();
  if (stale > 0) log.warn("sisa file password dari keeper sebelumnya dihapus", { folder: stale });

  let mode: SignerMode;
  if (opt["unlocked-from"]) {
    mode = { kind: "unlocked", from: getAddress(opt["unlocked-from"]) };
  } else {
    if (!opt.account) throw new StartError("pakai --account <nama keystore>, misalnya --account kocok-keeper");
    if (opt.account === "qie-dev") throw new StartError("keeper memakai wallet khusus, bukan qie-dev");
    let password: string;
    if (opt["password-file"]) {
      // untuk service: file di ~/.config/kocok dengan izin 600; path boleh di argv, isinya tidak
      try {
        password = readStrictSecret(opt["password-file"]);
      } catch (err) {
        throw new StartError((err as Error).message);
      }
    } else {
      password = await promptHidden(`Password keystore ${opt.account}: `).catch((err: Error) => {
        throw new StartError(err.message);
      });
    }
    mode = { kind: "keystore", account: opt.account, password };
  }

  const signer = createSigner({ kocok: net.kocok, chainId: net.chainId, mode, legacy: opt.legacy! });
  const chain = createChain(net);
  const chainId = await chain.client.getChainId().catch((err: unknown) => {
    throw new StartError(`RPC tidak bisa dihubungi (${errorText(err)})`);
  });
  if (chainId !== net.chainId) throw new StartError(`RPC menjawab chain ${chainId}, seharusnya ${net.chainId}`);

  const keeper = await signer.address().catch((err: unknown) => {
    throw new StartError(mode.kind === "keystore" ? explainKeystoreError(mode.account, err) : errorText(err));
  });
  log.info("keeper mulai", { network: net.name, kocok: net.kocok, keeper, rpcUrls: net.rpcUrls });

  const options = {
    net,
    chain,
    signer,
    keeper,
    log,
    maxGasPriceWei: parseGwei(opt["max-gas-gwei"] ?? net.maxGasGwei),
    minBalanceWei: BigInt(Math.round(Number(opt["min-balance-qie"]) * 1e6)) * 10n ** 12n,
    rateLimit: new RateLimit(Number(opt["max-tx-per-hour"]), 60 * 60_000),
    // receipt yang lebih lambat dari ini diperiksa di putaran berikutnya, supaya pemantau blok tidak tertahan
    receiptTimeoutMs: 30_000,
  };
  const state = newKeeperState();

  let stopping = false;
  process.on("SIGINT", () => (stopping = true));
  process.on("SIGTERM", () => (stopping = true));

  // detak jantung untuk alarm "keeper mati" di layanan
  const hbPath = opt.heartbeat ?? heartbeatPath(net.name);
  const hb: Heartbeat = { pid: process.pid, network: net.name, keeper, at: Date.now(), lastOkAt: undefined, failStreak: 0, lastError: undefined };
  const beat = (ok: boolean, error?: string) => {
    hb.at = Date.now();
    if (ok) {
      hb.lastOkAt = hb.at;
      hb.failStreak = 0;
    } else {
      hb.failStreak++;
      hb.lastError = error;
    }
    try {
      writeHeartbeat(hbPath, hb);
    } catch (err) {
      log.warn("detak jantung gagal ditulis", { path: hbPath, error: errorText(err) });
    }
  };
  log.info("detak jantung", { path: hbPath });

  await runKeeper(options, state, { stop: () => stopping, once: opt.once!, onTick: beat });
  log.info("keeper berhenti");
}

try {
  await main();
} catch (err) {
  const message = err instanceof StartError ? err.message : errorText(err);
  process.stderr.write(redact(`Keeper berhenti: ${message}\n`));
  process.exit(1);
}

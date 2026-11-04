// Proses A: keeper. Satu-satunya proses yang menandatangani transaksi.
//
// Testnet (Riko yang menjalankan, password diketik di terminal):
//   node src/keeper/main.ts --network testnet --account kocok-keeper
// Anvil (akun bawaan anvil, tanpa kunci):
//   node src/keeper/main.ts --network anvil --kocok 0x... --unlocked-from 0x...
import { getAddress, parseGwei } from "viem";
import { args, promptHidden, sleep } from "../cli.ts";
import { createChain } from "../chain.ts";
import { loadConfig } from "../config.ts";
import { createLogger } from "../log.ts";
import { RateLimit } from "./decide.ts";
import { newKeeperState, shortError, tick } from "./keeper.ts";
import { createSigner, type SignerMode } from "./signer.ts";

const opt = args({
  network: { type: "string", default: "testnet" },
  kocok: { type: "string" },
  rpc: { type: "string" },
  account: { type: "string" },
  "unlocked-from": { type: "string" },
  "max-gas-gwei": { type: "string", default: "1" },
  "max-tx-per-hour": { type: "string", default: "30" },
  "min-balance-qie": { type: "string", default: "0.01" },
  legacy: { type: "boolean", default: false },
  once: { type: "boolean", default: false },
});

const log = createLogger("keeper");
const net = loadConfig({ network: opt.network!, kocok: opt.kocok, rpcUrls: opt.rpc ?? process.env.KOCOK_RPC_URLS });

let mode: SignerMode;
if (opt["unlocked-from"]) {
  mode = { kind: "unlocked", from: getAddress(opt["unlocked-from"]) };
} else {
  if (!opt.account) throw new Error("Pakai --account <nama keystore> (misalnya kocok-keeper)");
  if (opt.account === "qie-dev") throw new Error("Keeper memakai wallet khusus, bukan qie-dev");
  const password = await promptHidden(`Password keystore ${opt.account}: `);
  mode = { kind: "keystore", account: opt.account, password };
}

const signer = createSigner({ kocok: net.kocok, chainId: net.chainId, mode, legacy: opt.legacy! });
const chain = createChain(net);
const chainId = await chain.client.getChainId();
if (chainId !== net.chainId) throw new Error(`RPC menjawab chain ${chainId}, seharusnya ${net.chainId}`);

const keeper = await signer.address();
log.info("keeper mulai", { network: net.name, kocok: net.kocok, keeper, rpcUrls: net.rpcUrls });

const options = {
  net,
  chain,
  signer,
  keeper,
  log,
  maxGasPriceWei: parseGwei(opt["max-gas-gwei"]!),
  minBalanceWei: BigInt(Math.round(Number(opt["min-balance-qie"]) * 1e6)) * 10n ** 12n,
  rateLimit: new RateLimit(Number(opt["max-tx-per-hour"]), 60 * 60_000),
  receiptTimeoutMs: 120_000,
};
const state = newKeeperState();

let stopping = false;
process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));

while (!stopping) {
  try {
    await tick(options, state);
  } catch (err) {
    log.warn("putaran keeper gagal, dicoba lagi", { error: shortError(err), rpc: chain.health() });
  }
  if (opt.once) break;
  await sleep(net.pollMs);
}
log.info("keeper berhenti");

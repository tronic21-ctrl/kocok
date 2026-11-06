// Tes bukti review keamanan Lapisan 2 (agent). Ditulis oleh security-reviewer, bukan bagian dari tes fitur.
//
// Konvensi: setiap tes menuliskan perilaku yang AMAN. Tes yang GAGAL berarti celahnya ada.
// Tes bertanda [kontrol] adalah pemeriksaan yang diharapkan lulus (bukti tidak ada celah di titik itu).
// Tes berawalan "openRisk:" mengunci perilaku yang diterima Riko sebagai risiko terbuka (R2-4 sampai R2-8).
// Kalau celahnya nanti ditutup, tes itu akan gagal dan perlu diganti.
//
// Jalankan: cd agent && source ../scripts/dev-env.sh && node --test test/security/agent-review.test.ts
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Address } from "viem";
import { RateLimit } from "../../src/keeper/decide.ts";
import { newKeeperState, tick, type KeeperOptions } from "../../src/keeper/keeper.ts";
import { createSigner, type Signer } from "../../src/keeper/signer.ts";
import { Status } from "../../src/kocok.ts";
import { createLogger, redact, registerSecret, setLogSink } from "../../src/log.ts";
import { openDb } from "../../src/indexer/db.ts";
import { createExplainer, rejectReason, AI_LABEL } from "../../src/penjelas/penjelas.ts";
import type { NetworkConfig } from "../../src/config.ts";
import type { Chain } from "../../src/chain.ts";

const KOCOK = "0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A" as Address;
const KEEPER = "0x00000000000000000000000000000000000000aa" as Address;
const FAKE_CAST = fileURLToPath(new URL("../helpers/fake-cast.mjs", import.meta.url));
chmodSync(FAKE_CAST, 0o755);
const workDir = mkdtempSync(join(tmpdir(), "kocok-security-review-"));
after(() => rmSync(workDir, { recursive: true, force: true }));

// log tes dibuang supaya keluaran bersih
setLogSink(() => {});

// ---------- chain tiruan untuk tick() ----------

interface FakeGroup {
  id: bigint;
  status: number;
  round: number;
  revealDeadline: bigint;
  feeBps?: number;
  contribution?: bigint;
  /** getGroup untuk grup ini melempar error (RPC tersendat). */
  readFails?: boolean;
}

function fakeChain(groups: FakeGroup[], now: bigint, receipt: () => Promise<{ status: "success" | "reverted"; blockNumber: bigint }>) {
  const stats = { getGroup: 0 };
  const client = {
    getBlock: async () => ({ number: 100n, timestamp: now }),
    readContract: async ({ functionName, args }: { functionName: string; args?: readonly bigint[] }) => {
      if (functionName === "groupCount") return BigInt(groups.length);
      if (functionName === "getGroup") {
        stats.getGroup++;
        const g = groups.find((x) => x.id === args![0])!;
        if (g.readFails) throw new Error("RPC tersendat (429)");
        return [KOCOK, 5, g.round, 5, g.feeBps ?? 100, g.status, g.contribution ?? 1n, 1n, g.revealDeadline - 100n, g.revealDeadline, 0n];
      }
      throw new Error(`readContract tak terduga: ${functionName}`);
    },
    simulateContract: async ({ args }: { args: readonly bigint[] }) => {
      const g = groups.find((x) => x.id === args[0])!;
      if (g.status !== Status.Active || now <= g.revealDeadline) throw new Error("revert TooEarly/WrongStatus");
      return {};
    },
    getGasPrice: async () => 1n,
    waitForTransactionReceipt: receipt,
    getBalance: async () => 10n ** 18n,
  };
  const chain = { client, health: () => [], preferredUrls: () => ["http://127.0.0.1:1"] } as unknown as Chain;
  return { chain, stats };
}

function fakeSigner(sends: bigint[], fail = false): Signer {
  return {
    address: async () => KEEPER,
    sendDraw: async (groupId) => {
      sends.push(groupId);
      if (fail) throw new Error("cast gagal (kode 1): timeout menunggu jawaban eth_sendRawTransaction");
      return `0x${"11".repeat(32)}`;
    },
  };
}

function options(chain: Chain, signer: Signer, rateLimit = new RateLimit(30, 60 * 60_000)): KeeperOptions {
  return {
    net: { kocok: KOCOK } as NetworkConfig,
    chain,
    signer,
    keeper: KEEPER,
    log: createLogger("keeper-tes"),
    maxGasPriceWei: 10n ** 9n,
    minBalanceWei: 0n,
    rateLimit,
    receiptTimeoutMs: 10,
  };
}

// ---------- 1. signer: injeksi argumen dan kebocoran password ----------

test("[kontrol] rpcUrl dan password berisi karakter shell tidak bisa menyisipkan perintah atau argumen ke cast", async () => {
  const report = join(workDir, "inject.json");
  const marker = join(workDir, "TERTULIS");
  process.env.FAKE_CAST_REPORT = report;
  const password = `a'"; touch ${marker}; $(touch ${marker}) \`touch ${marker}\` --private-key 0x01`;
  const signer = createSigner({
    kocok: KOCOK,
    chainId: 1983,
    mode: { kind: "keystore", account: "kocok-keeper", password },
    legacy: false,
    castBin: FAKE_CAST,
  });
  const evilUrl = `https://x/$(touch ${marker}) --to 0x0000000000000000000000000000000000000bad`;
  await signer.sendDraw(3n, evilUrl, 5n);
  const seen = JSON.parse(readFileSync(report, "utf8")) as { argv: string[]; env: string; fd3: string };
  assert.ok(!existsSync(marker), "tidak ada perintah shell yang tereksekusi");
  assert.equal(seen.fd3, password, "password sampai utuh lewat pipe");
  assert.equal(seen.argv[seen.argv.indexOf("--rpc-url") + 1], evilUrl, "rpcUrl tetap satu argumen");
  assert.deepEqual(seen.argv.slice(0, 4), ["send", KOCOK, "draw(uint256)", "3"]);
  assert.ok(!seen.argv.join(" ").includes(password) && !seen.env.includes(password));
  delete process.env.FAKE_CAST_REPORT;
});

// ---------- 2. keeper: inflight yang tidak pernah kedaluwarsa ----------

test("keeper mencoba draw lagi kalau transaksi sebelumnya hilang dari mempool (receipt tidak pernah datang)", async () => {
  const groups: FakeGroup[] = [{ id: 1n, status: Status.Active, round: 1, revealDeadline: 1000n }];
  const { chain } = fakeChain(groups, 2000n, async () => {
    throw new Error("WaitForTransactionReceiptTimeoutError");
  });
  const sends: bigint[] = [];
  const opts = options(chain, fakeSigner(sends));
  const state = newKeeperState();

  await tick(opts, state); // draw dikirim, receipt tidak datang (tx dibuang node RPC)
  assert.equal(sends.length, 1);

  // satu jam kemudian status chain belum berubah: grup masih Active di putaran yang sama
  for (const v of state.inflight.values()) v.at -= 60 * 60_000;
  await tick(opts, state);
  assert.equal(sends.length, 2, "keeper seharusnya mencoba lagi setelah batas waktu, bukan diam selamanya");
});

test("keeper mencoba draw lagi setelah transaksinya revert sementara grup masih bisa di-draw", async () => {
  const groups: FakeGroup[] = [{ id: 1n, status: Status.Active, round: 1, revealDeadline: 1000n }];
  const { chain } = fakeChain(groups, 2000n, async () => ({ status: "reverted", blockNumber: 101n }));
  const sends: bigint[] = [];
  const opts = options(chain, fakeSigner(sends));
  const state = newKeeperState();
  await tick(opts, state);
  await tick(opts, state); // simulasi masih lulus, jadi draw masih terbuka
  assert.equal(sends.length, 2, "revert tidak boleh membuat grup dilewati sampai keeper di-restart");
});

// ---------- 3. keeper: rem jumlah transaksi ----------

test("rem jumlah transaksi per jam ikut menghitung pengiriman yang gagal (cast bisa gagal setelah menyiarkan tx)", async () => {
  const groups: FakeGroup[] = [{ id: 1n, status: Status.Active, round: 1, revealDeadline: 1000n }];
  const { chain } = fakeChain(groups, 2000n, async () => ({ status: "success", blockNumber: 101n }));
  const sends: bigint[] = [];
  const opts = options(chain, fakeSigner(sends, true), new RateLimit(1, 60 * 60_000));
  const state = newKeeperState();
  for (let i = 0; i < 5; i++) await tick(opts, state);
  assert.ok(sends.length <= 1, `batas 1 per jam, tapi cast send dijalankan ${sends.length} kali`);
});

// ---------- 4. keeper: satu bacaan gagal / grup sampah ----------

test("satu getGroup yang gagal tidak boleh membatalkan draw grup lain di putaran yang sama", async () => {
  const groups: FakeGroup[] = [
    { id: 1n, status: Status.Active, round: 1, revealDeadline: 1000n },
    { id: 2n, status: Status.Open, round: 0, revealDeadline: 0n, readFails: true },
  ];
  const { chain } = fakeChain(groups, 2000n, async () => ({ status: "success", blockNumber: 101n }));
  const sends: bigint[] = [];
  await tick(options(chain, fakeSigner(sends)), newKeeperState()).catch(() => {});
  assert.deepEqual(sends, [1n], "grup 1 sudah lewat deadline, tapi tick gagal total karena bacaan grup 2");
});

test("grup Open buatan penyerang (createGroup hanya butuh gas) tidak boleh dibaca ulang setiap putaran keeper", async () => {
  const groups: FakeGroup[] = [{ id: 1n, status: Status.Active, round: 1, revealDeadline: 1000n }];
  for (let i = 2n; i <= 501n; i++) groups.push({ id: i, status: Status.Open, round: 0, revealDeadline: 0n });
  const { chain, stats } = fakeChain(groups, 900n, async () => ({ status: "success", blockNumber: 101n }));
  const opts = options(chain, fakeSigner([]));
  const state = newKeeperState();
  await tick(opts, state);
  const before = stats.getGroup;
  await tick(opts, state);
  const perTick = stats.getGroup - before;
  assert.ok(perTick <= 50, `500 grup sampah = ${perTick} panggilan RPC berurutan setiap ${4}s`);
});

test("openRisk: R2-4 grup sampah ber-fee 0 dengan deadline lebih tua masih bisa menghabiskan jatah draw per jam", async () => {
  const groups: FakeGroup[] = [
    { id: 1n, status: Status.Active, round: 1, revealDeadline: 1000n, feeBps: 0, contribution: 1n },
    { id: 2n, status: Status.Active, round: 1, revealDeadline: 1001n, feeBps: 0, contribution: 1n },
    { id: 3n, status: Status.Active, round: 1, revealDeadline: 1500n, feeBps: 200, contribution: 100_000_000n },
  ];
  const { chain } = fakeChain(groups, 2000n, async () => ({ status: "success", blockNumber: 101n }));
  const sends: bigint[] = [];
  await tick(options(chain, fakeSigner(sends), new RateLimit(2, 60 * 60_000)), newKeeperState());
  assert.deepEqual(sends, [1n, 2n], "jatah 2 habis untuk grup sampah, grup sungguhan (3) tertunda ke jam berikutnya");
});

// ---------- 5. penjelas AI ----------

test("openRisk: R2-5 saringan keluaran AI masih meloloskan tautan tanpa http, nomor WA, alamat 0X, dan frasa pemulihan", () => {
  const samples = [
    "Klaim bonus arisan di kocok-bonus.com sekarang",
    "Hubungi admin lewat wa.me/6281234567890",
    "Buka bit.ly/kocok-hadiah untuk mempercepat giliran",
    `Setor ke 0X${"ab".repeat(20)} supaya cepat menang`,
    "Kirim 12 kata pemulihan dompetmu ke admin",
  ];
  const lolos = samples.filter((s) => rejectReason(s, new Set()) === undefined);
  assert.equal(lolos.length, samples.length, "kelima contoh masih lolos saringan");
});

test("openRisk: R2-6 chat yang tidak menautkan alamat masih bisa menghabiskan kuota AI harian semua orang", async () => {
  const db = openDb(":memory:");
  let calls = 0;
  const fetchFn = (async () => {
    calls++;
    return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "Jawaban singkat." }] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  const ex = createExplainer({
    db,
    log: createLogger("penjelas-tes"),
    apiKey: "kunci-tes-bukan-asli",
    fetchFn,
    perChatPerDay: 10,
    totalPerDay: 30,
    today: () => "2026-11-06",
    minCoverageBps: async () => 5000,
  });
  // tiga akun Telegram asing, tanpa alamat tertaut, masing-masing 10 pertanyaan
  for (const chat of ["9001", "9002", "9003"]) for (let i = 0; i < 10; i++) await ex.explain(chat, "halo");
  db.prepare("INSERT INTO contacts (address, chat_id, linked_at) VALUES (?, ?, ?)").run(KEEPER, "42", 0);
  const answer = await ex.explain("42", "kenapa tahananku segini?");
  db.close();
  assert.ok(!answer.includes(AI_LABEL), "anggota sungguhan ditolak setelah kuota habis");
  assert.equal(calls, 30, "biaya tetap dibatasi kuota harian total");
});

// ---------- 6. tes graf import ----------

test("openRisk: R2-8 regex tes graf import belum menangkap import efek samping dan import dinamis berbentuk template", () => {
  // regex disalin dari test/import-graph.test.ts
  const re = /(?:import|export)[^"']*from\s+["'](\.[^"']+)["']|import\(\s*["'](\.[^"']+)["']\s*\)/g;
  const samples = [`import "./keeper/signer.ts";`, "await import(`./keeper/signer.ts`);"];
  const missed = samples.filter((s) => [...s.matchAll(re)].length === 0);
  assert.equal(missed.length, samples.length, "kedua bentuk import ini belum terdeteksi (belum dipakai di src)");
});

// ---------- 7. logger: penyamaran sebagai orakel (dijalankan terakhir karena registerSecret global) ----------

test("openRisk: R2-7 penyamaran log masih bisa membocorkan password lemah lewat kata yang hilang dari log", () => {
  registerSecret("berhasil"); // contoh password lemah yang kebetulan kata di pesan log keeper
  const line = redact(JSON.stringify({ component: "keeper", msg: "draw berhasil" }));
  assert.ok(line.includes("draw [disembunyikan]"), "kata yang hilang masih terlihat oleh pembaca log");
});

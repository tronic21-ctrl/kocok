// Tes bukti review keamanan atas perbaikan R2-1 dan R2-2 (commit d98e668 sampai e0c9b06).
// Ditulis oleh security-reviewer, bukan bagian dari tes fitur.
//
// Konvensi sama dengan agent-review.test.ts: setiap tes menuliskan perilaku yang AMAN.
// Tes yang GAGAL berarti celahnya ada. Tes bertanda [kontrol] diharapkan lulus, dan membuktikan
// bahwa alat ukurnya bekerja (atau bahwa tidak ada celah di titik itu).
//
// Jalankan: cd agent && source ../scripts/dev-env.sh && node --test test/security/keeper-fix-review.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Address } from "viem";
import { RateLimit } from "../../src/keeper/decide.ts";
import { newKeeperState, tick, type KeeperOptions } from "../../src/keeper/keeper.ts";
import type { Signer } from "../../src/keeper/signer.ts";
import { Status } from "../../src/kocok.ts";
import { createLogger, setLogSink } from "../../src/log.ts";
import type { NetworkConfig } from "../../src/config.ts";
import type { Chain } from "../../src/chain.ts";

const KOCOK = "0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A" as Address;
const KEEPER = "0x00000000000000000000000000000000000000aa" as Address;
setLogSink(() => {});

// ---------- dunia tiruan: jam chain, nomor blok, dan grup yang bisa berubah ----------

interface G {
  status: number;
  round: number;
  revealDeadline: bigint;
}

interface World {
  now: bigint; // timestamp blok (detik)
  block: bigint;
  nowMs: number; // jam dinding tiruan untuk rem per jam
  groups: Map<bigint, G>; // id 1..n
  sends: bigint[];
  /** Kalau true, draw yang dikirim benar-benar dieksekusi (grup maju ke putaran berikutnya). */
  txLands: boolean;
  period: bigint; // period + revealWindow grup
}

function world(): World {
  return { now: 10_000n, block: 100n, nowMs: 1_000_000_000, groups: new Map(), sends: [], txLands: true, period: 5_400n };
}

function step(w: World, seconds: number) {
  w.now += BigInt(seconds);
  w.block += BigInt(Math.max(1, Math.round(seconds / 4)));
  w.nowMs += seconds * 1000;
}

function fakeChain(w: World): Chain {
  const client = {
    getBlock: async () => ({ number: w.block, timestamp: w.now }),
    readContract: async ({ functionName, args }: { functionName: string; args?: readonly bigint[] }) => {
      if (functionName === "groupCount") return BigInt(w.groups.size);
      if (functionName === "getGroup") {
        const g = w.groups.get(args![0]!)!;
        return [KOCOK, 3, g.round, 3, 100, g.status, 1n, 1n, g.revealDeadline - 100n, g.revealDeadline, 0n];
      }
      throw new Error(`readContract tak terduga: ${functionName}`);
    },
    simulateContract: async ({ args }: { args: readonly bigint[] }) => {
      const g = w.groups.get(args[0]!)!;
      if (g.status !== Status.Active || w.now <= g.revealDeadline) throw new Error("revert TooEarly/WrongStatus");
      return {};
    },
    getGasPrice: async () => 1n,
    waitForTransactionReceipt: async () => {
      if (!w.txLands) throw new Error("WaitForTransactionReceiptTimeoutError");
      return { status: "success", blockNumber: w.block };
    },
    getTransactionReceipt: async () => {
      if (!w.txLands) throw new Error("TransactionReceiptNotFoundError");
      return { status: "success", blockNumber: w.block };
    },
    getBalance: async () => 10n ** 18n,
  };
  return { client, health: () => [], preferredUrls: () => ["http://127.0.0.1:1"] } as unknown as Chain;
}

function fakeSigner(w: World): Signer {
  return {
    address: async () => KEEPER,
    sendDraw: async (groupId) => {
      w.sends.push(groupId);
      if (w.txLands) {
        const g = w.groups.get(groupId)!;
        g.round++;
        g.revealDeadline = w.now + w.period;
      }
      return `0x${groupId.toString(16).padStart(64, "0")}`;
    },
  };
}

/** Rem per jam yang memakai jam tiruan, supaya simulasi berjam-jam bisa jalan dalam hitungan detik. */
class ClockRateLimit extends RateLimit {
  clock: () => number;
  constructor(limit: number, windowMs: number, clock: () => number) {
    super(limit, windowMs);
    this.clock = clock;
  }
  allow(_now: number): boolean {
    return super.allow(this.clock());
  }
  record(_now: number): void {
    super.record(this.clock());
  }
}

function options(w: World, extra: Partial<KeeperOptions> = {}): KeeperOptions {
  return {
    net: { kocok: KOCOK } as NetworkConfig,
    chain: fakeChain(w),
    signer: fakeSigner(w),
    keeper: KEEPER,
    log: createLogger("keeper-tes"),
    maxGasPriceWei: 10n ** 9n,
    minBalanceWei: 0n,
    rateLimit: new ClockRateLimit(30, 60 * 60_000, () => w.nowMs),
    receiptTimeoutMs: 10,
    ...extra,
  };
}

// ---------- K-1: pemeriksaan receipt kalah antre dari giliran baca ----------
//
// Urutan di tick(): baca inflight, baca grup jatuh tempo, baca bergiliran SAMPAI ANGGARAN HABIS, baru
// memeriksa receipt (`if (!p.hash || budget <= 0) continue`). Kalau giliran baca selalu menghabiskan
// anggaran, receipt draw yang hilang tidak pernah diperiksa, hash tidak pernah dihapus, dan grup itu
// dilewati selamanya. Itu persis R2-1 yang mau ditutup.

async function droppedDrawScenario(openJunk: number) {
  const w = world();
  w.txLands = false; // RPC menerima tx lalu membuangnya, receipt tidak pernah ada
  w.groups.set(1n, { status: Status.Active, round: 1, revealDeadline: 9_000n });
  for (let i = 0; i < openJunk; i++) w.groups.set(BigInt(i + 2), { status: Status.Open, round: 0, revealDeadline: 0n });
  const opts = options(w);
  const state = newKeeperState();
  // 60 putaran, masing-masing 12 detik waktu chain dan 3 blok: total 12 menit dan 180 blok,
  // jauh di atas batas 20 blok / 3 menit
  for (let i = 0; i < 60; i++) {
    await tick(opts, state);
    step(w, 12);
  }
  return w.sends.filter((id) => id === 1n).length;
}

test("[kontrol] K-1: dengan 50 grup Open sampah, draw yang hilang dicoba lagi", async () => {
  const sends = await droppedDrawScenario(50);
  assert.ok(sends >= 2, `draw grup 1 hanya dikirim ${sends} kali`);
});

test("K-1: dengan 1500 grup Open sampah (cukup createGroup, hanya bayar gas), draw yang hilang tetap dicoba lagi", async () => {
  const sends = await droppedDrawScenario(1500);
  assert.ok(sends >= 2, `draw grup 1 hanya dikirim ${sends} kali dalam 12 menit: receipt tidak pernah diperiksa karena anggaran baca habis`);
});

// ---------- K-2: antrean jatuh tempo memakan seluruh anggaran, grup baru tidak pernah ditemukan ----------
//
// Grup jatuh tempo dibaca lebih dulu dan tidak dibatasi. Kalau rem per jam sudah habis (R2-4), grup jatuh tempo
// tidak di-draw dan tetap jatuh tempo. Begitu jumlahnya >= anggaran (40), giliran baca berhenti total: grup
// yang baru dibuat atau baru berubah dari Open ke Active tidak pernah dibaca, jadi tidak pernah masuk antrean.
// Di R2-4 grup sungguhan hanya tertunda (antrean tetap urut deadline). Di sini ia tidak pernah di-draw keeper.

async function starvationScenario(maxReadsPerTick: number | undefined) {
  const w = world();
  // 200 grup sampah Active yang sudah jatuh tempo (ukuran minimal, setoran 1 satuan terkecil)
  for (let i = 1n; i <= 200n; i++) w.groups.set(i, { status: Status.Active, round: 1, revealDeadline: 1_000n + i });
  // grup sungguhan: dibuat setelah sampah, penuh 10 menit kemudian
  const real = 201n;
  w.groups.set(real, { status: Status.Open, round: 0, revealDeadline: 0n });
  const opts = options(w, maxReadsPerTick === undefined ? {} : { maxReadsPerTick });
  const state = newKeeperState();
  const start = w.now;
  let activated = false;
  // 14 jam, satu putaran tiap 20 detik
  for (let i = 0; i < 14 * 180; i++) {
    if (!activated && w.now >= start + 600n) {
      w.groups.set(real, { status: Status.Active, round: 1, revealDeadline: w.now + w.period });
      activated = true;
    }
    await tick(opts, state);
    if (w.sends.includes(real)) return { drawnAfterHours: Number(w.now - start) / 3600, cached: state.cache.get(real) };
    step(w, 20);
  }
  return { drawnAfterHours: undefined, cached: state.cache.get(real) };
}

test("[kontrol] K-2: tanpa batas anggaran, grup sungguhan tetap di-draw walau rem per jam dihabiskan sampah (R2-4: hanya tertunda)", async () => {
  const r = await starvationScenario(100_000);
  assert.ok(r.drawnAfterHours !== undefined, "grup sungguhan seharusnya akhirnya di-draw");
});

test("K-2: dengan anggaran bawaan 40, grup sungguhan yang dibuat setelah 200 grup sampah tetap di-draw keeper dalam 14 jam", async () => {
  const r = await starvationScenario(undefined);
  assert.ok(
    r.drawnAfterHours !== undefined,
    `grup 201 tidak pernah di-draw dalam 14 jam. Status di cache keeper: ${r.cached ? `status ${r.cached.status}` : "tidak pernah dibaca"}`,
  );
});

// ---------- kontrol: percobaan ulang tidak menembus rem per jam ----------

test("[kontrol] percobaan ulang draw yang hilang tetap dibatasi rem per jam (saldo QIE keeper tidak terkuras lebih cepat)", async () => {
  const w = world();
  w.txLands = false;
  for (let i = 1n; i <= 5n; i++) w.groups.set(i, { status: Status.Active, round: 1, revealDeadline: 9_000n });
  const opts = options(w, { rateLimit: new ClockRateLimit(3, 60 * 60_000, () => w.nowMs) });
  const state = newKeeperState();
  for (let i = 0; i < 300; i++) {
    await tick(opts, state); // 300 putaran x 12 detik = 1 jam kurang sedikit
    step(w, 12);
  }
  assert.ok(w.sends.length <= 3, `rem 3 per jam, tapi draw dikirim ${w.sends.length} kali`);
});

// ---------- kontrol: inflight dan cache tidak bocor untuk grup yang selesai ----------

test("[kontrol] inflight dibersihkan setelah grup berpindah putaran oleh pihak lain, dan grup Completed tidak dibaca lagi", async () => {
  const w = world();
  w.txLands = false;
  w.groups.set(1n, { status: Status.Active, round: 1, revealDeadline: 9_000n });
  const opts = options(w);
  const state = newKeeperState();
  await tick(opts, state);
  assert.equal(state.inflight.size, 1);
  // anggota memanggil draw sendiri, lalu grup selesai
  w.groups.set(1n, { status: Status.Completed, round: 1, revealDeadline: 9_000n });
  await tick(opts, state);
  assert.equal(state.inflight.size, 0, "inflight untuk grup yang sudah selesai harus dihapus");
  assert.ok(state.completed.has(1n));
});

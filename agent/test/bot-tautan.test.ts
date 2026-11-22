// Prioritas 3 dari uji testnet: semua pesan /tautkan yang belum kedaluwarsa tetap berlaku, /tautkan tanpa alamat
// memberi contoh, tautan Buka bot dari aplikasi membawa alamat, batas waktu ditulis dalam WIT, dan pengingat
// membawa tautan langsung ke grupnya. Tanda tangan dibuat akun anvil, tes tidak memegang kunci.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handleMessage, HELP, type BotDeps } from "../src/bot.ts";
import { loadConfig } from "../src/config.ts";
import { openDb, type Db } from "../src/indexer/db.ts";
import type { GroupRow, MemberRow } from "../src/indexer/queries.ts";
import { dueReminders } from "../src/pengingat/jadwal.ts";
import { linkedAddresses, MAX_REQUESTS_PER_CHAT } from "../src/tautan.ts";
import type { TelegramMessage } from "../src/telegram.ts";
import { startAnvil, type Anvil } from "./helpers/anvil.ts";

let anvil: Anvil;
let db: Db;
const NOW = 1_800_000_000;
let now = NOW;
const replies: string[] = [];
let deps: BotDeps;
const APP = "https://kocokarisan.vercel.app";

before(async () => {
  anvil = await startAnvil();
  db = openDb(":memory:");
  deps = { db, now: () => now, reply: async (_c, t) => void replies.push(t), appUrl: APP };
});
after(() => anvil?.stop());

let chat = 500;
const kirim = async (text: string, id = chat) => {
  await handleMessage({ message_id: 1, chat: { id, type: "private" }, text } as TelegramMessage, deps);
  return replies.at(-1)!;
};
const pesanDari = (balasan: string) => balasan.split("\n\n").slice(1).join("\n\n");
const tandaTangan = (alamat: `0x${string}`, pesan: string) => anvil.wallet.signMessage({ account: alamat, message: pesan });

test("pesan /tautkan lama yang belum kedaluwarsa tetap berlaku setelah ada pesan baru", async () => {
  chat = 501;
  const owner = anvil.accounts[1]!;
  const lama = pesanDari(await kirim(`/tautkan ${owner}`));
  now += 60;
  const baru = pesanDari(await kirim(`/tautkan ${owner}`));
  assert.notEqual(lama, baru);
  assert.match(await kirim(`/bukti ${await tandaTangan(owner, lama)}`), /^Tertaut/);
  assert.deepEqual(linkedAddresses(db, String(chat)), [owner]);
  now = NOW;
});

test("dua alamat menunggu di chat yang sama: tanda tangan masing-masing cocok ke pesannya sendiri", async () => {
  chat = 502;
  const [, , a, b] = anvil.accounts;
  const pesanA = pesanDari(await kirim(`/tautkan ${a}`));
  const pesanB = pesanDari(await kirim(`/tautkan ${b}`));
  assert.match(await kirim(`/bukti ${await tandaTangan(b!, pesanB)}`), new RegExp(`Tertaut: ${b}`));
  assert.match(await kirim(`/bukti ${await tandaTangan(a!, pesanA)}`), new RegExp(`Tertaut: ${a}`));
  assert.deepEqual(linkedAddresses(db, String(chat)).sort(), [a, b].sort());
});

test("tanda tangan yang tidak cocok: pesan menyuruh memakai pesan terakhir dari bot", async () => {
  chat = 503;
  const [, , , , owner, lain] = anvil.accounts;
  const pesan = pesanDari(await kirim(`/tautkan ${owner}`));
  const jawab = await kirim(`/bukti ${await tandaTangan(lain!, pesan)}`);
  assert.equal(jawab, "Tanda tangan tidak cocok dengan pesan yang masih berlaku. Pakai pesan terakhir dari bot, lalu tanda tangani lagi.");
  assert.deepEqual(linkedAddresses(db, String(chat)), []);
});

test(`paling banyak ${MAX_REQUESTS_PER_CHAT} permintaan berlaku per chat, yang paling lama dibuang`, async () => {
  chat = 504;
  const owner = anvil.accounts[6]!;
  const pesan: string[] = [];
  for (let i = 0; i <= MAX_REQUESTS_PER_CHAT; i++) {
    now = NOW + i;
    pesan.push(pesanDari(await kirim(`/tautkan ${owner}`)));
  }
  assert.match(await kirim(`/bukti ${await tandaTangan(owner, pesan[0]!)}`), /tidak cocok/, "permintaan pertama sudah dibuang");
  assert.match(await kirim(`/bukti ${await tandaTangan(owner, pesan[1]!)}`), /^Tertaut/);
  now = NOW;
});

test("semua permintaan kedaluwarsa: pesan kedaluwarsa", async () => {
  chat = 505;
  const owner = anvil.accounts[7]!;
  const pesan = pesanDari(await kirim(`/tautkan ${owner}`));
  now = NOW + 15 * 60 + 1;
  assert.match(await kirim(`/bukti ${await tandaTangan(owner, pesan)}`), /kedaluwarsa/);
  now = NOW;
});

test("/tautkan tanpa alamat dijawab dengan contoh pemakaian dan tautan aplikasi", async () => {
  chat = 506;
  const jawab = await kirim("/tautkan");
  assert.match(jawab, /^Tulis alamat dompetmu setelah \/tautkan, misalnya:\n\/tautkan 0x[0-9a-f]{40}\n/);
  assert.match(jawab, /https:\/\/kocokarisan\.vercel\.app\/#\/tautkan/);
  assert.match(await kirim("/tautkan bukan-alamat"), /^Alamat tidak valid\.\n\nTulis alamat dompetmu/);
});

test("/start tautkan_<alamat> dari tombol Buka bot langsung membuat pesan tautan", async () => {
  chat = 507;
  const owner = anvil.accounts[8]!;
  const jawab = await kirim(`/start tautkan_${owner}`);
  assert.match(pesanDari(jawab), new RegExp(`^Kocok: tautkan alamat ke chat Telegram\\nalamat: ${owner}\\nchat: 507\\n`));
  assert.match(await kirim(`/bukti ${await tandaTangan(owner, pesanDari(jawab))}`), /^Tertaut/);
  assert.equal(await kirim("/start"), HELP);
  assert.equal(await kirim("/start tautkan_bukan"), HELP);
});

test("batas waktu pesan tautan ditulis dalam jam WIT, di luar pesan yang ditandatangani", async () => {
  chat = 508;
  const jawab = await kirim(`/tautkan ${anvil.accounts[1]}`);
  const [pengantar] = jawab.split("\n\n");
  // dua zona sejak tahap 4 dua bahasa: WIT lalu WIB (tanggal WIB ikut disebut kalau berbeda)
  assert.match(pengantar!, /Pesan ini berlaku sampai \d+ \S+ \d{2}\.\d{2} WIT \((\d+ \S+ )?\d{2}\.\d{2} WIB\)\./);
  assert.match(pesanDari(jawab), /\nberlaku sampai: \d+$/, "pesan baku tetap memakai angka, sama dengan yang diperiksa");
});

test("setiap pengingat membawa tautan langsung ke grupnya", () => {
  const T0 = 1_800_000_000;
  const g: GroupRow = {
    id: 7, creator: "0x0", size: 3, round: 1, unwonActive: 3, feeBps: 100, coverageBps: 10_000, status: 2,
    contribution: "100000000", minCollateral: "100000000", period: 3600, revealWindow: 1800,
    contributeDeadline: T0 + 3600, revealDeadline: T0 + 5400, pot: "0", deferredCount: 0, uncoveredDebt: "0", updatedBlock: 1,
  };
  const m: MemberRow = {
    groupId: 7, address: "0xA", position: 0, won: false, expelled: false, wonRound: 0, lastPaidRound: 0, commitRound: 0,
    revealedRound: 0, deferredRound: 0, missCount: 0, collateral: "100000000", withheld: "0", claimable: "0", debt: "0",
    credit: "0", updatedBlock: 1,
  };
  const dengan = dueReminders(g, [m], T0 + 10, APP);
  assert.ok(dengan.length > 0);
  for (const r of dengan) assert.ok(r.text.endsWith("\nBuka grup: https://kocokarisan.vercel.app/#/grup/7"), r.text);
  assert.ok(!dueReminders(g, [m], T0 + 10)[0]!.text.includes("Buka grup"), "anvil tanpa situs resmi: tanpa tautan");
  assert.equal(loadConfig({ network: "testnet" }).appUrl, APP);
});

test("database lama dengan tabel pending_links tetap bisa dibuka", () => {
  const dir = mkdtempSync(join(tmpdir(), "kocok-db-"));
  try {
    const path = join(dir, "lama.sqlite");
    const lama = new DatabaseSync(path);
    lama.exec("CREATE TABLE pending_links (chat_id TEXT PRIMARY KEY, address TEXT NOT NULL, nonce TEXT NOT NULL, expires_at INTEGER NOT NULL)");
    lama.close();
    const baru = openDb(path);
    const tabel = (baru.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name);
    assert.ok(tabel.includes("link_requests"));
    assert.ok(!tabel.includes("pending_links"));
    baru.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

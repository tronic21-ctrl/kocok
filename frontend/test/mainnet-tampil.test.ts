// Situs mainnet (VITE_JARINGAN=mainnet): teks landing tentang jaringan memakai versi mainnet, situs testnet tetap
// memakai versi testnet, dan halaman Token uji tidak bisa dipakai di mainnet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { MAINNET_DEPLOY, mainnetDari, TESTNET } from "../src/config.ts";
import { ambilTokenUji, GalatAksi, type Konteks } from "../src/chain/aksi.ts";
import { landingEn } from "../src/bahasa/landing-en.ts";
import { landingId } from "../src/bahasa/landing-id.ts";
import { isiLanding, jaringanLanding, SITUS_MAINNET } from "../src/landing/isi.ts";

const TEKS_UJI = /testnet|token uji|test token|MockQUSDC|menyusul|is next/i;

test("jaringanLanding: hanya VITE_JARINGAN=mainnet yang memilih teks mainnet", () => {
  assert.equal(jaringanLanding({ VITE_JARINGAN: "mainnet" }), "mainnet");
  assert.equal(jaringanLanding({}), "testnet");
  assert.equal(jaringanLanding({ VITE_JARINGAN: "testnet" }), "testnet");
  assert.equal(jaringanLanding({ VITE_JARINGAN: "anvil" }), "testnet");
});

test("landing mainnet: FAQ crypto dan catatan kaki tanpa testnet atau token uji, menyebut QUSDC", () => {
  for (const bahasa of ["id", "en"] as const) {
    const isi = isiLanding(bahasa, "mainnet");
    const faq = isi.TANYA.daftar.at(-1)!;
    for (const t of [faq.tanya, faq.jawab, isi.KAKI.catatan]) assert.doesNotMatch(t, TEKS_UJI, t);
    assert.match(faq.jawab, /QUSDC/);
    assert.match(isi.KAKI.catatan, /QIE Mainnet/);
  }
});

test("catatan kaki testnet menautkan situs mainnet, versi mainnet tidak", () => {
  assert.equal(SITUS_MAINNET, "kocokarisan-mainnet.vercel.app");
  for (const bahasa of ["id", "en"] as const) {
    assert.equal(isiLanding(bahasa, "testnet").KAKI.situsMainnet, SITUS_MAINNET);
    assert.equal(isiLanding(bahasa, "mainnet").KAKI.situsMainnet, undefined);
    assert.doesNotMatch(isiLanding(bahasa, "testnet").KAKI.catatan, /menyusul|is next/);
  }
  const landing = readFileSync(new URL("../src/landing/Landing.tsx", import.meta.url), "utf8");
  assert.match(landing, /<a href=\{`https:\/\/\$\{KAKI\.situsMainnet\}`\} target="_blank" rel="noreferrer">/);
});

test("landing testnet memakai teks testnet, dan bawaan tanpa VITE_JARINGAN tetap testnet", () => {
  for (const bahasa of ["id", "en"] as const) {
    const testnet = isiLanding(bahasa, "testnet");
    assert.match(testnet.KAKI.catatan, /testnet/);
    assert.match(testnet.TANYA.daftar.at(-1)!.jawab, /MockQUSDC/);
    assert.deepEqual(isiLanding(bahasa).KAKI, testnet.KAKI);
  }
  assert.equal(landingId.jaringan.testnet.kakiCatatan, "Situs ini berjalan di QIE testnet dengan token uji. Versi mainnet dengan QUSDC sungguhan sudah jalan di");
  assert.equal(landingEn.jaringan.testnet.kakiCatatan, "This site runs on QIE testnet with test tokens. The mainnet version with real QUSDC is live at");
});

test("versi testnet dan mainnet punya kunci yang sama di kedua bahasa", () => {
  for (const k of [landingId, landingEn]) {
    assert.deepEqual(Object.keys(k.jaringan.mainnet).sort(), Object.keys(k.jaringan.testnet).sort());
  }
});

test("token uji: jaringan mainnet menolak mint sebelum menyentuh dompet", () => {
  const mainnet = mainnetDari(MAINNET_DEPLOY);
  assert.equal(mainnet.tokenUji, false);
  assert.equal(TESTNET.tokenUji, true);
  // dompet sengaja kosong: kalau penolakan tidak terjadi lebih dulu, pemanggilan dompet akan gagal dengan galat lain
  const ctx = { j: mainnet } as unknown as Konteks;
  assert.throws(() => ambilTokenUji(ctx, 1n), (e: unknown) => e instanceof GalatAksi);
});

test("token uji: setiap tautan ke #/token-uji di layar aplikasi dijaga j.tokenUji", () => {
  const folder = new URL("../src/ui/", import.meta.url);
  for (const f of readdirSync(folder).filter((n) => n.endsWith(".tsx") && n !== "App.tsx")) {
    const baris = readFileSync(new URL(f, folder), "utf8").split("\n");
    baris.forEach((b, i) => {
      if (!b.includes("#/token-uji")) return;
      // penjaga boleh di baris yang sama atau di baris tepat di atasnya ({j.tokenUji && ( ... )})
      assert.match(`${baris[i - 1] ?? ""}\n${b}`, /j\.tokenUji &&/, `${f}: ${b.trim()}`);
    });
  }
  // halaman token uji sendiri hanya menampilkan pemberitahuan kalau jaringan bukan jaringan uji
  assert.match(readFileSync(new URL("TokenUji.tsx", folder), "utf8"), /if \(!j\.tokenUji\) \{\s*return \(/);
});

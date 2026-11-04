#!/usr/bin/env node
// Pengganti `cast` untuk tes signer. Mencatat argv, env, dan isi fd 3 ke file laporan, lalu mencetak hash palsu.
// Tidak ada kunci sungguhan yang terlibat.
import { readFileSync, writeFileSync } from "node:fs";

// cast sungguhan membaca password dari path setelah --password-file
const argv = process.argv.slice(2);
const at = argv.indexOf("--password-file");
let fd3 = null;
try {
  fd3 = at >= 0 ? readFileSync(argv[at + 1], "utf8") : null;
} catch {
  fd3 = null;
}
writeFileSync(
  process.env.FAKE_CAST_REPORT,
  JSON.stringify({ argv, env: JSON.stringify(process.env), fd3 }),
);
if (process.argv[2] === "wallet") console.log("0x00000000000000000000000000000000000000aa");
else console.log("0x" + "ab".repeat(32));

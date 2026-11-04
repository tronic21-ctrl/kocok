// Menyalin ABI Kocok dari hasil `forge build` ke src/abi.ts, supaya agent tidak bergantung pada folder out/
// yang tidak di-commit. Jalankan ulang setiap kali kontrak di-build ulang:
//   node scripts/export-abi.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const source = new URL("../../out/Kocok.sol/Kocok.json", import.meta.url);
const target = new URL("../src/abi.ts", import.meta.url);

const artifact = JSON.parse(readFileSync(source, "utf8")) as { abi: unknown[] };
const body = JSON.stringify(artifact.abi, null, 2);
mkdirSync(new URL("../src/", import.meta.url), { recursive: true });
writeFileSync(
  target,
  `// Dibuat oleh scripts/export-abi.ts dari out/Kocok.sol/Kocok.json. Jangan diubah manual.\n` +
    `export const kocokAbi = ${body} as const;\n`,
);
console.log(`ABI ditulis: ${artifact.abi.length} entri`);

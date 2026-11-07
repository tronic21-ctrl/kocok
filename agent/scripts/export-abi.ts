// Menyalin ABI Kocok dari hasil `forge build` ke agent/src/abi.ts dan frontend/src/abi.ts, supaya tidak bergantung pada folder out/
// yang tidak di-commit. Jalankan ulang setiap kali kontrak di-build ulang:
//   node scripts/export-abi.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const source = new URL("../../out/Kocok.sol/Kocok.json", import.meta.url);
// ABI ditulis ke agent dan frontend, supaya keduanya selalu memakai ABI yang sama
const targets = [new URL("../src/abi.ts", import.meta.url), new URL("../../frontend/src/abi.ts", import.meta.url)];

const artifact = JSON.parse(readFileSync(source, "utf8")) as { abi: unknown[] };
const body = JSON.stringify(artifact.abi, null, 2);
for (const target of targets) {
  mkdirSync(new URL("./", target), { recursive: true });
  writeFileSync(
    target,
    `// Dibuat oleh agent/scripts/export-abi.ts dari out/Kocok.sol/Kocok.json. Jangan diubah manual.\n` +
      `export const kocokAbi = ${body} as const;\n`,
  );
}
console.log(`ABI ditulis: ${artifact.abi.length} entri, ke ${targets.length} tempat`);

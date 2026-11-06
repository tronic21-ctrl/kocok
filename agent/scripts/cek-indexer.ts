// Mencocokkan angka anggota di API indexer dengan getMember on-chain. Keluar dengan kode 1 kalau ada yang beda.
//   node scripts/cek-indexer.ts --network anvil --kocok 0x... --api http://127.0.0.1:8787 --group 1
import { args } from "../src/cli.ts";
import { createChain } from "../src/chain.ts";
import { loadConfig } from "../src/config.ts";
import { kocokAbi } from "../src/abi.ts";
import type { MemberRow } from "../src/indexer/queries.ts";

const opt = args({
  network: { type: "string", default: "testnet" },
  kocok: { type: "string" },
  rpc: { type: "string" },
  api: { type: "string", default: "http://127.0.0.1:8787" },
  group: { type: "string", default: "1" },
});
const net = loadConfig({ network: opt.network!, kocok: opt.kocok, rpcUrls: opt.rpc });
const { client } = createChain(net);
const id = BigInt(opt.group!);

const rows = (await (await fetch(`${opt.api}/groups/${id}/members`)).json()) as MemberRow[];
const fields = ["collateral", "withheld", "claimable", "debt", "credit"] as const;
let mismatches = 0;
for (const row of rows) {
  const m = await client.readContract({
    address: net.kocok,
    abi: kocokAbi,
    functionName: "getMember",
    args: [id, row.address as `0x${string}`],
  });
  for (const f of fields) {
    if (row[f] !== m[f].toString()) {
      mismatches++;
      console.log(`BEDA ${row.address} ${f}: indexer ${row[f]}, chain ${m[f]}`);
    }
  }
  if (row.won !== m.won || row.deferredRound !== m.deferredRound) {
    mismatches++;
    console.log(`BEDA ${row.address} status: indexer won=${row.won} antre=${row.deferredRound}, chain won=${m.won} antre=${m.deferredRound}`);
  }
}
console.log(mismatches === 0 ? `cocok: ${rows.length} anggota grup ${id}` : `${mismatches} perbedaan`);
process.exit(mismatches === 0 && rows.length > 0 ? 0 : 1);

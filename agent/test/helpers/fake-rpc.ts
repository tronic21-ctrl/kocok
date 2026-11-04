// Server JSON-RPC tiruan untuk menguji fallback tanpa jaringan sungguhan.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export type Mode = "ok" | "http500";

export interface FakeRpc {
  url: string;
  calls: string[];
  close: () => Promise<void>;
}

export async function startFakeRpc(mode: Mode, blockNumber = 0x10): Promise<FakeRpc> {
  const calls: string[] = [];
  const server: Server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const msg = JSON.parse(body) as { id: number; method: string };
      calls.push(msg.method);
      if (mode === "http500") {
        res.writeHead(500).end("rusak");
        return;
      }
      const results: Record<string, unknown> = {
        eth_chainId: "0x7a69",
        eth_blockNumber: "0x" + blockNumber.toString(16),
      };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: results[msg.method] ?? null }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    calls,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

/** Alamat port yang pasti tertutup: dibuka sebentar lalu ditutup lagi. */
export async function closedPortUrl(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return `http://127.0.0.1:${port}`;
}

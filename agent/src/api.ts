// API HTTP baca saja untuk frontend dan pemeriksaan. Hanya mendengar 127.0.0.1 dan hanya menerima GET.
// Data kontak Telegram tidak pernah dikirim lewat API ini.
import { createServer, type Server } from "node:http";
import type { Db } from "./indexer/db.ts";
import { toJson } from "./indexer/db.ts";
import { getGroupRow, listEvents, listGroups, listMembers } from "./indexer/queries.ts";

export interface ApiOptions {
  db: Db;
  port: number;
  health: () => Record<string, unknown>;
}

export function startApi(opts: ApiOptions): Promise<Server> {
  const server = createServer((req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
      res.end(toJson(body));
    };
    if (req.method !== "GET") return send(405, { error: "hanya GET" });

    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    if (path === "/health") return send(200, opts.health());
    if (path === "/groups") return send(200, listGroups(opts.db));

    const match = /^\/groups\/(\d+)(\/members|\/events)?$/.exec(path);
    if (match) {
      const id = Number(match[1]);
      const group = getGroupRow(opts.db, id);
      if (!group) return send(404, { error: "grup tidak ditemukan" });
      if (match[2] === "/members") return send(200, listMembers(opts.db, id));
      if (match[2] === "/events") return send(200, listEvents(opts.db, id));
      return send(200, group);
    }
    return send(404, { error: "tidak ada" });
  });
  return new Promise((resolve, reject) => {
    server.once("error", (err) => reject(new Error(`API tidak bisa dibuka di port ${opts.port}: ${err.message}`)));
    server.listen(opts.port, "127.0.0.1", () => resolve(server));
  });
}

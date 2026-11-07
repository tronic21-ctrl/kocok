import { test } from "node:test";
import assert from "node:assert/strict";
import { errorText } from "../src/jaringan.ts";

test("errorText mencatat penyebab dan alamat setiap percobaan, bukan hanya 'fetch failed'", () => {
  const ipv4 = Object.assign(new Error("connect ETIMEDOUT"), { code: "ETIMEDOUT", address: "149.154.166.110", port: 443 });
  const ipv6 = Object.assign(new Error("connect ENETUNREACH"), { code: "ENETUNREACH", address: "2001:67c:4e8:f004::9", port: 443 });
  const cause = Object.assign(new AggregateError([ipv4, ipv6], ""), { code: "ETIMEDOUT" });
  const text = errorText(new TypeError("fetch failed", { cause }));
  assert.match(text, /fetch failed \| cause: ETIMEDOUT/);
  assert.match(text, /ETIMEDOUT 149\.154\.166\.110:443, ENETUNREACH 2001:67c:4e8:f004::9:443/);
});

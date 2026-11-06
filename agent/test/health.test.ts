import { test } from "node:test";
import assert from "node:assert/strict";
import { keeperFeeStatus, overdueDraws } from "../src/health.ts";
import type { GroupRow } from "../src/indexer/queries.ts";

const g = (id: number, status: number, revealDeadline: number) => ({ id, status, round: 2, revealDeadline }) as GroupRow;

test("draw terlambat: hanya grup Active yang lewat revealDeadline lebih dari masa tenggang", () => {
  const groups = [g(1, 2, 1000), g(2, 2, 1100), g(3, 3, 0), g(4, 1, 0)];
  assert.deepEqual(overdueDraws(groups, 1120, 120), []);
  assert.deepEqual(overdueDraws(groups, 1121, 120), [{ groupId: 1, round: 2, lewatDetik: 121 }]);
});

test("fee QUSDC keeper ditandai kalau melewati batas", () => {
  assert.deepEqual(keeperFeeStatus("0xabc", 25_000_000n, 50_000_000n), {
    alamat: "0xabc",
    saldoQusdc: "25",
    batasQusdc: "50",
    lewatBatas: false,
  });
  assert.equal(keeperFeeStatus("0xabc", 50_000_001n, 50_000_000n).lewatBatas, true);
});

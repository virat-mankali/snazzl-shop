import { test } from "node:test";
import assert from "node:assert/strict";
import { checkRows, mergeRows, type Row } from "../lib/fit";

const rows: Row[] = [
  { size: "M", waist: { min: 30, max: 32 } },
  { size: "L", waist: { min: 32, max: 34 } },
];
test("a correction follows the size label after other options change", () => {
  const change: Row = { size: "L", waist: { min: 33, max: 35 } };
  assert.deepEqual(mergeRows(rows, [change]), [rows[0], change]);
  assert.deepEqual(mergeRows([rows[1]], [change]), [change]);
  assert.deepEqual(mergeRows([rows[0]], [change]), [rows[0]]);
  assert.equal(checkRows(mergeRows(rows, [change])), null);
});
test("prevent invalid and non-increasing body measurements", () => {
  for (const min of [NaN, 20, 34, Infinity]) {
    assert.ok(checkRows([rows[0], { ...rows[1], waist: { min, max: 34 } }]));
  }
});

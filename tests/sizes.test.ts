import { test } from "node:test";
import assert from "node:assert/strict";
import { stockedSizes, SIZE_SETS, inferSizeSet } from "../lib/sizes";

test("only stocked sizes are available, across all colours", () => {
  const empty = [{ color: "Black", size: "M", quantity: 0 }] as const;
  assert.deepEqual(stockedSizes(empty), []);
  assert.deepEqual(stockedSizes([...empty,
    { color: "Blue", size: "M", quantity: 1 },
    { color: "Blue", size: 32, quantity: 2 },
    { color: "Black", size: 32, quantity: 1 },
    { color: "Black", size: "S", quantity: 0 },
  ]), [32, "M"]);
});

test("saved sizes reopen their matching tab", () => {
  for (const [name, sizes] of Object.entries(SIZE_SETS)) {
    for (const size of sizes) assert.equal(inferSizeSet([size]), name);
  }
});

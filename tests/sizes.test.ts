import { test } from "node:test";
import assert from "node:assert/strict";
import { buildVariants, inventoryForColor, stockedSizes, SIZE_SETS, inferSizeSet, type VariantRow } from "../lib/sizes";

test("red and blue reopen with independent sizes, including sold-out options", () => {
  const saved: VariantRow[] = [
    { color: "Red", size: "S", quantity: 2 },
    { color: "Red", size: "M", quantity: 0 },
    { color: "Blue", size: "S", quantity: 1 },
    { color: "Blue", size: "M", quantity: 3 },
    { color: "Blue", size: "L", quantity: 4 },
    { color: "Blue", size: "XL", quantity: 5 },
  ];
  const red = { id: 0, name: "Red", ...inventoryForColor(saved, "Red") };
  const blue = { id: 1, name: "Blue", ...inventoryForColor(saved, "Blue") };
  assert.deepEqual(red.sizes, ["S", "M"]);
  assert.deepEqual(blue.sizes, ["S", "M", "L", "XL"]);
  assert.deepEqual(buildVariants([red, blue]), saved);

  // Reordering, renaming and deselecting a size must not leak its old quantity.
  const edited = buildVariants([{ ...blue, name: "Navy", sizes: ["M" as const] }, red]);
  assert.deepEqual(edited, [{ color: "Navy", size: "M", quantity: 3 }, ...saved.slice(0, 2)]);
  assert.deepEqual(stockedSizes(saved), ["S", "M", "L", "XL"]);
});

test("each selected pair needs an explicit quantity, even if another colour stocks that size", () => {
  const red = { id: 0, name: "Red", sizes: [32], quantities: { 32: "2" } };
  const blue = { id: 1, name: "Blue", sizes: [32], quantities: {} };
  for (const quantity of ["", "-1", "1.5", "9007199254740992"]) {
    const result = buildVariants([red, { ...blue, quantities: { 32: quantity } }]);
    assert.ok(!Array.isArray(result));
    assert.equal(result.id, blue.id);
    assert.match(result.message, /Blue, size 32/);
  }
  assert.ok(!Array.isArray(buildVariants([red, { ...blue, sizes: [] }])));
});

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

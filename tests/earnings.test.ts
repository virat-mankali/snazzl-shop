import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { periodRange, summarizeDays, orderGroup } from "../lib/earnings";

describe("partner earnings", () => {
  test("uses IST calendar boundaries, including year rollover and leap years", () => {
    const range = periodRange("month", Date.parse("2026-10-31T20:00:00Z"));
    assert.equal(range.start, Date.parse("2026-10-31T18:30:00Z"));
    assert.equal(range.end, Date.parse("2026-11-01T18:30:00Z"));
    const december = periodRange(
      "lastMonth",
      Date.parse("2026-01-15T00:00:00Z"),
    );
    assert.equal(december.start, Date.parse("2025-11-30T18:30:00Z"));
    assert.equal(december.end, Date.parse("2025-12-31T18:30:00Z"));
    const february = periodRange(
      "lastMonth",
      Date.parse("2024-03-15T00:00:00Z"),
    );
    assert.equal((february.end - february.start) / 86400000, 29);
    const days = periodRange("90days", Date.parse("2026-11-14T00:00:00Z"));
    assert.equal((days.end - days.start) / 86400000, 90);
  });
  test("sums only daily store totals in the period and preserves empty days", () => {
    const start = periodRange(
      "month",
      Date.parse("2026-11-14T00:00:00Z"),
    ).start;
    const end = start + 2 * 86400000;
    const row = {
      day: start,
      orders: 7,
      active: 2,
      delivered: 2,
      newCustomers: 1,
      units: 2,
      salesPaise: 30030,
      pendingPaise: 50000,
    };
    const summary = summarizeDays(
      [row, { ...row, day: end }, { ...row, day: start - 86400000 }],
      start,
      end,
    );
    assert.equal(summary.earned, 30030);
    assert.equal(summary.pending, 50000);
    assert.equal(summary.average, 15015);
    assert.equal(summary.newCustomers, 1);
    assert.equal(summary.total, 7);
    assert.deepEqual(
      summary.daily.map((d) => d.sales),
      [30030, 0],
    );
    assert.equal(summarizeDays([], start, end).average, 0);
    for (const status of ["cancelled", "rejected", "refunded", "unknown"])
      assert.equal(orderGroup(status), "excluded");
    assert.equal(orderGroup("delivering"), "progress");
  });
});

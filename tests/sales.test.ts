import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { fromIstInput, parseDiscount, saleStatus, toIstInput } from "../lib/sales";

describe("sales", () => {
  test("date fields are Indian time and round-trip across midnight", () => {
    const at = Date.parse("2026-12-31T18:30:00Z");
    assert.equal(toIstInput(at), "2027-01-01T00:00");
    assert.equal(fromIstInput("2027-01-01T00:00"), at);
    assert.ok(Number.isNaN(fromIstInput("")));
  });
  test("status follows the switch and both boundaries", () => {
    const sale = { enabled: true, startsAt: 100, endsAt: 200 };
    assert.equal(saleStatus(sale, 99), "Scheduled");
    assert.equal(saleStatus(sale, 100), "Live");
    assert.equal(saleStatus(sale, 200), "Ended");
    assert.equal(saleStatus({ ...sale, enabled: false }, 150), "Off");
    assert.equal(saleStatus({ enabled: true, startsAt: 100 }, 1e15), "Live");
  });
  test("discount limits match the backend", () => {
    assert.deepEqual(parseDiscount("percent", "12.5"), { kind: "percent", value: 12.5 });
    for (const bad of ["", "0", "100", "abc"]) assert.equal(parseDiscount("percent", bad), null);
    for (const bad of ["", "0", "10.5", "-5"]) assert.equal(parseDiscount("fixed", bad), null);
    assert.deepEqual(parseDiscount("fixed", "200"), { kind: "fixed", value: 200 });
  });
});

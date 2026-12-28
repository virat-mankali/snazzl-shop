import { test } from "node:test";
import assert from "node:assert/strict";
import { branchRequest } from "../lib/branches";

test("a manager login has a fixed role, a complete address and no client-supplied owner", () => {
  const form = new FormData();
  const address = { area: "Begumpet", street: "1 Main Road", city: "Hyderabad", state: "Telangana",
    pincode: "500016", plusCode: "7J9W9FM7+QJ", phoneNumber: "9999999999" };
  const manager = { firstName: "Test", lastName: "Manager", email: "test@example.test",
    storeName: "Westside Begumpet", phoneNumber: address.phoneNumber };
  const password = "temporary-password";
  for (const [key, value] of Object.entries({ ...address, ...manager, password, role: "shop", parentStoreId: "other" }))
    form.set(key, value);
  assert.equal(branchRequest(form), null);
  form.set("confirmPassword", password);
  assert.deepEqual(branchRequest(form), { details: { ...manager, role: "shop-store", address }, password });
});

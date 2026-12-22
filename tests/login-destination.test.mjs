import test from "node:test";
import assert from "node:assert/strict";
import { loginDestination } from "../src/lib/loginDestination.ts";

test("login preserves the user's place, order parameters and admin section", () => {
  for (const path of ["/service-order?service=nfc&qty=3", "/dashboard/orders#recent"]) {
    assert.equal(loginDestination(path, "/dashboard"), path);
  }
  assert.equal(loginDestination("/admin/payments?status=pending", "/admin", true), "/admin/payments?status=pending");
  for (const path of [null, "//other.example", "/admin", "/login", "/admin/../register"]) {
    assert.equal(loginDestination(path, "/start"), "/start");
  }
  assert.equal(loginDestination("/dashboard", "/admin", true), "/admin");
});

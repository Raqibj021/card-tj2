import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyLaunch } from "../supabase/functions/telegram-auth/verify.ts";
const token = "123:test";
const now = 1800000000;
function launch(id = 123, date = now) {
  const user = JSON.stringify({ id, first_name: "Меҳр + & =", last_name: "А" });
  const key = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", key)
    .update(
      "auth_date=" + date + "\nquery_id=test\nsignature=abc\nuser=" + user,
    )
    .digest("hex");
  return new URLSearchParams({
    user,
    signature: "abc",
    query_id: "test",
    auth_date: String(date),
    hash,
  }).toString();
}
test("signed UTF-8 launch", async () =>
  assert.equal(
    (await verifyLaunch(launch(), token, now)).first_name,
    "Меҳр + & =",
  ));
test("reject invalid, stale, duplicate or altered launch", async () => {
  for (const raw of [
    "",
    launch() + "&user=x",
    launch().replace("123", "456"),
    launch(-1),
    launch(123, now - 301),
    launch(123, now + 60),
    launch().replace("abc", "def"),
  ])
    assert.equal(await verifyLaunch(raw, token, now), null);
  assert.equal(await verifyLaunch(launch(), "wrong", now), null);
});

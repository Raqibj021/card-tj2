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

import { commands, language, parseCommand, response, shareable } from "../supabase/functions/telegram-bot/menu.ts";
import { allowedInMini, miniDestination } from "../src/lib/miniRoutes.ts";

test("localized Telegram menu always launches the Mini App and never executes old commands", () => {
  assert.equal(language("tg-TJ"), "tg");
  assert.equal(language("en-GB"), "en");
  assert.equal(language("de"), "ru");
  assert.equal(parseCommand("/start qr"), "qr");
  assert.equal(parseCommand("/login@vizora_tj_bot"), "login");
  assert.equal(parseCommand("/start admin_123abc"), "start");
  assert.equal(parseCommand("/link@elsewhere"), undefined);
  assert.equal(parseCommand("admin_0123456789abcdef"), undefined);
  for (const lang of ["ru","tg","en"]) {
    for (const { command, description } of commands(lang)) {
      assert.ok(description.length > 0 && description.length <= 256);
      assert.equal(parseCommand("/" + command), command);
      const buttons = response(lang, command, false, false).reply_markup.inline_keyboard.flat();
      for (const { web_app } of buttons) {
        const url = new URL(web_app.url);
        assert.equal(url.origin + url.pathname, "https://vizora.tj/telegram/");
        assert.equal(url.searchParams.get("lang"), lang === "tg" ? "tj" : lang);
        assert.doesNotMatch(url.href, /admin|payment/);
      }
    }
  }
});
test("new, waiting and published cards have different customer actions", () => {
  const views = (has,live) => response("ru", "start", has, live).reply_markup.inline_keyboard.flat()
    .map(({web_app}) => new URL(web_app.url).searchParams.get("view"));
  assert.deepEqual(views(false,false), ["create","login","support"]);
  assert.deepEqual(views(true,false), ["card","orders","support"]);
  assert.deepEqual(views(true,true), ["card","qr","orders","support"]);
  const c = { slug: "demo", visibility: "public", review_status: "approved", pending_claim: false };
  assert.equal(shareable(c), true);
  for (const update of [{slug:""}, {visibility:"private"}, {pending_claim:true}, {review_status:"pending"}, {plan_expires_at:"2020-01-01"}])
    assert.equal(shareable({...c, ...update}), false);
});
test("only customer pages can mount inside Telegram", () => {
  for (const path of ["/admin", "/admin/login", "/admin/payments", "/dashboard", "/payment", "/create", "/organization/dashboard", "/new-year", "/notifications/admin"]) {
    assert.equal(allowedInMini(path, ""), false);
  }
  assert.equal(allowedInMini("/create", "?edit=abc"), true);
  assert.equal(allowedInMini("/start", ""), true);
  assert.equal(miniDestination("orders"), "/dashboard/orders");
  assert.equal(miniDestination("https://vizora.tj/admin"), null);
  assert.equal(miniDestination("__proto__"), null);
});

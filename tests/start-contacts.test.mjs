import { test } from "node:test";
import assert from "node:assert/strict";
import { tiktokHandle, tiktokUrl } from "../public/phone-contact/tiktok.js";
import { onRequestGet } from "../public/phone-contact/contact.js";
import { buildVCard, socialUrl } from "../src/lib/cardUtils.ts";

const username = "test.profile_1";
const profile = "https://www.tiktok.com/@" + username;
const field = "X-SOCIALPROFILE;TYPE=tiktok:" + profile;

test("TikTok usernames, profile links and pasted share links produce the same clean URL", () => {
  for (const input of [
    username, " @" + username + " ", "tiktok.com/@" + username,
    "www.tiktok.com/@" + username + "/", profile, profile + "?_t=abc&_r=1",
    "https://m.tiktok.com/@" + username + "/?lang=ru#top"
  ]) {
    assert.equal(tiktokHandle(input), username);
    assert.equal(tiktokUrl(input), profile);
    assert.equal(socialUrl("tiktok", input), profile);
    assert.ok(buildVCard({ fullName: "Vizora Test", tiktok: input }).includes(field));
  }
});

test("empty, legacy and invalid fields do not become a TikTok link", () => {
  for (const value of [
    undefined, null, "", "  ", "@", "bad input", "https://example.org/@user",
    "https://tiktok.com.example.org/@user", profile + "/video/123", "user\r\nURL:test", "test."
  ]) {
    assert.equal(tiktokUrl(value), "");
    assert.doesNotMatch(buildVCard({ fullName: "Vizora Test", tiktok: value }), /tiktok/i);
  }
  assert.equal(socialUrl("telegram", "@sample"), "https://t.me/sample");
  assert.equal(socialUrl("instagram", "instagram.com/example"), "https://instagram.com/example");
});

async function phoneFile(t, contacts) {
  t.mock.method(globalThis, "fetch", async () => Response.json([{
    slug: "test", full_name: "Vizora Test", review_status: "approved", contacts
  }]));
  const response = await onRequestGet({ request: new Request("https://example.test/phone-contact/?s=test") });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/vcard/);
  return (await response.text()).replaceAll("\r\n ", "");
}

test("the actual phone file contains the TikTok profile and a plain notes fallback", async (t) => {
  const text = await phoneFile(t, { tiktok: profile + "?lang=ru", instagram: "@sample" });
  assert.ok(text.split("\r\n").includes(field));
  assert.ok(text.split("\r\n").find((line) => line.startsWith("NOTE:")).includes(profile));
  assert.match(text, /TYPE=instagram:https:\/\/instagram.com\/sample/);
  assert.doesNotMatch(text, /lang=ru/);
});

test("a card without TikTok keeps its other contact fields", async (t) => {
  const text = await phoneFile(t, { telegram: "@sample" });
  assert.doesNotMatch(text, /tiktok/i);
  assert.match(text, /TYPE=telegram:https:\/\/t.me\/sample/);
});

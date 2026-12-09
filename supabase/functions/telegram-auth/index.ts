// Telegram is not a Supabase auth provider, so the Login Widget's payload is
// verified here (HMAC-SHA256 over the data-check string, keyed with the SHA-256
// of the bot token, exactly as Telegram documents it). On success the caller
// gets a one-time token hash it exchanges for a normal Supabase session.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" }
  });

const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function expectedHash(payload: Record<string, unknown>, botToken: string) {
  const checkString = Object.keys(payload)
    .filter((key) => key !== "hash" && payload[key] !== undefined && payload[key] !== null)
    .sort()
    .map((key) => `${key}=${payload[key]}`)
    .join("\n");

  const secret = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(botToken));
  const key = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(checkString)));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!botToken || !url || !serviceKey) return json({ error: "not_configured" }, 500);

  // The site's own Telegram button needs the bot's numeric id to open the login
  // popup. It is the half of the token before the colon and is public on its
  // own; the secret half never leaves this function.
  if (req.method === "GET") {
    const botId = Number(botToken.split(":")[0]);
    return Number.isFinite(botId) && botId > 0
      ? json({ bot_id: botId })
      : json({ error: "not_configured" }, 500);
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const id = Number(payload.id);
  const authDate = Number(payload.auth_date);
  const hash = String(payload.hash ?? "");
  if (!Number.isFinite(id) || !Number.isFinite(authDate) || hash.length !== 64) {
    return json({ error: "bad_request" }, 400);
  }
  // A widget payload is good for a day; anything older is a replay.
  if (Math.abs(Date.now() / 1000 - authDate) > 86400) return json({ error: "expired" }, 401);

  const expected = await expectedHash(payload, botToken);
  if (expected !== hash.toLowerCase()) return json({ error: "bad_signature" }, 401);

  // Telegram gives no email address, so the account is keyed on the Telegram id
  // under a domain that is never deliverable. The card builder skips it.
  const email = `tg${id}@telegram.vizora.tj`;
  const fullName = [payload.first_name, payload.last_name]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" ");
  const metadata = {
    full_name: fullName,
    telegram_id: id,
    telegram_username: String(payload.username ?? ""),
    avatar_url: String(payload.photo_url ?? "")
  };

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  let link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) {
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: metadata
    });
    if (created.error) return json({ error: "sign_in_failed" }, 500);
    link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  } else if (link.data.user?.id) {
    await admin.auth.admin.updateUserById(link.data.user.id, { user_metadata: metadata });
  }

  const tokenHash = link.data?.properties?.hashed_token;
  if (link.error || !tokenHash) return json({ error: "sign_in_failed" }, 500);

  return json({ token_hash: tokenHash });
});

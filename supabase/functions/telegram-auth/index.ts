import { verifyLaunch } from "./verify.ts";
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

  const mini = typeof payload?.initData === "string";
  const action = mini ? payload.action : "";
  const code = mini ? String(payload.code || "").trim().toLowerCase() : "";
  const binding = mini ? payload.binding : null;
  const locale = payload?.lang === "tj" || payload?.lang === "en" ? payload.lang : "ru";
  if (mini) {
    const launch = await verifyLaunch(String(payload.initData), botToken);
    if (!launch) return json({ error: "invalid_launch" }, 401);
    payload = launch;
  } else {
    if (!payload || typeof payload !== "object") return json({error:"bad_request"},400);
    const authDate = Number(payload.auth_date);
    const hash = String(payload.hash ?? "");
    if (!Number.isFinite(authDate) || hash.length !== 64) return json({ error: "bad_request" }, 400);
    if (Math.abs(Date.now() / 1000 - authDate) > 86400) return json({ error: "expired" }, 401);
    const expected = await expectedHash(payload, botToken);
    if (expected !== hash.toLowerCase()) return json({ error: "bad_signature" }, 401);
  }
  const id = Number(payload.id);
  if (!Number.isSafeInteger(id) || id <= 0) return json({error:"invalid_id"},400);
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

  const accounts = admin.from("telegram_mini_accounts");
  const {data: mapping,error: lookupError}=await accounts.select("user_id,contact_phone,contact_at").eq("telegram_id",id).maybeSingle();
  if (lookupError) return json({ error: "unavailable" }, 503);
  const activeCustomer = async (userId: string) => {
    const { data } = await admin.from("profiles").select("role,account_status").eq("id", userId).single();
    return data?.role === "user" && data.account_status === "active";
  };
  if (mapping && !await activeCustomer(mapping.user_id)) return json({ error: "unavailable" }, 403);
  if (action === "status") return json({ linked: !!mapping });
  if (action === "request_code") {
    if (!mapping) return json({ error: "not_linked" }, 409);
    const { data: source } = await admin.auth.admin.getUserById(mapping.user_id);
    if (source.user?.email !== email) return json({ error: "unavailable" }, 403);
    const key = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
    const { data: issued } = await accounts.update({
      link_code: key, link_until: new Date(Date.now() + 180000).toISOString(),
    }).eq("telegram_id", id).eq("user_id", mapping.user_id)
      .or("link_until.is.null,link_until.lt." + new Date(Date.now() + 120000).toISOString())
      .select("user_id").maybeSingle();
    if (!issued) return json({ error: "wait" }, 429);
    const instructions = {
      ru: "Ваш код для привязки Vizora действует 3 минуты. Никому не передавайте его.",
      tj: "Рамзи пайвастшавии Vizora 3 дақиқа эътибор дорад. Ба касе надиҳед.",
      en: "Your Vizora linking code is valid for 3 minutes. Never share it.",
    };
    const sent = await fetch("https://api.telegram.org/bot" + botToken + "/sendMessage", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: id, text: instructions[locale] + "\n<code>" + key + "</code>",
        parse_mode: "HTML", protect_content: true }),
    });
    if (!sent.ok) return json({ error: "delivery_failed" }, 502);
    return json({ sent: true });
  }
  if(action==="phone"){
    const recent = mapping?.contact_at && Date.parse(mapping.contact_at)>Date.now()-60000;
    if(!recent || !mapping?.contact_phone) return json({phone:null});
    const {data:consumed}=await accounts.update({contact_phone:null,contact_at:null})
      .eq("telegram_id",id).eq("contact_at",mapping.contact_at).select("telegram_id").maybeSingle();
    return json({phone:consumed?mapping.contact_phone:null});
  }
  if(action==="bind"){
    if(!/^[a-f0-9]{12}$/.test(code) || !mapping || typeof binding!=="string")return json({error:"missing"},400);
    const {data:source}=await admin.auth.admin.getUserById(mapping.user_id);
    const {data:target,error}=await admin.auth.getUser(binding);
    if(error || source.user?.email!==email || !target.user?.email_confirmed_at ||
       !target.user.email || target.user.email.endsWith("@telegram.vizora.tj") ||
       Date.parse(target.user.last_sign_in_at||"") < Date.now()-120000 || !target.user.last_sign_in_at)
      return json({error:"invalid_binding"},403);

    const {count,error:cardError}=await admin.from("cards").select("id",{count:"exact",head:true}).eq("owner_id",mapping.user_id);
    if(!await activeCustomer(target.user.id) || cardError || count!==0)return json({error:"conflict"},409);
    const {data:linked,error:conflict}=await accounts.update({user_id:target.user.id,link_code:null,link_until:null})
      .eq("link_code",code).gt("link_until",new Date().toISOString())
      .eq("telegram_id",id).eq("user_id",mapping.user_id).select("user_id").single();
    if(conflict || !linked)return json({error:"conflict"},409);
    return json({linked:true});
  }
  if (mini && action !== "login") return json({ error: "invalid_action" }, 400);
  if(mapping){
    const {data}=await admin.auth.admin.getUserById(mapping.user_id);
    const address=data.user?.email;
    if(!address || !data.user?.email_confirmed_at)return json({error:"unavailable"},403);
    const result=await admin.auth.admin.generateLink({type:"magiclink",email:address});
    if(result.error || result.data.user?.id!==mapping.user_id || !result.data.properties?.hashed_token)
      return json({error:"unavailable"},403);
    return json({token_hash:result.data.properties.hashed_token});
  }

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

  if (!await activeCustomer(link.data.user.id)) return json({ error: "unavailable" }, 403);
  // A Telegram login on the website also belongs to the same Mini App account.
  const { error } = await accounts.insert({ telegram_id:id, user_id:link.data.user.id });
  if (error) return json({ error:"retry" }, 409);
  return json({ token_hash: tokenHash });
});


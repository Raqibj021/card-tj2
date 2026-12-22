import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

import { SITE, commands, menu, messages, language, parseCommand, response, shareable } from "./menu.ts";

const token = () => Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const adminKey = () => {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
    return keys.default ?? Object.values(keys)[0];
  } catch { return undefined; }
};
const db = () => createClient(Deno.env.get("SUPABASE_URL")!, adminKey()!, { auth: { persistSession: false } });

async function webhookSecret() {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`vizora-webhook:${token()}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

async function tg(method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  return res.json().catch(() => ({}));
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

type Sender = { id: number; language_code?: string; is_bot?: boolean };
type Message = {
  chat: { id: number; type: string }; from?: Sender; text?: string;
  contact?: { user_id?: number; phone_number: string };
};

async function customer(id: number) {
  const client = db();
  const { data: account, error } = await client.from("telegram_mini_accounts")
    .select("user_id").eq("telegram_id", id).maybeSingle();
  if (error) throw Error("lookup");
  if (!account) return null;
  const { data: profile, error: profileError } = await client.from("profiles").select("role,account_status")
    .eq("id", account.user_id).single();
  if (profileError) throw Error("profile");
  return profile.role === "user" && profile.account_status === "active" ? account.user_id : null;
}

async function cardsFor(id: number) {
  const owner = await customer(id);
  if (!owner) return [];
  const { data, error } = await db().from("cards")
    .select("id,slug,full_name,position,organization_name,visibility,review_status,pending_claim,plan_expires_at")
    .eq("owner_id", owner).order("updated_at", { ascending: false }).limit(30);
  if (error) throw Error("cards");
  return data;
}

async function onInline(q: { id: string; from: Sender }) {
  const copy = messages[language(q.from.language_code)];
  const results = (await cardsFor(q.from.id)).filter(shareable).map(c => {
    const url = SITE + "/card/" + encodeURIComponent(c.slug);
    const description = [c.position, c.organization_name].filter(Boolean).join(" · ");
    return { type: "article", id: String(c.id), title: c.full_name, description,
      input_message_content: { message_text: [c.full_name, description, url].filter(Boolean).join("\n") },
      reply_markup: { inline_keyboard: [[{ text: copy.app, url }]] } };
  });
  await tg("answerInlineQuery", { inline_query_id: q.id, results, is_personal: true, cache_time: 0,
    button: { text: "Vizora", web_app: menu.web_app } });
}

async function onMessage(m: Message) {
  const chat_id = m.chat.id;
  if (m.chat.type !== "private" || !chat_id || m.from?.id !== chat_id || m.from.is_bot) return;
  if (m.contact) {
    if (m.contact.user_id !== chat_id) return;
    const phone = m.contact.phone_number.replace(/\D/g, "");
    if (phone.length >= 7 && phone.length <= 15) {
      await db().from("telegram_mini_accounts").update({ contact_phone: "+" + phone,
        contact_at: new Date().toISOString() }).eq("telegram_id", chat_id);
    }
    return;
  }
  const lang = language(m.from.language_code);
  const command = parseCommand(m.text ?? "");
  if (command === "link") {
    const code = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
    const { data } = await db().from("telegram_mini_accounts").update({
      link_code: code, link_until: new Date(Date.now() + 180000).toISOString(),
    }).eq("telegram_id", chat_id).select("user_id").maybeSingle();
    if (data) {
      await tg("sendMessage", { chat_id, parse_mode: "HTML", protect_content: true,
        text: messages[lang].code + "\n<code>" + code + "</code>" });
      return;
    }
  }
  const cards = command === "start" || command === "help" ? await cardsFor(chat_id) : [];
  if (command === "start") await tg("setChatMenuButton", { chat_id, menu_button: menu });
  const sent = await tg("sendMessage", { chat_id, ...response(lang, command, cards.length > 0, cards.some(shareable)) });
  if (!sent.ok) console.error("Telegram response failed", sent.error_code);
}

// Only the deployment worker can configure this specific bot. Preserve pending updates.
async function configure(req: Request) {
  const worker = Deno.env.get("MAIL_WORKER_SECRET");
  if (!worker || req.headers.get("x-mail-worker-secret") !== worker) return json({ error: "forbidden" }, 403);
  const info = await tg("getMe", {});
  if (info.result?.username !== "vizora_tj_bot") return json({ error: "wrong_bot" }, 409);
  const current = await tg("getWebhookInfo", {});
  const endpoint = Deno.env.get("SUPABASE_URL") + "/functions/v1/telegram-bot";
  if (!current.ok || (current.result.url && current.result.url !== endpoint)) return json({ error: "check_webhook" }, 409);
  const webhook = await tg("setWebhook", { url: endpoint, secret_token: await webhookSecret(),
    allowed_updates: ["message", "callback_query", "inline_query"], drop_pending_updates: false });
  const installed = await tg("setChatMenuButton", { menu_button: menu });
  const locales = ["", "ru", "tg", "en"] as const;
  const results = await Promise.all(locales.map(async language_code => {
    const lang = language(language_code), copy = messages[lang];
    const settings = language_code ? { language_code } : {};
    const expected = commands(lang);
    const registered = await tg("setMyCommands", { ...settings, commands: expected });
    const description = await tg("setMyDescription", { ...settings, description: copy.intro });
    const short = await tg("setMyShortDescription", { ...settings, short_description: copy.short });
    const actual = await tg("getMyCommands", settings);
    return registered.ok && description.ok && short.ok && actual.ok &&
      actual.result?.length === expected.length &&
      expected.every(({command}, index) => actual.result[index].command === command);
  }));
  const after = await tg("getWebhookInfo", {});
  const button = await tg("getChatMenuButton", {});
  const status = {
    webhook: !!webhook.ok && after.result?.url === endpoint,
    menu: !!installed.ok && button.result?.web_app?.url === menu.web_app.url,
    commands: results.every(Boolean), inline: !!info.result.supports_inline_queries, main_app: !!info.result.has_main_web_app,
  };
  return json(status, status.menu && status.webhook && status.commands ? 200 : 502);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ ok: true });
  if (!token()) return json({ error: "unavailable" }, 503);
  if (new URL(req.url).searchParams.has("mini-setup")) return configure(req);
  if (req.headers.get("x-telegram-bot-api-secret-token") !== await webhookSecret()) return json({ error: "forbidden" }, 403);
  const update = await req.json().catch(() => ({}));
  try {
    if (update.inline_query) await onInline(update.inline_query);
    else if (update.callback_query) {
      // Retired buttons cannot initiate any action.
      const q = update.callback_query;
      await tg("answerCallbackQuery", { callback_query_id: q.id, text: messages[language(q.from?.language_code)].expired });
    } else if (update.message) await onMessage(update.message);
  } catch {
    console.error("Unable to process Telegram update");
    return json({ ok: false }, 503);
  }
  return json({ ok: true });
});

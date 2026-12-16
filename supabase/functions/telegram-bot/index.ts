// @vizora_tj_bot webhook.
//  • «/start admin_<code>» — links the admin's Telegram (code made in the admin panel);
//  • buttons under a payment alert — approve / reject as that admin;
//  • any other «/start» — a short hello with a link to create a card.
// Telegram signs every call with the secret_token we give it in setWebhook.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://vizora.tj";
const REASONS = [
  "Чек не читается — пришлите, пожалуйста, чёткое фото или скриншот.",
  "Сумма в чеке не совпадает с суммой к оплате.",
  "Оплата не найдена на счёте. Проверьте номер кошелька и отправьте чек ещё раз."
];
const REASON_LABELS = ["Чек не читается", "Сумма не совпадает", "Оплата не найдена"];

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

const decisionKeyboard = (orderId: string) => ({
  inline_keyboard: [[
    { text: "✅ Одобрить", callback_data: `ap:${orderId}` },
    { text: "✖️ Отклонить", callback_data: `rj:${orderId}` }
  ], [{ text: "Открыть в админке", url: `${SITE}/admin/payments` }]]
});

async function setKeyboard(chatId: number, messageId: number, markup: unknown) {
  await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: messageId, reply_markup: markup });
}

/** Adds the outcome under the alert and removes the buttons. Works for photo captions and text. */
async function closeAlert(msg: Record<string, any>, line: string) {
  const chat_id = msg.chat.id;
  const message_id = msg.message_id;
  const markup = { inline_keyboard: [[{ text: "Открыть в админке", url: `${SITE}/admin/payments` }]] };
  if (msg.caption !== undefined || msg.photo || msg.document) {
    const caption = `${msg.caption ?? ""}\n\n${line}`.slice(0, 1024);
    await tg("editMessageCaption", { chat_id, message_id, caption, reply_markup: markup });
  } else {
    const text = `${msg.text ?? ""}\n\n${line}`.slice(0, 4096);
    await tg("editMessageText", { chat_id, message_id, text, reply_markup: markup, disable_web_page_preview: true });
  }
}

async function onCallback(q: Record<string, any>) {
  const data = String(q.data ?? "");
  const msg = q.message ?? {};
  const chatId = Number(msg.chat?.id);
  const [kind, orderId, extra] = data.split(":");
  const answer = (text: string, alert = false) => tg("answerCallbackQuery", { callback_query_id: q.id, text, show_alert: alert });

  if (!orderId || !chatId) return answer("Кнопка устарела.");
  if (kind === "ap") {
    await setKeyboard(chatId, msg.message_id, { inline_keyboard: [[
      { text: "✅ Да, одобрить и опубликовать", callback_data: `ok:${orderId}` }
    ], [{ text: "← Назад", callback_data: `bk:${orderId}` }]] });
    return answer("Подтвердите одобрение");
  }
  if (kind === "rj") {
    await setKeyboard(chatId, msg.message_id, { inline_keyboard: [
      ...REASON_LABELS.map((label, i) => [{ text: `✖️ ${label}`, callback_data: `rr:${orderId}:${i}` }]),
      [{ text: "← Назад", callback_data: `bk:${orderId}` }]
    ] });
    return answer("Выберите причину — её получит клиент");
  }
  if (kind === "bk") {
    await setKeyboard(chatId, msg.message_id, decisionKeyboard(orderId));
    return answer("");
  }
  if (kind === "ok" || kind === "rr") {
    const reason = kind === "rr" ? REASONS[Number(extra)] ?? REASONS[0] : "";
    const { data: result, error } = await db().rpc("bot_admin_decide", {
      p_chat: chatId, p_order: orderId, p_action: kind === "ok" ? "approve" : "reject", p_reason: reason
    });
    if (error) return answer("Не получилось. Откройте админку.", true);
    const r = result as { ok: boolean; already?: boolean; message: string };
    if (r.ok || r.already) {
      const who = q.from?.first_name ? ` · ${q.from.first_name}` : "";
      const time = new Date().toLocaleString("ru-RU", { timeZone: "Asia/Dushanbe", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
      const line = r.ok
        ? (kind === "ok" ? `✅ Одобрено ${time}${who}` : `✖️ Отклонено ${time}${who}: ${REASON_LABELS[Number(extra)] ?? ""}`)
        : `ℹ️ ${r.message}`;
      await closeAlert(msg, line);
    }
    return answer(r.message, !r.ok);
  }
  return answer("Кнопка устарела.");
}

async function onMessage(m: Record<string, any>) {
  const text = String(m.text ?? "").trim();
  const chatId = Number(m.chat?.id);
  if (!chatId || m.chat?.type !== "private") return;
  const start = /^\/start(?:\s+(\S+))?/.exec(text);
  // the admin link code also works when it is pasted or typed as an ordinary message
  const adminCode = /admin_([a-f0-9]{16,64})/i.exec(text)?.[1];
  if (adminCode) {
    const { data: ok } = await db().rpc("bot_link_admin", {
      p_code: adminCode.toLowerCase(), p_chat: chatId, p_username: m.from?.username ?? ""
    });
    await tg("sendMessage", {
      chat_id: chatId,
      text: ok
        ? "✅ Telegram подключён к админке Vizora.\n\nСюда будут приходить новые оплаты с чеком. Одобрить или отклонить можно прямо здесь — клиент сразу получит ответ."
        : "Ссылка устарела. Откройте админку Vizora и нажмите «Подключить Telegram» ещё раз."
    });
    return;
  }
  if (start) {
    await tg("sendMessage", {
      chat_id: chatId,
      text: "Ассалому алайкум! 👋\n\nЭто бот Vizora.tj — сервиса цифровых визиток со ссылкой, QR-кодом и NFC-картой.\n\nСюда приходят уведомления о вашей визитке: одобрение, оплата, заказ NFC-карт.",
      reply_markup: { inline_keyboard: [[{ text: "Создать визитку за 1 минуту", url: `${SITE}/start` }], [{ text: "Мой кабинет", url: `${SITE}/dashboard` }]] }
    });
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // one-time setup, guarded by a code that only exists in the database
  const setup = url.searchParams.get("setup");
  if (setup) {
    const { data: ok } = await db().rpc("bot_use_setup_code", { p_code: setup });
    if (!ok) return json({ error: "bad code" }, 403);
    const before = await tg("getWebhookInfo", {});
    if (url.searchParams.get("apply") !== "1") return json({ before });
    const set = await tg("setWebhook", {
      url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/telegram-bot`,
      secret_token: await webhookSecret(),
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: true
    });
    return json({ before, set, after: await tg("getWebhookInfo", {}) });
  }

  if (req.method !== "POST") return json({ ok: true });
  if (req.headers.get("x-telegram-bot-api-secret-token") !== await webhookSecret()) return json({ error: "forbidden" }, 403);
  const update = await req.json().catch(() => ({}));
  try {
    if (update.callback_query) await onCallback(update.callback_query);
    else if (update.message) await onMessage(update.message);
  } catch (error) {
    console.error("telegram-bot", error);
  }
  return json({ ok: true });
});

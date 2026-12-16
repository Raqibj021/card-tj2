import { createClient } from "npm:@supabase/supabase-js@2";
import { renderEmail, renderTelegram, type OutboxMessage } from "../_shared/emailTemplates.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" }
  });

const supabaseAdminKey = () => {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
    return keys.default ?? Object.values(keys)[0];
  } catch {
    return undefined;
  }
};

const bundledMailConfig = () => {
  const raw = Deno.env.get("MAIL_PROVIDER") ?? "";
  if (!raw.includes("=")) return {} as Record<string, string>;

  return raw
    .replaceAll("\\n", "\n")
    .split(/\r?\n/)
    .reduce<Record<string, string>>((config, line) => {
      const separator = line.indexOf("=");
      if (separator <= 0) return config;
      const key = line.slice(0, separator).trim();
      const value = line.slice(separator + 1).trim();
      if (key && value) config[key] = value;
      return config;
    }, {});
};

async function deliverWithGoogleAppsScript(
  endpoint: string,
  secret: string,
  message: { to: string; subject: string; html: string; text: string; replyTo: string; referenceId: string }
) {
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "follow",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ secret, ...message })
  });
  const provider = await response.json().catch(() => ({}));
  if (!response.ok || provider.ok !== true) {
    throw new Error(String(provider.error ?? `Google Apps Script HTTP ${response.status}`));
  }
  return String(provider.id ?? `google-${Date.now()}`);
}

async function deliverWithResend(
  apiKey: string,
  from: string,
  message: { to: string; subject: string; html: string; text: string; replyTo: string; referenceId: string }
) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      reply_to: message.replyTo,
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers: { "X-Entity-Ref-ID": message.referenceId }
    })
  });
  const provider = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(String(provider.message ?? `Resend HTTP ${response.status}`));
  return String(provider.id ?? "");
}

/** Accounts made with Telegram login have no mailbox: tg<id>@telegram.vizora.tj. They get the message from the bot. */
const telegramChatId = (recipient: string) => /^tg(\d+)@telegram\.vizora\.tj$/i.exec(recipient)?.[1] ?? null;

async function deliverWithTelegram(
  botToken: string,
  chatId: string,
  post: { text: string; href: string; buttonLabel: string }
) {
  const buttonUrl = /^https:\/\//.test(post.href) ? post.href : null;
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: post.text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      ...(buttonUrl ? { reply_markup: { inline_keyboard: [[{ text: post.buttonLabel, url: buttonUrl }]] } } : {})
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok !== true) {
    throw new Error(`Telegram: ${String(result.description ?? `HTTP ${response.status}`)}`);
  }
  return `telegram-${String(result.result?.message_id ?? Date.now())}`;
}

/** A new payment for an admin who linked Telegram: the receipt itself, the details and decision buttons. */
async function deliverPaymentAlert(
  botToken: string,
  chatId: string,
  // deno-lint-ignore no-explicit-any
  client: any,
  message: OutboxMessage
) {
  const p = message.payload;
  const orderId = String(p.orderId ?? "");
  const lines = String(p.message ?? "").split(" · ").filter(Boolean);
  const caption = [`💳 <b>${escapeTg(String(p.title ?? "Новая оплата"))}</b>`, "", ...lines.map(escapeTg)].join("\n").slice(0, 1000);
  const reply_markup = {
    inline_keyboard: [[
      { text: "✅ Одобрить", callback_data: `ap:${orderId}` },
      { text: "✖️ Отклонить", callback_data: `rj:${orderId}` }
    ], [{ text: "Открыть в админке", url: "https://vizora.tj/admin/payments" }]]
  };
  const receiptPath = String(p.receiptPath ?? "");
  let receiptUrl = "";
  if (receiptPath) {
    const { data } = await client.storage.from("payment-receipts").createSignedUrl(receiptPath, 600);
    receiptUrl = data?.signedUrl ?? "";
  }
  const isPdf = /\.pdf$/i.test(receiptPath);
  const method = receiptUrl ? (isPdf ? "sendDocument" : "sendPhoto") : "sendMessage";
  const body: Record<string, unknown> = { chat_id: chatId, parse_mode: "HTML", reply_markup };
  if (method === "sendMessage") body.text = caption;
  else { body[isPdf ? "document" : "photo"] = receiptUrl; body.caption = caption; }
  let response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
  });
  let result = await response.json().catch(() => ({}));
  if ((!response.ok || result.ok !== true) && method !== "sendMessage") {
    // the photo could not be fetched by Telegram: send the details anyway
    response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, parse_mode: "HTML", reply_markup, text: caption })
    });
    result = await response.json().catch(() => ({}));
  }
  if (!response.ok || result.ok !== true) throw new Error(`Telegram: ${String(result.description ?? `HTTP ${response.status}`)}`);
  return `telegram-${String(result.result?.message_id ?? Date.now())}`;
}

const escapeTg = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const bundled = bundledMailConfig();
  const setting = (name: string) => Deno.env.get(name) ?? bundled[name];
  const expectedSecret = setting("MAIL_WORKER_SECRET");
  const cronSecret = setting("MAIL_CRON_SECRET");
  const provided = request.headers.get("x-mail-worker-secret");
  if (!provided || !((expectedSecret && provided === expectedSecret) || (cronSecret && provided === cronSecret))) {
    return json({ error: "Unauthorized" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = supabaseAdminKey();
  const resendKey = setting("RESEND_API_KEY");
  const googleAppsScriptUrl = setting("GOOGLE_APPS_SCRIPT_URL");
  const googleAppsScriptSecret = setting("GOOGLE_APPS_SCRIPT_SECRET");
  const rawProvider = setting("MAIL_PROVIDER");
  const providerName = (rawProvider?.includes("=") ? bundled.MAIL_PROVIDER : rawProvider)
    ?? (googleAppsScriptUrl ? "google_apps_script" : "resend");
  const from = Deno.env.get("VIZORA_FROM_EMAIL") ?? "Vizora.tj <noreply@vizora.tj>";
  const replyTo = setting("VIZORA_REPLY_TO") ?? "support@vizora.tj";
  const siteUrl = (setting("VIZORA_SITE_URL") ?? "https://vizora.tj").replace(/\/+$/, "");
  const missing: string[] = [];
  if (!supabaseUrl) missing.push("SUPABASE_URL");
  if (!serviceKey) missing.push("SUPABASE_SECRET_KEYS");
  if (providerName === "google_apps_script") {
    if (!googleAppsScriptUrl) missing.push("GOOGLE_APPS_SCRIPT_URL");
    if (!googleAppsScriptSecret) missing.push("GOOGLE_APPS_SCRIPT_SECRET");
  } else if (providerName === "resend") {
    if (!resendKey) missing.push("RESEND_API_KEY");
  } else {
    missing.push("MAIL_PROVIDER (use google_apps_script or resend)");
  }
  if (missing.length) {
    return json({ error: "Email worker is not configured", provider: providerName, missing }, 503);
  }

  const client = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: batch, error: claimError } = await client.rpc("claim_email_batch", {
    batch_size: 20
  });
  if (claimError) return json({ error: claimError.message }, 500);

  let sent = 0;
  let failed = 0;
  for (const row of batch ?? []) {
    const message: OutboxMessage = {
      template_key: String(row.template_key),
      recipient: String(row.recipient),
      subject: row.subject ? String(row.subject) : null,
      payload: (row.payload ?? {}) as Record<string, unknown>
    };
    try {
      const chatId = telegramChatId(message.recipient);
      if (chatId) {
        const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
        if (!botToken) throw new Error("TELEGRAM_BOT_TOKEN is not set");
        const providerMessageId = message.template_key === "admin_new_payment"
          ? await deliverPaymentAlert(botToken, chatId, client, message)
          : await deliverWithTelegram(botToken, chatId, renderTelegram(message, siteUrl));
        const { error } = await client.from("email_outbox").update({
          status: "sent",
          sent_at: new Date().toISOString(),
          locked_at: null,
          last_error: null,
          provider_message_id: providerMessageId
        }).eq("id", row.id);
        if (error) throw error;
        sent += 1;
        continue;
      }
      const rendered = renderEmail(message, siteUrl);
      const delivery = {
        to: message.recipient,
        replyTo,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        referenceId: String(row.id)
      };
      const providerMessageId = providerName === "google_apps_script"
        ? await deliverWithGoogleAppsScript(
          googleAppsScriptUrl as string,
          googleAppsScriptSecret as string,
          delivery
        )
        : await deliverWithResend(resendKey as string, from, delivery);
      const { error } = await client.from("email_outbox").update({
        status: "sent",
        sent_at: new Date().toISOString(),
        locked_at: null,
        last_error: null,
        provider_message_id: providerMessageId
      }).eq("id", row.id);
      if (error) throw error;
      sent += 1;
    } catch (error) {
      const attempts = Number(row.attempts ?? 1);
      const terminal = attempts >= 5;
      await client.from("email_outbox").update({
        status: "failed",
        locked_at: null,
        last_error: error instanceof Error ? error.message.slice(0, 1000) : "Unknown email error",
        next_attempt_at: terminal
          ? null
          : new Date(Date.now() + Math.min(60, 2 ** attempts) * 60_000).toISOString()
      }).eq("id", row.id);
      failed += 1;
    }
  }

  return json({ provider: providerName, claimed: batch?.length ?? 0, sent, failed });
});

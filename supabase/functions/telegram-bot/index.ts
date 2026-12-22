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

const translations = {
 ru:{open:"Открыть Vizora",login:"Войти",create:"Создать визитку",unlinked:"Если визитка уже создана, нажмите «Войти» — приложение привяжет ваш аккаунт. Новую визитку можно создать по кнопке «Создать визитку» (до 31 декабря личная визитка за 5 сомонӣ).",newCard:"Создайте цифровую визитку и делитесь ею по ссылке или QR-коду. До 31 декабря личная визитка стоит всего 5 сомони — нажмите «Создать визитку».",link:"Получить код привязки",help:"Как пользоваться Vizora",description:"Создайте цифровую визитку и делитесь ею по ссылке или QR-коду. В приложении можно выбрать NFC-карту, посмотреть заказы и ответить на заявки. Тарифы в год: Личная 20, Специалист 50, PRO 100 сомони (PRO — с портфолио и товарами).",short:"Цифровые визитки и NFC-карты в Таджикистане • vizora.tj",guide:"Нажмите «Открыть Vizora». Если у вас уже есть аккаунт, выберите «Привязать аккаунт Vizora» до создания визитки. Команда /link выдаёт код на 3 минуты. Для связи с нами откройте раздел «Поддержка».",code:"Код привязки на 3 минуты. Введите его только в приложении этого бота. Никому не передавайте код.",first:"Откройте приложение через /app, затем отправьте /link."},
 tg:{open:"Кушодани Vizora",login:"Ворид",create:"Сохтани визитка",unlinked:"Агар визитка аллакай сохта шуда бошад, «Ворид»-ро пахш кунед — барнома ҳисобро пайваст мекунад. Визиткаи нав бо тугмаи «Сохтани визитка» (то 31 декабр 5 сомонӣ).",newCard:"Визиткаи рақамӣ созед ва онро тавассути пайванд ё рамзи QR фиристед. То 31 декабр визиткаи шахсӣ танҳо 5 сомонӣ — «Сохтани визитка»-ро пахш кунед.",link:"Гирифтани рамзи пайвастшавӣ",help:"Тарзи истифодаи Vizora",description:"Визиткаи рақамӣ созед ва онро тавассути пайванд ё рамзи QR фиристед. Дар барнома корти NFC интихоб кунед, фармоишҳоро бинед ва ба дархостҳо ҷавоб диҳед. Тарифҳо дар як сол: Шахсӣ 20, Мутахассис 50, PRO 100 сомонӣ (PRO — бо портфолио ва маҳсулотҳо).",short:"Визиткаҳои рақамӣ ва кортҳои NFC дар Тоҷикистон • vizora.tj",guide:"«Кушодани Vizora»-ро пахш кунед. Агар ҳисоб дошта бошед, пеш аз сохтани визитка онро пайваст кунед. Фармони /link рамзеро медиҳад, ки 3 дақиқа эътибор дорад. Бо мо тавассути бахши «Дастгирӣ» тамос гиред.",code:"Рамз 3 дақиқа эътибор дорад. Онро танҳо дар барномаи ҳамин бот ворид кунед. Ба касе надиҳед.",first:"Аввал барномаро бо /app кушоед ва баъд /link фиристед."},
 en:{open:"Open Vizora",login:"Sign in",create:"Create a card",unlinked:"If you already have a card, tap “Sign in” and the app will link your account. To make a new card, tap “Create a card” (until December 31 a personal card is 5 somoni).",newCard:"Create your digital business card and share it by link or QR code. Until December 31 a personal card costs only 5 somoni — tap “Create a card”.",link:"Get a linking code",help:"How to use Vizora",description:"Create a digital business card and share it by link or QR code. Choose an NFC card, check orders and respond to leads in the app. Yearly plans: Personal 20, Specialist 50, PRO 100 somoni (PRO includes a portfolio and products).",short:"Digital business cards and NFC cards in Tajikistan • vizora.tj",guide:"Tap Open Vizora. If you already have an account, connect it before creating a card. Use /link for a code valid for three minutes. For assistance, open Support in the app.",code:"Your linking code is valid for 3 minutes. Enter it only in this bot’s app. Never share it.",first:"Open the app with /app first, then send /link."}
};

const menu = {type:"web_app",text:"Vizora",web_app:{url:SITE+"/telegram/"}};
async function onInline(q:Record<string,any>){
 const client=db();
 const {data:account}=await client.from("telegram_mini_accounts").select("user_id").eq("telegram_id",q.from.id).maybeSingle();
 const {data}=account ? await client.from("cards").select("id,slug,full_name,position,organization_name,plan_expires_at")
 .eq("owner_id",account.user_id).eq("review_status","approved").in("visibility",["public","public_organization"]).limit(30):{data:[]};
 const results=(data||[]).filter(c=>c.slug && (!c.plan_expires_at||Date.parse(c.plan_expires_at)>Date.now())).map(c=>{
 const url=SITE+"/card/"+encodeURIComponent(c.slug);
 const description=[c.position,c.organization_name].filter(Boolean).join(" · ");
 return {type:"article",id:String(c.id),title:c.full_name,description,
 input_message_content:{message_text:[c.full_name,description,url].filter(Boolean).join("\n")},
 reply_markup:{inline_keyboard:[[{text:"Vizora • Открыть",url}]]}};
 });
 await tg("answerInlineQuery",{inline_query_id:q.id,results,is_personal:true,cache_time:0,button:{text:"Vizora",web_app:menu.web_app}});
}

async function onMessage(m: Record<string, any>) {
  const text = String(m.text ?? "").trim();
  const chatId = Number(m.chat?.id);
  if (!chatId || m.chat?.type !== "private") return;
  const lang=String(m.from?.language_code||"ru").split("-")[0];
  const copy=lang==="tg"?translations.tg:lang==="en"?translations.en:translations.ru;
  if(text==="/link"){
    const code=crypto.randomUUID().replaceAll("-","").slice(0,12);
    const { data }=await db().from("telegram_mini_accounts").update({
      link_code:code,link_until:new Date(Date.now()+180000).toISOString()
    }).eq("telegram_id",chatId).select("user_id").maybeSingle();
    await tg("sendMessage",{chat_id:chatId,parse_mode:"HTML",text:data?
      copy.code+"\n<code>"+code+"</code>":copy.first});
    return;
  }
  if(m.contact && m.contact.user_id===m.from?.id && m.from.id===chatId){
    const phone=String(m.contact.phone_number||"").replace(/[^0-9]/g,"");
    if(phone.length>=7 && phone.length<=15)await db().from("telegram_mini_accounts")
      .update({contact_phone:"+"+phone,contact_at:new Date().toISOString()}).eq("telegram_id",chatId);
    return;
  }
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
  if (start || text==="/app" || text==="/help") {
    await tg("setChatMenuButton",{chat_id:chatId,menu_button:menu});
    // no card yet → open the card creation page; has a card → open the Vizora mini app
    const client = db();
    const { data: account } = await client.from("telegram_mini_accounts").select("user_id").eq("telegram_id", chatId).maybeSingle();
    const createButton = { text: copy.create, web_app: { url: SITE + "/start" } };
    const loginButton = { text: copy.login, web_app: menu.web_app };
    if (text === "/help") {
      await tg("sendMessage", { chat_id: chatId, text: copy.guide, reply_markup: { inline_keyboard: [[loginButton]] } });
      return;
    }
    if (!account?.user_id) {
      // Telegram is not linked: the card may still exist, so offer login (the app links the account) and creation
      await tg("sendMessage", { chat_id: chatId, text: copy.unlinked, reply_markup: { inline_keyboard: [[loginButton], [createButton]] } });
      return;
    }
    const { count } = await client.from("cards").select("id", { count: "exact", head: true }).eq("owner_id", account.user_id);
    const hasCard = (count ?? 0) > 0;
    await tg("sendMessage", {
      chat_id: chatId,
      text: hasCard ? copy.description : copy.newCard,
      reply_markup: { inline_keyboard: [[hasCard ? loginButton : createButton]] }
    });
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  if(req.method==="POST" && url.searchParams.has("mini-setup")){
    const worker=Deno.env.get("MAIL_WORKER_SECRET");
    if(!worker || req.headers.get("x-mail-worker-secret")!==worker)return json({error:"forbidden"},403);
    const info=await tg("getMe",{});
    if(info.result?.username!=="vizora_tj_bot")return json({error:"wrong_bot"},409);
    const current=await tg("getWebhookInfo",{});
    const endpoint=Deno.env.get("SUPABASE_URL")+"/functions/v1/telegram-bot";
    if(!current.ok || (current.result.url && current.result.url!==endpoint))return json({error:"check_webhook"},409);
    const webhook=await tg("setWebhook",{url:endpoint,secret_token:await webhookSecret(),
      allowed_updates:[...new Set([...(current.result.allowed_updates||[]),"message","callback_query","inline_query"])],drop_pending_updates:false});
    const installed=await tg("setChatMenuButton",{menu_button:menu});
    return json({menu:installed.ok,webhook:webhook.ok,inline:!!info.result.supports_inline_queries,main_app:!!info.result.has_main_web_app},installed.ok&&webhook.ok?200:502);
  }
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
      allowed_updates: ["message", "callback_query", "inline_query"],
      drop_pending_updates: false
    });
    return json({ before, set, after: await tg("getWebhookInfo", {}) });
  }

  if (req.method !== "POST") return json({ ok: true });
  if (req.headers.get("x-telegram-bot-api-secret-token") !== await webhookSecret()) return json({ error: "forbidden" }, 403);
  const update = await req.json().catch(() => ({}));
  try {
    if (update.inline_query) await onInline(update.inline_query);
    else if (update.callback_query) await onCallback(update.callback_query);
    else if (update.message) await onMessage(update.message);
  } catch (error) {
    console.error("telegram-bot", error);
  }
  return json({ ok: true });
});


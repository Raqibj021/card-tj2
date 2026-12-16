export type MailLanguage = "ru" | "tj" | "en";

export interface OutboxMessage {
  template_key: string;
  recipient: string;
  subject?: string | null;
  payload: Record<string, unknown>;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const value = (payload: Record<string, unknown>, key: string, fallback = "") =>
  String(payload[key] ?? fallback);

const escapeHtml = (input: string) =>
  input.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");

const languageOf = (payload: Record<string, unknown>): MailLanguage => {
  const language = String(payload.language ?? "ru");
  return language === "tj" || language === "en" ? language : "ru";
};

const common = {
  ru: { hello: "Здравствуйте", action: "Открыть Vizora", note: "Это автоматическое служебное письмо. Отвечать на него не нужно.", support: "Если Вам нужна помощь, напишите на support@vizora.tj." },
  tj: { hello: "Салом", action: "Кушодани Vizora", note: "Ин мактуби худкори хизматӣ мебошад. Ба он ҷавоб додан лозим нест.", support: "Агар ба Шумо кӯмак лозим бошад, ба support@vizora.tj нависед." },
  en: { hello: "Hello", action: "Open Vizora", note: "This is an automated service email. Please do not reply.", support: "If you need help, contact support@vizora.tj." }
} satisfies Record<MailLanguage, Record<string, string>>;

function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b > 1 && b < 5) return few;
  return many;
}

type Copy = { subject: string; heading: string; body: string; code?: string };

function copyFor(message: OutboxMessage, language: MailLanguage): Copy {
  const p = message.payload;
  const name = value(p, "fullName", value(p, "name"));
  const code = value(p, "code");
  const note = value(p, "note", value(p, "message"));
  const reason = value(p, "reason", note);
  const record = value(p, "number", value(p, "recordNumber"));
  const organization = value(p, "organization");
  const expires = value(p, "expiresAt", value(p, "expiresHours"));
  const plan = value(p, "plan", value(p, "planCode"));
  const slug = value(p, "slug");
  const discount = Number(value(p, "discount", "0")) || 0;
  const views = Number(value(p, "views", "0")) || 0;
  const saves = Number(value(p, "saves", "0")) || 0;
  const contacts = Number(value(p, "contacts", "0")) || 0;

  const dictionary: Record<string, Record<MailLanguage, Copy>> = {
    card_approved: {
      ru: { subject: "🎉 Ваша электронная визитка Vizora одобрена!", heading: "Поздравляем — Ваша визитка в эфире!", body: `Мы проверили и одобрили Вашу электронную визитку. Она уже опубликована и доступна по ссылке${slug ? ` vizora.tj/${slug}` : ""}. Делитесь ею одним касанием: QR-кодом, NFC-картой или ссылкой в WhatsApp, Telegram и Instagram. Новые клиенты сохранят Ваши контакты в телефон за секунду. Спасибо, что выбрали Vizora!` },
      tj: { subject: "🎉 Визиткаи электронии Шумо дар Vizora тасдиқ шуд!", heading: "Табрик — визиткаи Шумо фаъол шуд!", body: `Мо визиткаи электронии Шуморо санҷида, тасдиқ кардем. Он аллакай нашр шудааст ва бо истиноди${slug ? ` vizora.tj/${slug}` : ""} дастрас аст. Онро бо як ламс мубодила кунед: бо QR-код, корти NFC ё истинод дар WhatsApp, Telegram ва Instagram. Мизоҷони нав тамосҳои Шуморо дар як сония ба телефон захира мекунанд. Ташаккур, ки Vizora-ро интихоб кардед!` },
      en: { subject: "🎉 Your Vizora digital business card is approved!", heading: "Congratulations — your card is live!", body: `We have reviewed and approved your digital business card. It is already published${slug ? ` at vizora.tj/${slug}` : ""}. Share it in one tap with a QR code, an NFC card or a link in WhatsApp, Telegram and Instagram. New clients can save your contact to their phone in a second. Thank you for choosing Vizora!` }
    },
    plan_activation: {
      ru: { subject: "Код активации тарифа Vizora", heading: "Оплата подтверждена", body: `Ваш тариф${plan ? ` «${plan}»` : ""} готов к активации. Код действует 7 дней.`, code },
      tj: { subject: "Рамзи фаъолсозии тарофаи Vizora", heading: "Пардохт тасдиқ шуд", body: `Тарофаи Шумо${plan ? ` «${plan}»` : ""} барои фаъолсозӣ омода аст. Рамз 7 рӯз эътибор дорад.`, code },
      en: { subject: "Vizora plan activation code", heading: "Payment confirmed", body: `Your${plan ? ` “${plan}”` : ""} plan is ready for activation. The code is valid for 7 days.`, code }
    },
    payment_confirmed: {
      ru: { subject: "Подтверждение оплаты Vizora", heading: "Мы подтвердили Вашу оплату", body: `Платёж${record ? ` по заказу ${record}` : ""} успешно проверен.` },
      tj: { subject: "Тасдиқи пардохти Vizora", heading: "Пардохти Шумо тасдиқ шуд", body: `Пардохт${record ? ` аз рӯи фармоиши ${record}` : ""} бомуваффақият санҷида шуд.` },
      en: { subject: "Vizora payment confirmation", heading: "Your payment is confirmed", body: `The payment${record ? ` for order ${record}` : ""} has been verified.` }
    },
    payment_rejected: {
      // the reject function sends the admin's text as "reason"
      ru: { subject: "Оплата Vizora не подтверждена", heading: "Оплата не подтверждена", body: (reason ? `Причина: ${reason}\n\n` : "") + "Откройте кабинет и отправьте чек ещё раз — мы проверим его в течение 3 часов." },
      tj: { subject: "Пардохти Vizora тасдиқ нашуд", heading: "Пардохт тасдиқ нашуд", body: (reason ? `Сабаб: ${reason}\n\n` : "") + "Утоқи шахсиро кушоед ва расидро бори дигар фиристед — мо онро дар давоми 3 соат месанҷем." },
      en: { subject: "Vizora payment not confirmed", heading: "Payment not confirmed", body: (reason ? `Reason: ${reason}\n\n` : "") + "Open your dashboard and send the receipt again — we will check it within 3 hours." }
    },
    verification_result: {
      ru: { subject: "Результат проверки Vizora", heading: "Проверка завершена", body: note || "Результат проверки документов доступен в Вашем кабинете." },
      tj: { subject: "Натиҷаи санҷиши Vizora", heading: "Санҷиш анҷом ёфт", body: note || "Натиҷаи санҷиши ҳуҷҷатҳо дар утоқи шахсии Шумо дастрас аст." },
      en: { subject: "Vizora verification result", heading: "Verification completed", body: note || "Your document verification result is available in the dashboard." }
    },
    additional_documents: {
      ru: { subject: "Vizora запрашивает дополнительные документы", heading: "Нужны дополнительные документы", body: note || "Откройте кабинет и загрузите запрошенные документы." },
      tj: { subject: "Vizora ҳуҷҷатҳои иловагӣ дархост мекунад", heading: "Ҳуҷҷатҳои иловагӣ лозиманд", body: note || "Утоқи шахсиро кушоед ва ҳуҷҷатҳои дархостшударо бор кунед." },
      en: { subject: "Vizora requests additional documents", heading: "Additional documents required", body: note || "Open your dashboard and upload the requested documents." }
    },
    organization_invitation: {
      ru: { subject: `Приглашение в ${organization || "организацию Vizora"}`, heading: "Вас пригласили в организацию", body: `${organization || "Организация"} приглашает Вас присоединиться к своей структуре.${expires ? ` Срок действия приглашения: ${expires} ч.` : ""}`, code },
      tj: { subject: `Даъват ба ${organization || "ташкилоти Vizora"}`, heading: "Шуморо ба ташкилот даъват карданд", body: `${organization || "Ташкилот"} Шуморо барои ҳамроҳ шудан ба сохтори худ даъват мекунад.${expires ? ` Муҳлати даъват: ${expires} соат.` : ""}`, code },
      en: { subject: `Invitation to ${organization || "a Vizora organization"}`, heading: "You have been invited", body: `${organization || "An organization"} invites you to join its workspace.${expires ? ` The invitation expires in ${expires} hours.` : ""}`, code }
    },
    data_changed: {
      ru: { subject: "Данные аккаунта Vizora изменены", heading: "Данные обновлены", body: "Данные Вашего профиля были изменены. Если это сделали не Вы, немедленно свяжитесь с поддержкой." },
      tj: { subject: "Маълумоти ҳисоби Vizora тағйир ёфт", heading: "Маълумот нав карда шуд", body: "Маълумоти профили Шумо тағйир дода шуд. Агар ин корро Шумо накарда бошед, фавран бо дастгирӣ тамос гиред." },
      en: { subject: "Your Vizora account data changed", heading: "Profile updated", body: "Your profile information was changed. If this was not you, contact support immediately." }
    },
    plan_expiring: {
      ru: { subject: "Срок тарифа Vizora заканчивается", heading: "Продлите тариф со скидкой", body: `Срок действия тарифа заканчивается${expires ? ` ${expires}` : " в ближайшее время"}.${discount ? `\n\nПродлите сейчас — скидка ${discount}% действует 30 дней до и после окончания срока. Визитка, ссылка и NFC-карта продолжат работать без перерыва.` : ""}` },
      tj: { subject: "Муҳлати тарофаи Vizora ба охир мерасад", heading: "Тарофаро бо тахфиф тамдид кунед", body: `Муҳлати тарофа${expires ? ` ${expires}` : " ба наздикӣ"} ба охир мерасад.${discount ? `\n\nҲозир тамдид кунед — тахфифи ${discount}% 30 рӯз то ва пас аз анҷоми муҳлат амал мекунад. Визитка, истинод ва корти NFC бе танаффус кор мекунанд.` : ""}` },
      en: { subject: "Your Vizora plan is expiring", heading: "Renew with a discount", body: `Your plan expires${expires ? ` on ${expires}` : " soon"}.${discount ? `\n\nRenew now — a ${discount}% discount applies 30 days before and after expiry. Your card, link and NFC card keep working without a break.` : ""}` }
    },
    weekly_report: {
      ru: { subject: `Ваша визитка за неделю: ${views} ${plural(views, "просмотр", "просмотра", "просмотров")}`, heading: "Итоги недели на Vizora", body: `За последние 7 дней Вашу визитку${slug ? ` vizora.tj/${slug}` : ""} открыли ${views} ${plural(views, "раз", "раза", "раз")}.` + (saves ? `\nСохранили контакт: ${saves}.` : "") + (contacts ? `\nНаписали или позвонили: ${contacts}.` : "") + `\n\nЧем чаще Вы делитесь визиткой — в статусе WhatsApp, в шапке Instagram или NFC-картой при встрече, — тем больше новых клиентов.` },
      tj: { subject: `Визиткаи Шумо дар як ҳафта: ${views} тамошо`, heading: "Натиҷаҳои ҳафта дар Vizora", body: `Дар 7 рӯзи охир визиткаи Шуморо${slug ? ` vizora.tj/${slug}` : ""} ${views} маротиба кушоданд.` + (saves ? `\nТамосро захира карданд: ${saves}.` : "") + (contacts ? `\nНавиштанд ё занг заданд: ${contacts}.` : "") + `\n\nҲар қадар зиёдтар визиткаро мубодила кунед — дар статуси WhatsApp, дар профили Instagram ё бо корти NFC ҳангоми вохӯрӣ, — ҳамон қадар мизоҷони нав зиёд мешаванд.` },
      en: { subject: `Your card this week: ${views} views`, heading: "Your week on Vizora", body: `In the last 7 days your card${slug ? ` vizora.tj/${slug}` : ""} was opened ${views} times.` + (saves ? `\nContact saved: ${saves}.` : "") + (contacts ? `\nMessaged or called: ${contacts}.` : "") + `\n\nThe more you share it — in your WhatsApp status, Instagram bio or with an NFC card at meetings — the more new clients you get.` }
    },
    account_blocked: {
      ru: { subject: "Ограничение профиля Vizora", heading: "Профиль ограничен", body: note || "Профиль временно скрыт после проверки или жалобы. Подробности доступны в кабинете." },
      tj: { subject: "Маҳдудияти профили Vizora", heading: "Профил маҳдуд карда шуд", body: note || "Пас аз санҷиш ё шикоят профил муваққатан пинҳон карда шуд. Тафсилот дар утоқи шахсӣ дастрас аст." },
      en: { subject: "Vizora profile restriction", heading: "Profile restricted", body: note || "Your profile was temporarily hidden after a review or report. Details are available in the dashboard." }
    },
    support_reply: {
      ru: { subject: `Ответ поддержки Vizora${record ? ` — ${record}` : ""}`, heading: "Служба поддержки ответила", body: note || "Ответ доступен в Вашем кабинете." },
      tj: { subject: `Ҷавоби дастгирии Vizora${record ? ` — ${record}` : ""}`, heading: "Хадамоти дастгирӣ ҷавоб дод", body: note || "Ҷавоб дар утоқи шахсии Шумо дастрас аст." },
      en: { subject: `Vizora support reply${record ? ` — ${record}` : ""}`, heading: "Support replied", body: note || "The reply is available in your dashboard." }
    },
    service_order_status: {
      ru: { subject: value(p, "title", "Статус заказа Vizora"), heading: value(p, "title", "Статус заказа изменён"), body: note || "Откройте кабинет для просмотра заказа." },
      tj: { subject: "Ҳолати фармоиши Vizora", heading: "Ҳолати фармоиш тағйир ёфт", body: note || "Барои дидани фармоиш утоқи шахсиро кушоед." },
      en: { subject: "Vizora order status", heading: "Order status changed", body: note || "Open your dashboard to view the order." }
    },
    contract_status: {
      ru: { subject: value(p, "title", "Статус договора Vizora"), heading: value(p, "title", "Статус договора изменён"), body: note || "Договор доступен в Вашем кабинете." },
      tj: { subject: "Ҳолати шартномаи Vizora", heading: "Ҳолати шартнома тағйир ёфт", body: note || "Шартнома дар утоқи шахсии Шумо дастрас аст." },
      en: { subject: "Vizora contract status", heading: "Contract status changed", body: note || "The contract is available in your dashboard." }
    }
  };

  return dictionary[message.template_key]?.[language] ?? {
    subject: message.subject || "Vizora.tj",
    heading: value(p, "title", "Vizora.tj"),
    body: note || (language === "tj" ? "Шумо огоҳиномаи нави хизматӣ доред." : language === "en" ? "You have a new service notification." : "У Вас новое служебное уведомление.")
  };
}

function buttonFor(key: string, language: MailLanguage, fallback: string) {
  const labels: Record<string, Record<MailLanguage, string>> = {
    card_approved: { ru: "Открыть мою визитку", tj: "Кушодани визиткаи ман", en: "Open my card" },
    weekly_report: { ru: "Смотреть статистику", tj: "Дидани омор", en: "See statistics" },
    plan_expiring: { ru: "Продлить со скидкой", tj: "Тамдид бо тахфиф", en: "Renew with discount" }
  };
  return labels[key]?.[language] ?? fallback;
}

export function renderEmail(message: OutboxMessage, siteUrl: string): RenderedEmail {
  const language = languageOf(message.payload);
  const labels = common[language];
  const copy = copyFor(message, language);
  const name = value(message.payload, "fullName", value(message.payload, "name"));
  const actionUrl = value(message.payload, "actionUrl", "/dashboard");
  const buttonLabel = buttonFor(message.template_key, language, labels.action);
  const href = actionUrl.startsWith("http") ? actionUrl : `${siteUrl.replace(/\/$/, "")}${actionUrl}`;
  const greeting = name ? `${labels.hello}, ${name}!` : `${labels.hello}!`;
  const codeBlock = copy.code
    ? `<div style="margin:24px 0;border:1px solid #bfdbfe;border-radius:14px;background:#eff6ff;padding:18px;text-align:center;font-size:24px;font-weight:800;letter-spacing:.08em;color:#0f3b72">${escapeHtml(copy.code)}</div>`
    : "";
  const text = `${greeting}\n\n${copy.heading}\n${copy.body}${copy.code ? `\n\n${copy.code}` : ""}\n\n${href}\n\n${labels.note}\n${labels.support}`;
  const html = `<!doctype html><html lang="${language}"><body style="margin:0;background:#f2f6fb;padding:24px;font-family:Arial,sans-serif;color:#142033"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;overflow:hidden;border:1px solid #dce6f1;border-radius:22px;background:#fff"><tr><td style="background:#07182c;padding:25px 30px;color:#fff"><div style="font-size:23px;font-weight:800;letter-spacing:.04em">VIZORA<span style="color:#4f9cff">.TJ</span></div><div style="margin-top:5px;color:#9db3ce;font-size:12px">Digital identity platform</div></td></tr><tr><td style="padding:32px 30px"><p style="margin:0 0 20px;color:#53657a;font-size:15px">${escapeHtml(greeting)}</p><h1 style="margin:0;color:#101b2b;font-size:25px;line-height:1.25">${escapeHtml(copy.heading)}</h1><p style="margin:15px 0 0;color:#526276;font-size:15px;line-height:1.7">${escapeHtml(copy.body).replaceAll("\n", "<br>")}</p>${codeBlock}<a href="${escapeHtml(href)}" style="display:inline-block;margin-top:25px;border-radius:12px;background:#1478eb;padding:13px 20px;color:#fff;font-size:14px;font-weight:700;text-decoration:none">${escapeHtml(buttonLabel)}</a></td></tr><tr><td style="border-top:1px solid #e6edf5;padding:21px 30px;color:#8290a2;font-size:11px;line-height:1.65">${escapeHtml(labels.note)}<br>${escapeHtml(labels.support)}</td></tr></table></td></tr></table></body></html>`;
  return { subject: message.subject || copy.subject, html, text };
}

/** The same message as a short Telegram post: heading, text and one button. */
export function renderTelegram(message: OutboxMessage, siteUrl: string) {
  const language = languageOf(message.payload);
  const labels = common[language];
  const copy = copyFor(message, language);
  const actionUrl = value(message.payload, "actionUrl", "/dashboard");
  const href = actionUrl.startsWith("http") ? actionUrl : `${siteUrl.replace(/\/$/, "")}${actionUrl}`;
  const buttonLabel = buttonFor(message.template_key, language, labels.action);
  const body = [copy.body, copy.code].filter(Boolean).join("\n\n");
  // a template without its own heading falls back to "Vizora.tj"; the subject says more
  const heading = copy.heading === "Vizora.tj" && message.subject ? message.subject.replace(/ — Vizora\.tj$/, "") : copy.heading;
  const text = `<b>${escapeHtml(heading)}</b>\n\n${escapeHtml(body)}`.slice(0, 3900);
  return { text, href, buttonLabel };
}

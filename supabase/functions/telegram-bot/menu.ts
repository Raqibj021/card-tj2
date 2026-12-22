// Telegram uses "tg" for Tajik. The site uses "tj".
export const SITE = "https://vizora.tj";
export const menu = { type: "web_app", text: "Vizora", web_app: { url: SITE + "/telegram/" } };
export const messages = {
  ru: {
    start: "Главное меню", app: "Открыть Vizora", create: "Создать визитку", login: "Войти в Vizora",
    card: "Моя визитка", qr: "QR-код", orders: "Заказы", support: "Поддержка", link: "Код для привязки аккаунта", help: "Как пользоваться",
    intro: "Добро пожаловать в Vizora!\n\nСоздайте цифровую визитку или войдите, если вы уже пользуетесь сайтом. После публикации делитесь визиткой по ссылке, QR-коду или через NFC.",
    home: "Ваша Vizora\n\nОткройте визитку, чтобы показать QR-код, отправить ссылку или обновить контакты.",
    guide: "Впервые здесь? Нажмите «Создать визитку». Если вы уже входили через Telegram, выберите «Войти в Vizora».\n\nДля аккаунта с паролем откройте вход, выберите привязку и запросите код командой /link. Пароль и код вводите только в мини-приложении.\n\nQR-код доступен после публикации. Вопросы можно отправить через «Поддержку».",
    code: "Код действует 3 минуты. Введите его только в приложении этого бота. Никому не сообщайте код.",
    first: "Сначала откройте вход в Vizora. Затем вернитесь в чат и отправьте /link.",
    expired: "Кнопка устарела. Откройте /start.", other: "Выберите действие ниже. Чтобы задать вопрос, откройте поддержку.",
    short: "Цифровые визитки и NFC-карты Vizora в Таджикистане.",
  },
  tg: {
    start: "Менюи асосӣ", app: "Кушодани Vizora", create: "Сохтани визитка", login: "Вуруд ба Vizora",
    card: "Визиткаи ман", qr: "Рамзи QR", orders: "Фармоишҳо", support: "Дастгирӣ", link: "Рамз барои пайваст кардани ҳисоб", help: "Тарзи истифода",
    intro: "Хуш омадед ба Vizora!\n\nВизиткаи рақамӣ созед ё ба ҳисоби мавҷудаи худ ворид шавед. Пас аз нашр визиткаро тавассути пайванд, рамзи QR ё NFC мубодила кунед.",
    home: "Vizora-и шумо\n\nВизиткаро кушоед, то рамзи QR-ро нишон диҳед, пайвандро фиристед ё маълумоти тамосро нав кунед.",
    guide: "Бори аввал ин ҷоед? «Сохтани визитка»-ро пахш кунед. Агар қаблан бо Telegram ворид шуда бошед, «Вуруд ба Vizora»-ро интихоб кунед.\n\nБарои ҳисоби дорои ниҳонвожа ҳангоми вуруд пайваст кардани ҳисобро интихоб кунед ва бо фармони /link рамз гиред. Рамз ва ниҳонвожаро танҳо дар минибарнома ворид кунед.\n\nРамзи QR пас аз нашр дастрас мешавад. Саволҳоро ба бахши «Дастгирӣ» фиристед.",
    code: "Рамз 3 дақиқа эътибор дорад. Онро танҳо дар барномаи ҳамин бот ворид кунед. Ба касе надиҳед.",
    first: "Аввал ба Vizora ворид шавед. Сипас ба чат баргашта, /link фиристед.",
    expired: "Тугма дигар фаъол нест. /start-ро кушоед.", other: "Амалро интихоб кунед. Барои савол ба бахши дастгирӣ гузаред.",
    short: "Визиткаҳои рақамӣ ва кортҳои NFC-и Vizora дар Тоҷикистон.",
  },
  en: {
    start: "Main menu", app: "Open Vizora", create: "Create a card", login: "Sign in to Vizora",
    card: "My card", qr: "QR code", orders: "Orders", support: "Support", link: "Account linking code", help: "How to use Vizora",
    intro: "Welcome to Vizora!\n\nCreate a digital business card or sign in to your existing account. Once published, share your card by link, QR code or NFC.",
    home: "Your Vizora\n\nOpen your card to show a QR code, share a link or update your contact details.",
    guide: "New here? Choose Create a card. If you’ve used Telegram to sign in before, choose Sign in to Vizora.\n\nFor a password account, open Sign in, choose Connect and use /link in the chat. Enter your password and code only in the mini app.\n\nQR codes are available after publication. Contact us via Support.",
    code: "This code is valid for 3 minutes. Enter it only in this bot’s app. Never share it.",
    first: "Open Sign in to Vizora first, then return to this chat and send /link.",
    expired: "This button has expired. Open /start.", other: "Choose an action below. To ask a question, open Support.",
    short: "Digital business cards and NFC cards by Vizora in Tajikistan.",
  },
};
export type Lang = keyof typeof messages;
export function language(locale = ""): Lang {
  const lang = locale.toLowerCase().split(/[-_]/)[0];
  return lang === "tg" || lang === "en" ? lang : "ru";
}
const views = ["app", "create", "login", "card", "qr", "orders", "support"] as const;
type View = typeof views[number];
const actions = ["start", ...views, "link", "help"] as const;
export function commands(lang: Lang) {
  return actions.map(command => ({ command, description: messages[lang][command] }));
}
export function parseCommand(text: string) {
  const match = /^\/([a-z]+)(?:@vizora_tj_bot)?(?:\s+([a-z_0-9-]+))?$/i.exec(text.trim());
  if (!match) return;
  const name = match[1].toLowerCase(), arg = match[2]?.toLowerCase();
  return actions.find(x => x === (name === "start" && views.some(v => v === arg) ? arg : name));
}
export function response(lang: Lang, command: ReturnType<typeof parseCommand>, hasCard: boolean, live: boolean) {
  const copy = messages[lang];
  const button = (view: View) => ({
    text: copy[view],
    web_app: { url: SITE + "/telegram/?view=" + view + "&lang=" + (lang === "tg" ? "tj" : lang) },
  });
  const keyboard = hasCard
    ? [[button("card"), ...(live ? [button("qr")] : [])], [button("orders"), button("support")]]
    : [[button("create")], [button("login")], [button("support")]];
  const direct = views.find(view => view === command);
  const text = command === "help" ? copy.guide : command === "link" ? copy.first :
    direct ? copy[direct] : !command ? copy.other : hasCard ? copy.home : copy.intro;
  return { text, reply_markup: { inline_keyboard: direct ? [[button(direct)]] :
    command === "link" ? [[button("login")]] : keyboard } };
}
export function shareable(card: {
  slug: string; review_status: string; visibility: string; pending_claim: boolean | null; plan_expires_at: string | null;
}) {
  return !!card.slug && card.review_status === "approved" && !card.pending_claim &&
    ["public", "public_organization"].includes(card.visibility) &&
    (!card.plan_expires_at || Date.parse(card.plan_expires_at) > Date.now());
}

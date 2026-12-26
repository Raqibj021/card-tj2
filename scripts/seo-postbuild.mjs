// Runs after `vite build`. GitHub Pages has no server-side rewrites, so every
// address except "/" used to answer with HTTP 404 and search engines ignored
// it. This script writes a real HTML file for each public page (with its own
// title, description and social preview tags) and generates sitemap.xml.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const SITE = "https://vizora.tj";
const DIST = process.argv[2] ?? "dist";

// file: where the page is written inside dist. url: the canonical address.
// index: false keeps the page out of search results and the sitemap.
const pages = [
  {
    file: "pay/index.html", h1: "Vizora Pay — NFC-оплата и оплата по QR-коду в Таджикистане", url: "/pay/",
    title: "NFC-оплата и QR-таблички для бизнеса в Таджикистане — Vizora Pay",
    description: "Закажите NFC-таблички для безналичной оплаты в Душанбе и Таджикистане. Клиенты прикладывают телефон или сканируют QR-код, выбирают DC Next или Alif Bank и переводят деньги на ваш счёт.",
    extraHtml: '<h2>Как работает Vizora Pay</h2><p>Прикосновение к NFC-метке или сканирование QR-кода открывает страницу оплаты. Покупатель выбирает подключённый банк и подтверждает перевод в банковском приложении. Vizora Pay не является банком или платёжным терминалом.</p><h2>NFC-таблички, карты и наклейки для магазинов</h2><p>Для магазинов, кафе, рынков и сферы услуг доступны NFC-таблички, NFC-карты и наклейки с QR-кодом. Поддерживаются DC Next и Alif Bank.</p><p lang="tg">Vizora Pay — пардохт тавассути NFC ва QR-рамз дар Тоҷикистон. Лавҳаҳои NFC барои мағозаҳо ва соҳибкорон дар Душанбе.</p><p lang="en">NFC and QR payment signs for businesses in Dushanbe, Tajikistan.</p><p><a href="/pay/order">Заказать NFC-табличку для оплаты</a></p>'
  },
  {
    file: "directory.html", h1: "Найдите нужного специалиста", url: "/directory",
    title: "Каталог специалистов Таджикистана — Vizora.tj",
    description: "Проверенные специалисты и компании Таджикистана: врачи, юристы, переводчики, преподаватели, мастера, дизайнеры. Контакты в одной электронной визитке."
  },
  {
    file: "organizations.html", h1: "Вся структура организации — в одном QR-коде", url: "/organizations",
    title: "Электронные визитки для организаций — Vizora.tj",
    description: "Визитки сотрудников, структура подразделений и общий QR-код организации. Тарифы от 200 сомони в год для компаний, вузов и учреждений Таджикистана."
  },
  {
    file: "services/index.html", h1: "Выберите нужное решение", url: "/services/",
    title: "Услуги Vizora.tj — дизайн визиток, NFC-карты, QR-таблички",
    description: "Индивидуальный дизайн визитки, визитки организации под ключ, NFC-карты и NFC/QR-таблички для офиса и бизнеса в Таджикистане."
  },
  {
    file: "services/custom-design.html", h1: "Индивидуальный дизайн визитки", url: "/services/custom-design",
    title: "Индивидуальный дизайн визитки — Vizora.tj",
    description: "Уникальный электронный и печатный дизайн визитки под ваш стиль и профессию."
  },
  {
    file: "services/organization-turnkey.html", h1: "Визитки организации под ключ", url: "/services/organization-turnkey",
    title: "Визитки организации под ключ — Vizora.tj",
    description: "Единое оформление, создание и подключение электронных визиток всей команды."
  },
  {
    file: "services/nfc-cards.html", h1: "NFC-карты", url: "/services/nfc-cards",
    title: "NFC-карты в Таджикистане — Vizora.tj",
    description: "Фирменные NFC-карты Vizora: электронная визитка открывается одним касанием телефона."
  },
  {
    file: "services/nfc-qr-signs.html", h1: "NFC- и QR-таблички", url: "/services/nfc-qr-signs",
    title: "NFC- и QR-таблички — Vizora.tj",
    description: "Настольные, настенные и компактные NFC- и QR-таблички для офиса и бизнеса."
  },
  {
    file: "about.html", h1: "Меня зовут Ракибджон!", url: "/about",
    title: "О Vizora.tj — история создания платформы цифровых визиток",
    description: "Как появилась Vizora.tj — платформа электронных визиток, созданная в Душанбе для специалистов, компаний и организаций Таджикистана."
  },
  {
    file: "create.html", h1: "Создайте визитку под свой стиль", url: "/create",
    title: "Создать электронную визитку онлайн — Vizora.tj",
    description: "Заполните данные, выберите дизайн и получите электронную визитку с персональной ссылкой и QR-кодом."
  },
  {
    file: "support.html", h1: "Связь с менеджером", url: "/support",
    title: "Поддержка Vizora.tj — связь с менеджером",
    description: "Вопросы по визиткам, тарифам, оплате и регистрации организаций — напишите менеджеру Vizora.tj."
  },
  {
    file: "privacy.html", h1: "Политика конфиденциальности", url: "/privacy",
    title: "Политика конфиденциальности — Vizora.tj",
    description: "Какие данные собирает Vizora.tj, зачем они нужны, кому передаются и как удалить свою визитку и аккаунт."
  },
  {
    file: "terms.html", h1: "Пользовательское соглашение", url: "/terms",
    title: "Пользовательское соглашение — Vizora.tj",
    description: "Правила пользования платформой электронных визиток Vizora.tj: аккаунт, содержание визитки, тарифы и ответственность."
  },
  {
    file: "start.html", h1: "Создайте цифровую визитку за 1 минуту", url: "/start",
    title: "Цифровая визитка за 1 минуту — Vizora.tj",
    description: "Ответьте на несколько вопросов — и получите цифровую визитку со ссылкой, QR-кодом и NFC. Личная — 20 сомони в год, Специалист в каталоге — 50 сомони в год."
  },
  { file: "free.html", url: "/free", title: "Цифровая визитка за 1 минуту — Vizora.tj", description: "Создайте цифровую визитку со ссылкой, QR-кодом и NFC за 1 минуту.", index: false },
  { file: "invite.html", url: "/invite", title: "Пригласите друзей — Vizora.tj", description: "Поделитесь Vizora.tj с коллегами и друзьями.", index: false },
  { file: "print-card.html", url: "/print-card", title: "Конструктор печатной визитки — Vizora.tj", description: "Соберите макет печатной визитки с QR-кодом на электронный профиль Vizora.", index: false },
  { file: "login.html", url: "/login", title: "Вход — Vizora.tj", description: "Вход в личный кабинет Vizora.tj.", index: false },
  { file: "register.html", url: "/register", title: "Регистрация — Vizora.tj", description: "Регистрация в Vizora.tj.", index: false },
  { file: "forgot-password.html", url: "/forgot-password", title: "Восстановление пароля — Vizora.tj", description: "Восстановление пароля Vizora.tj.", index: false },
  { file: "reset-password.html", url: "/reset-password", title: "Новый пароль — Vizora.tj", description: "Смена пароля Vizora.tj.", index: false }
];

const escapeHtml = (value) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const replaceOnce = (html, pattern, replacement, label) => {
  if (!pattern.test(html)) throw new Error(`seo-postbuild: index.html has no ${label}`);
  return html.replace(pattern, () => replacement);
};

const template = readFileSync(join(DIST, "index.html"), "utf8");

// The app draws every page with JavaScript, so the HTML that search engines
// download used to hold an empty <div id="root">. Yandex in particular reads
// little beyond that. Each public page now ships a short static version of
// its heading, intro and main links inside #root; React replaces it on load.
const home = {
  h1: "Ваша цифровая визитка",
  description: "Контакты и соцсети в одном профиле. Поделитесь им через QR, NFC или ссылку. Vizora.tj — электронные визитки для специалистов и компаний Таджикистана."
};
const navLinks = [
  ["/", "Главная"],
  ["/create", "Создать визитку"],
  ["/directory", "Каталог специалистов"],
  ["/organizations", "Для организаций"],
  ["/services/", "Услуги"],
  ["/pay/", "Vizora Pay — NFC-оплата и QR-таблички"],
  ["/services/nfc-cards", "NFC-карты"],
  ["/start", "Цифровая визитка за 1 минуту"],
  ["/about", "О Vizora.tj"],
  ["/support", "Поддержка"]
];
const bootSplash = [
  `<div class="boot-splash" aria-hidden="true">`,
  `<img class="boot-logo-light" src="/brand/vizora-logo-card-transparent.png" alt="" width="250" height="54" decoding="async" fetchpriority="high">`,
  `<img class="boot-logo-dark" src="/brand/vizora-logo-white.png" alt="" width="250" height="54" decoding="async">`,
  `</div>`
].join("");
const staticContent = (h1, description, extraHtml = "") => bootSplash + [
  `<div class="seo-static" style="max-width:720px;margin:0 auto;padding:32px 20px;font-family:system-ui,sans-serif;line-height:1.5">`,
  `<p><a href="/">Vizora.tj</a></p>`,
  `<h1>${escapeHtml(h1)}</h1>`,
  `<p>${escapeHtml(description)}</p>`,
  extraHtml,
  `<nav aria-label="Разделы Vizora.tj"><ul>`,
  ...navLinks.map(([href, label]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`),
  `</ul></nav>`,
  `</div>`
].join("");
const withStaticContent = (html, h1, description, extraHtml = "") =>
  replaceOnce(html, /<div id="root"><\/div>/, `<div id="root">${staticContent(h1, description, extraHtml)}</div>`, "empty #root");

// Specialty pages: one page per catalog category, so that a search for a
// profession ("стоматолог Душанбе") can lead to Vizora. They list only the
// specialty, city, services and a short description of each verified
// specialist, with a link that opens the card on Vizora. Names, phones,
// e-mails and links stay out of the page: the owner decided that contacts
// must not appear in search engines, only on the card a visitor opens.
// Card pages themselves answer search engines with 404, so they stay out.
const specialtyCategories = [
  { slug: "medicine", h1: "Врачи и клиники в Таджикистане", text: "Проверенные врачи, клиники и медицинские услуги." },
  { slug: "law", h1: "Юристы и адвокаты в Таджикистане", text: "Юристы и профессиональная правовая помощь." },
  { slug: "translation", h1: "Переводчики в Таджикистане", text: "Переводчики и профессиональные языковые услуги." },
  { slug: "education", h1: "Преподаватели и репетиторы в Таджикистане", text: "Преподаватели, репетиторы и образовательные центры." },
  { slug: "repair", h1: "Мастера по ремонту в Таджикистане", text: "Мастера по ремонту и техническому обслуживанию." },
  { slug: "photo-design", h1: "Фотографы и дизайнеры в Таджикистане", text: "Фотографы, дизайнеры и творческие специалисты." },
  { slug: "companies", h1: "Компании и услуги для бизнеса в Таджикистане", text: "Компании и профессиональные услуги для бизнеса." },
  { slug: "other", h1: "Специалисты в Таджикистане", text: "Предприниматели, IT, SMM, логистика и другие специалисты." }
];

const readEnv = (name) => {
  if (process.env[name]) return process.env[name];
  if (!existsSync(".env.production")) return "";
  const line = readFileSync(".env.production", "utf8").split(/\r?\n/).find((item) => item.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") : "";
};

// Removes anything that could be a way to reach the person.
const stripContacts = (value) => String(value ?? "")
  .replace(/https?:\/\/\S+|www\.\S+/gi, "")
  .replace(/\S+@\S+/g, "")
  .replace(/@[\w.]+/g, "")
  .replace(/\+?\d[\d\s()-]{5,}\d/g, "")
  .replace(/\s+/g, " ")
  .trim();
const shorten = (value, max) => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);

// The same public rows the catalog page shows, read with the site's public key.
const loadSpecialists = async () => {
  const url = readEnv("VITE_SUPABASE_URL");
  const key = readEnv("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) {
    console.warn("seo-postbuild: no Supabase settings, specialty pages are written empty");
    return [];
  }
  const query = new URLSearchParams({
    select: "slug,specialist_title,specialist_city,specialist_tags,specialist_summary,profession_categories(slug)",
    review_status: "eq.approved",
    visibility: "in.(public,public_organization)",
    directory_hidden: "eq.false",
    directory_removed_at: "is.null",
    profession_category_id: "not.is.null",
    specialist_title: "neq.",
    specialist_summary: "neq.",
    order: "published_at.desc"
  });
  try {
    const response = await fetch(`${url}/rest/v1/cards?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20_000)
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = await response.json();
    return rows.map((row) => {
      const relation = Array.isArray(row.profession_categories) ? row.profession_categories[0] : row.profession_categories;
      return {
        category: String(relation?.slug ?? ""),
        slug: String(row.slug ?? ""),
        title: shorten(stripContacts(row.specialist_title), 80),
        city: shorten(stripContacts(row.specialist_city), 40),
        tags: (Array.isArray(row.specialist_tags) ? row.specialist_tags : []).map(stripContacts).filter(Boolean).slice(0, 8),
        summary: shorten(stripContacts(row.specialist_summary), 220)
      };
    }).filter((item) => item.title);
  } catch (error) {
    // A failed read must never stop the deploy: the pages are written without the list.
    console.warn(`seo-postbuild: could not read the catalog (${error.message}), specialty pages are written empty`);
    return [];
  }
};

const specialistList = (items) => items.length
  ? `<ul>${items.map((item) => `<li><strong>${escapeHtml(item.title)}</strong>${item.city ? `, ${escapeHtml(item.city)}` : ""}${item.tags.length ? ` — ${escapeHtml(item.tags.join(", "))}` : ""}${item.summary ? `<br>${escapeHtml(item.summary)}` : ""}${item.slug ? `<br><a href="/${encodeURIComponent(item.slug)}?profile=specialist" rel="nofollow">Открыть визитку и контакты</a>` : ""}</li>`).join("")}</ul>`
  : `<p>Специалисты этой категории скоро появятся в каталоге.</p>`;

const specialists = await loadSpecialists();
const specialtyPages = specialtyCategories.map((category) => {
  const items = specialists.filter((item) => item.category === category.slug);
  return {
    file: `specialists/${category.slug}.html`,
    url: `/specialists/${category.slug}`,
    h1: category.h1,
    title: `${category.h1} — каталог Vizora.tj`,
    description: `${category.text} Проверенные профили специалистов в каталоге Vizora.tj.`,
    extraHtml: `<h2>Специалисты в каталоге</h2>${specialistList(items)}<p><a href="/directory">Весь каталог специалистов</a></p>`,
    // An empty category stays out of search until someone is published in it.
    index: items.length > 0
  };
});
pages.push(...specialtyPages);

const categoryLinks = `<h2>Специальности</h2><ul>${specialtyPages.map((page) => `<li><a href="${page.url}">${escapeHtml(page.h1)}</a></li>`).join("")}</ul>`;
const directoryPage = pages.find((page) => page.url === "/directory");
if (directoryPage) directoryPage.extraHtml = categoryLinks;


for (const page of pages) {
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const url = `${SITE}${page.url}`;
  let html = template;
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${title}</title>`, "<title>");
  html = replaceOnce(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${description}" />`, "description");
  html = replaceOnce(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`, "canonical link");
  html = replaceOnce(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${url}" />`, "og:url");
  html = replaceOnce(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${title}" />`, "og:title");
  html = replaceOnce(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${description}" />`, "og:description");
  if (page.h1) html = withStaticContent(html, page.h1, page.description, page.extraHtml);
  if (page.url === "/pay/") {
    html = html.replace('href="/vizora.webmanifest"', 'href="/pay/manifest.webmanifest"').replace('href="/icons/vizora-192.png"', 'href="/pay/icons/pay-192.png"');
  }
  if (page.index === false) {
    html = replaceOnce(html, /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/, `<meta name="robots" content="noindex, follow" />`, "robots meta");
  }
  const target = join(DIST, page.file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
}

// The home page is the template itself, so it is rewritten last.
writeFileSync(join(DIST, "index.html"), withStaticContent(template, home.h1, home.description));

const today = new Date().toISOString().slice(0, 10);
const urls = ["/", ...pages.filter((page) => page.index !== false).map((page) => page.url)];
const sitemap = [
  `<?xml version="1.0" encoding="UTF-8"?>`,
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
  ...urls.map((url) => `  <url><loc>${SITE}${url}</loc><lastmod>${today}</lastmod></url>`),
  `</urlset>`,
  ""
].join("\n");
writeFileSync(join(DIST, "sitemap.xml"), sitemap);

console.log(`seo-postbuild: wrote ${pages.length} pages (${specialists.length} specialists on specialty pages) and sitemap.xml with ${urls.length} URLs`);

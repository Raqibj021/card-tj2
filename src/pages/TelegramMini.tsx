import BrandLogo from "../components/BrandLogo";
import QRCode from "qrcode";
import { useRef, useEffect, useState, type ReactNode } from "react";
import { Navigate, Link, useLocation, useNavigate } from "react-router";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Headphones,
  House,
  Bell,
  Eye,
  Check,
  Copy,
  QrCode,
  Pencil,
  X,
  ChevronRight,
  Package,
  Plus,
  Send,
  SmartphoneNfc,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { mini, enter, bind, inside, contact, linked, requestCode } from "../lib/telegramMini";
import { supabase } from "../lib/supabase";
import { allowedInMini, miniDestination } from "../lib/miniRoutes";
import "./TelegramMini.css";

const words = {
  ru: [
    "Главная",
    "Визитка",
    "Поиск",
    "Заказы",
    "Моя визитка",
    "Создать визитку",
    "Поделиться",
    "Просмотры",
    "NFC-карты",
    "Специалисты",
    "Организации",
    "Лиды",
    "Пригласить",
    "Поддержка",
    "Уведомления",
    "Привязать аккаунт Vizora",
    "Войти и привязать",
    "Не удалось войти. Откройте приложение заново через бота.",
    "Открыть бота",
    "Проверьте почту, пароль и срок действия кода. Уже привязанный аккаунт подключить повторно нельзя.",
    "Подставить номер из Telegram",
    "Введите номер вручную",
    "Войти через Telegram",
    "Оплата цифровой визитки в Telegram пока недоступна.",
    "Назад",
    "Пароль",
    "В следующий раз этот Telegram откроет ваш аккаунт Vizora.",
    "Повторить",
  ],
  tj: [
    "Асосӣ",
    "Визитка",
    "Ҷустуҷӯ",
    "Фармоишҳо",
    "Визиткаи ман",
    "Сохтани визитка",
    "Фиристодан",
    "Боздидҳо",
    "Кортҳои NFC",
    "Мутахассисон",
    "Ташкилотҳо",
    "Дархостҳо",
    "Даъват кардан",
    "Дастгирӣ",
    "Огоҳиҳо",
    "Пайваст кардани ҳисоби Vizora",
    "Ворид шудан ва пайваст кардан",
    "Воридшавӣ нашуд. Барномаро аз бот боз кушоед.",
    "Кушодани бот",
    "Почта, ниҳонвожа ва рамзро санҷед. Ҳисоб набояд қаблан пайваст шуда бошад.",
    "Рақам аз Telegram",
    "Рақамро ворид кунед",
    "Вуруд бо Telegram",
    "Пардохти визиткаи рақамӣ дар Telegram ҳоло дастрас нест.",
    "Бозгашт",
    "Рамз",
    "Минбаъд ин Telegram ҳисоби Vizora-и шуморо мекушояд.",
    "Такрор",
  ],
  en: [
    "Home",
    "Card",
    "Search",
    "Orders",
    "My card",
    "Create card",
    "Share",
    "Views",
    "NFC cards",
    "Specialists",
    "Organizations",
    "Leads",
    "Invite",
    "Support",
    "Notifications",
    "Connect Vizora account",
    "Sign in and connect",
    "Sign-in failed. Reopen the app from the bot.",
    "Open bot",
    "Check your email, password and code. The account must not already be linked.",
    "Use Telegram phone",
    "Enter number manually",
    "Sign in via Telegram",
    "Digital card payments are currently unavailable in Telegram.",
    "Back",
    "Password",
    "Next time this Telegram account will open your Vizora account.",
    "Retry",
  ],
};
function useLabels() {
  return words[useApp().language];
}
const labels = {
  ru: [
    "Опубликована",
    "На проверке",
    "Черновик",
    "Не опубликована",
    "Редактировать",
    "Скопировать ссылку",
    "Ссылка скопирована",
    "Закрыть",
    "Выбрать дизайн",
    "Сервисы",
    "Покажите QR-код, чтобы открыть визитку",
    "Цифровая визитка",
    "Обменивайтесь контактами по ссылке, QR-коду или NFC.",
    "Открыть визитку",
    "Исправить",
    "Срок истёк",
    "Приостановлена",
    "Отклонена",
  ],
  tj: [
    "Нашр шуд",
    "Дар санҷиш",
    "Сиёҳнавис",
    "Нашр нашудааст",
    "Таҳрир",
    "Нусхабардории пайванд",
    "Пайванд нусха шуд",
    "Пӯшидан",
    "Интихоби тарҳ",
    "Хизматҳо",
    "Барои кушодани визитка рамзи QR-ро нишон диҳед",
    "Визиткаи рақамӣ",
    "Тамосро бо пайванд, рамзи QR ё NFC мубодила кунед.",
    "Кушодани визитка",
    "Ислоҳ",
    "Муҳлат гузашт",
    "Боздошта шудааст",
    "Рад шудааст",
  ],
  en: [
    "Published",
    "Under review",
    "Draft",
    "Unpublished",
    "Edit",
    "Copy link",
    "Link copied",
    "Close",
    "Choose a design",
    "Services",
    "Show this QR code to open your card",
    "Digital business card",
    "Share your contact details by link, QR code or NFC.",
    "View card",
    "Needs changes",
    "Expired",
    "Suspended",
    "Rejected",
  ],
};
function Logo() {
  const { theme } = useApp();
  return <BrandLogo light={theme === "dark"} className="vm-logo" />;
}
function published(c: Card) {
  return Boolean(c.slug && !c.pending_claim && c.review_status === "approved" &&
    ["public", "public_organization"].includes(c.visibility) &&
    (!c.plan_expires_at || Date.parse(c.plan_expires_at) > Date.now()));
}
function CardFace({ c, showQr }: { c: Card; showQr: boolean }) {
  const nav = useNavigate();
  const { language } = useApp(),
    w = useLabels(),
    t = labels[language];
  const [qr, setQr] = useState(""),
    [copied, setCopied] = useState(false),
    [manual, setManual] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const expired =
    c.plan_expires_at && Date.parse(c.plan_expires_at) <= Date.now();
  const live = published(c);
  const pending = ["pending", "suspended"].includes(c.review_status);
  const g = guidance[language];
  useEffect(() => {
    if (showQr && live && qr && !ref.current?.open) ref.current?.showModal();
  }, [showQr, live, qr]);
  const url = "https://vizora.tj/card/" + encodeURIComponent(c.slug);
  const state = c.review_status === "suspended" ? 16 : c.review_status === "rejected" ? 17 : live
    ? 0
    : expired
      ? 15
      : c.review_status === "pending"
        ? 1
        : c.review_status === "draft"
          ? 2
          : c.review_status === "changes_requested"
            ? 14
            : 3;
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    let active = true;
    if (live)
      void QRCode.toDataURL(url, {
        width: 600,
        margin: 4,
        errorCorrectionLevel: "M",
        color: { dark: "#091c39" },
      })
        .then((v) => {
          if (active) setQr(v);
        })
        .catch(() => {
          if (active) setManual(true);
        });
    return () => {
      active = false;
    };
  }, [url, live]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setManual(true);
    }
  }
  const edit = c.review_status === "draft" ? "/start?edit=1" : "/create?edit=" + encodeURIComponent(c.id);
  return (
    <div className="vm-block">
      <article className="vm-face">
        <div className="vm-top">
          <span data-live={live}>{t[state]}</span>
          <span>
            <Eye size={15} />
            {c.views || 0}
          </span>
        </div>
        <div className="vm-identity">
          <h1>{c.full_name}</h1>
          <p>{c.position}</p>
        </div>
        <div className="vm-top">
          <Link
            to={live ? "/card/" + encodeURIComponent(c.slug) + "?shot=1" : c.review_status === "draft" ? "/start" : "/notifications"}
          >
            {live ? "vizora.tj/" + c.slug : c.review_status === "draft" ? g.resume : w[14]} <ArrowUpRight size={15} />
          </Link>
          <BrandLogo compact light />
        </div>
      </article>
      {!live && <p role="status">{pending || state === 17 || state === 14 ? (state === 1 ? g.pending : g.feedback) : state === 2 ? g.draft : t[state]}</p>}
      <div className="vm-actions">
        {live && (
          <>
            <button
              onClick={() =>
                mini?.openTelegramLink(
                  "https://t.me/share/url?" +
                    new URLSearchParams({ url, text: c.full_name }),
                )
              }
            >
              <Send />
              {w[6]}
            </button>
            <button disabled={!qr} onClick={() => { mini?.BackButton?.show(); ref.current?.showModal(); }}>
              <QrCode />
              QR
            </button>
            <button aria-label={t[5]} onClick={copy}>
              {copied ? <Check /> : <Copy />}
            </button>
          </>
        )}
        <Link
          aria-label={pending ? w[14] : t[4]}
          to={pending ? "/notifications" : edit}
        >
          {pending ? <Bell /> : <Pencil />}
          {!live && (pending ? w[14] : t[4])}
        </Link>
      </div>
      {copied && <p role="status">{t[6]}</p>}
      {manual && live && (
        <input
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          aria-label={t[5]}
        />
      )}
      {live && (
        <dialog
          ref={ref}
          className="vm-qr"
          onClose={() => {
            mini?.BackButton?.hide();
            if (showQr) nav("/telegram/", { replace: true });
          }}
          aria-label={t[10]}
          onClick={(e) => {
            if (e.target === ref.current) e.currentTarget.close();
          }}
        >
          <button
            className="vm-x"
            aria-label={t[7]}
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
          <Logo />
          <h2>{c.full_name}</h2>
          <p>{t[10]}</p>
          {qr && <img className="vm-code" src={qr} alt="QR" />}
          <button className="vm-btn" onClick={copy}>
            {copied ? <Check /> : <Copy />}
            {copied ? t[6] : t[5]}
          </button>
          {manual && (
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          )}
        </dialog>
      )}
    </div>
  );
}

const bot = "https://t.me/vizora_tj_bot?start=app";
const tabs = [
  { to: "/telegram/", Icon: House, label: 0 },
  { to: "/dashboard/leads", Icon: BriefcaseBusiness, label: 11 },
  { to: "/dashboard/orders", Icon: Package, label: 3 },
  { to: "/support", Icon: Headphones, label: 13 },
];
const guidance = {
  ru: {
    intro: "Соберите визитку на телефоне. После публикации её можно отправить в чат или показать QR-код.",
    existing: "У меня уже есть аккаунт", request: "Получить код в Telegram", sent: "Код отправлен в чат с ботом и действует 3 минуты.",
    manual: "Если код не пришёл, отправьте /link в чат с ботом.", code: "Код из чата", waiting: "Проверяем вход…",
    draft: "Черновик сохранён. Пока он виден только вам.", qr: "QR-код появится после публикации визитки.",
    feedback: "Подробности проверки доступны в уведомлениях.", resume: "Продолжить оформление", pending: "Мы сообщим о результате проверки в уведомлениях.", link: "Введите почту и пароль от Vizora. Код подтверждает привязку к этому Telegram.",
  },
  tj: {
    intro: "Дар телефон визитка созед. Пас аз нашр онро ба чат фиристед ё рамзи QR-ро нишон диҳед.",
    existing: "Ман аллакай ҳисоб дорам", request: "Гирифтани рамз дар Telegram", sent: "Рамз ба чати бот фиристода шуд ва 3 дақиқа эътибор дорад.",
    manual: "Агар рамз нарасад, ба чати бот /link фиристед.", code: "Рамз аз чат", waiting: "Вурудро месанҷем…",
    draft: "Сиёҳнавис сабт шуд. Онро ҳоло танҳо шумо мебинед.", qr: "Рамзи QR пас аз нашри визитка пайдо мешавад.",
    feedback: "Тафсилоти санҷиш дар бахши огоҳиҳо дастрас аст.", resume: "Идомаи дархост", pending: "Натиҷаи санҷишро дар бахши огоҳиҳо мефиристем.", link: "Почтаи электронӣ ва ниҳонвожаи Vizora-ро ворид кунед. Рамз пайвастшавиро ба Telegram тасдиқ мекунад.",
  },
  en: {
    intro: "Create your digital card on your phone. Once published, share it in a chat or show a QR code.",
    existing: "I already have an account", request: "Get code in Telegram", sent: "Check the bot chat. Your code is valid for 3 minutes.",
    manual: "If the code doesn’t arrive, send /link to the bot.", code: "Code from chat", waiting: "Checking sign-in…",
    draft: "Draft saved. Only you can see it for now.", qr: "Your QR code will appear after publication.",
    feedback: "Open Notifications for the review details.", resume: "Continue setup", pending: "Check Notifications for the result of your review.", link: "Enter your Vizora email and password. The code confirms the link with this Telegram account.",
  },
};

export function MiniShell({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const nav = useNavigate();
  const { theme, toggleTheme, language, setLanguage } = useApp();
  const { user, loading, isAdmin, isModerator } = useAuth();
  const w = useLabels(), t = labels[language], g = guidance[language];
  const [state, set] = useState(inside ? "busy" : "outside");
  const [attempt, retry] = useState(0);
  const [launch] = useState(() => new URLSearchParams(search));
  const home = pathname.replace(/\/$/, "") === "/telegram";
  const view = new URLSearchParams(search).get("view") || "";
  const destination = home && miniDestination(view);
  useEffect(() => {
    if (!inside || !mini) return;
    mini.ready();
    mini.expand();
    const lang = launch.get("lang");
    if (lang === "tj" || lang === "en" || lang === "ru") setLanguage(lang);
    let active = true;
    async function open() {
      const initial = launch.get("view");
      if ((!initial || initial === "app") && !(await linked())) {
        if (active) set("welcome");
        return;
      }
      if (!active) return;
      await enter();
      if (active) set("ready");
    }
    void open().catch(() => { if (active) set("failed"); });
    return () => { active = false; };
  }, [launch, attempt, setLanguage]);
  useEffect(() => {
    if (!mini || !inside) return;
    const sync = () => {
      if (mini?.colorScheme && mini.colorScheme !== theme) toggleTheme();
    };
    sync();
    mini.onEvent("themeChanged", sync);
    return () => mini?.offEvent("themeChanged", sync);
  }, [theme, toggleTheme]);
  useEffect(() => {
    if (!inside || !mini?.BackButton) return;
    const b = mini.BackButton;
    const back = () => {
      const popup = document.querySelector<HTMLDialogElement>(".vm-qr[open]");
      if (popup) { popup.close(); return; }
      if (!home && window.history.state?.idx > 0) nav(-1);
      else nav("/telegram/", { replace: true });
    };
    if (home && !["login", "qr"].includes(view)) b.hide();
    else b.show();
    b.onClick(back);
    return () => b.offClick(back);
  }, [home, pathname, nav, view]);
  const busy = state === "busy" || loading;
  const choose = async (target: string) => {
    set("busy");
    try {
      await enter();
      nav("/telegram/?view=" + target, { replace: true });
      set("ready");
    } catch { set("failed"); }
  };
  if (!inside || state !== "ready" || !user || isAdmin || isModerator)
    return (
      <div className="vm-center">
        <section className="vm-welcome">
          <Logo />
          <img className="vm-sample" src="/start/demo-card.webp" alt="" />
          <h1>{t[11]}</h1>
          <p role="status">{busy ? g.waiting : state === "welcome" ? g.intro : inside ? w[17] : t[12]}</p>
          {!busy && (state === "welcome" ? <>
            <button className="vm-btn" onClick={() => void choose("create")}><Plus />{w[5]}</button>
            <button className="vm-existing" onClick={() => void choose("login")}>{g.existing}</button>
          </> : <>
            {inside && <button className="vm-btn" onClick={() => { set("busy"); retry(n => n + 1); }}>{w[27]}</button>}
            <a className={inside ? "vm-existing" : "vm-btn"} href={bot}><Send size={18} />{w[18]}</a>
          </>)}
        </section>
      </div>
    );
  if (destination) return <Navigate to={destination} replace />;
  if (!allowedInMini(pathname, search)) return <Navigate to="/telegram/" replace />;
  return (
    <div className="vm-shell">
      {children}
      {pathname !== "/start" && pathname !== "/create" && (
        <nav className="vm-bar">
          {tabs.map(({to, Icon, label}) => (
            <Link key={to} to={to} aria-current={(home ? to === "/telegram/" : pathname === to) ? "page" : undefined}>
              <Icon size={21} />
              {w[label]}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function TelegramPhone({ fill }: { fill: (v: string) => void }) {
  const w = useLabels(),
    [status, set] = useState("");
  if (!inside || !mini?.isVersionAtLeast("6.9")) return null;
  return (
    <button
      className="vm-phone"
      type="button"
      disabled={status === "…"}
      onClick={async () => {
        set("…");
        const v = await contact().catch(() => "");
        if (v) fill(v);
        set(v ? "" : w[21]);
      }}
    >
      {status || w[20]}
    </button>
  );
}
type Card = {
  id: string;
  slug: string;
  full_name: string;
  position: string;
  views: number;
  visibility: string;
  review_status: string;
  pending_claim: boolean | null;
  plan_expires_at: string | null;
};
export function MiniHome() {
  const { search } = useLocation();
  const view = new URLSearchParams(search).get("view");
  const [delivery, setDelivery] = useState<"idle" | "sending" | "sent" | "manual">("idle");
  const { user } = useAuth(),
    { language, setLanguage } = useApp(),
    w = useLabels();
  useEffect(() => {
    if (delivery !== "sent") return;
    const timer = window.setTimeout(() => setDelivery("idle"), 61000);
    return () => window.clearTimeout(timer);
  }, [delivery]);
  const [cards, setCards] = useState<Card[]>(),
    [error, setError] = useState(false),
    [saving, setSaving] = useState(false);
  const [retry, reload] = useState(0),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    setCards(undefined);
    setFailed(false);
    void supabase
      .from("cards")
      .select(
        "id,slug,full_name,position,views,visibility,review_status,pending_claim,plan_expires_at",
      )
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false })
      .then((r) => {
        if (active) {
          if (r.error) setFailed(true);
          else setCards(r.data);
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id, retry]);
  const g = guidance[language];
  if (view === "create" && cards && !cards.length) return <Navigate to="/start" replace />;
  const firstLive = cards?.find(published);
  const canConnect = !!user?.email?.endsWith("@telegram.vizora.tj");
  const connecting = canConnect && cards?.length === 0 && view === "login";
  return (
    <main className="vm">
      <header>
        <Logo />
        <div>
          {(["ru", "tj", "en"] as const).map((l) => (
            <button
              key={l}
              aria-pressed={language === l}
              onClick={() => setLanguage(l)}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <Link to="/notifications" aria-label={w[14]}>
          <Bell size={20} />
        </Link>
      </header>
      {view === "qr" && cards && !firstLive && <p className="vm-message" role="status">{g.qr}</p>}
      {failed ? (
        <div className="vm-message" role="alert"><p>{{ru: "Не удалось загрузить визитку.", tj: "Визитка бор нашуд.", en: "Your card could not be loaded."}[language]}</p><button className="vm-request" onClick={() => reload(retry + 1)}>{w[27]}</button></div>
      ) : !cards ? (
        <div className="vm-loading-card" role="status"><span>{{ru: "Загружаем визитку…", tj: "Визиткаро бор мекунем…", en: "Loading your card…" }[language]}</span></div>
      ) : cards.length ? (
        cards.map((c) => <CardFace key={c.id} c={c} showQr={view === "qr" && c === firstLive} />)
      ) : (
        <>
          {!connecting && <article className="vm-face">
            <div className="vm-top">
              <span>{labels[language][11]}</span>
              <SmartphoneNfc />
            </div>
            <div className="vm-identity">
              <h1>{String(user?.user_metadata?.full_name || w[4])}</h1>
              <p>{labels[language][12]}</p>
            </div>
            <Link className="vm-create" to="/start">
              <Plus size={18} />
              {w[5]}
            </Link>
          </article>}
          {canConnect && !connecting && <Link className="vm-existing" to="/telegram/?view=login">{g.existing}</Link>}
          {connecting && (
            <div className="vm-connect">
              <h1>{w[15]}</h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    d = new FormData(f);
                  setSaving(true);
                  setError(false);
                  try {
                    await bind(
                      String(d.get("email")),
                      String(d.get("password")),
                      String(d.get("code")),
                    );
                  } catch {
                    setError(true);
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                <p>{g.link}</p>
                <input
                  name="email"
                  aria-label="Email" placeholder="Email"
                  type="email"
                  required
                  autoComplete="username"
                />
                <input
                  type="password"
                  name="password"
                  aria-label={w[25]} placeholder={w[25]}
                  required
                  autoComplete="current-password"
                />
                <button type="button" className="vm-request" disabled={delivery === "sending" || delivery === "sent"}
                  onClick={async () => {
                    setDelivery("sending");
                    try { await requestCode(language); setDelivery("sent"); }
                    catch { setDelivery("manual"); }
                  }}>{delivery === "sending" ? "…" : g.request}</button>
                <p role="status">{delivery === "sent" ? g.sent : delivery === "manual" ? g.manual : null}</p>
                <label>{g.code}
                  <input
                    name="code"
                    placeholder="••••••••••••"
                    autoComplete="one-time-code"
                    required
                    pattern="[A-Fa-f0-9]{12}"
                  />
                </label>
                <button className="vm-btn" disabled={saving}>
                  {saving ? "…" : w[16]}
                </button>
                {error && <p role="alert">{w[19]}</p>}
              </form>
              <Link className="vm-existing" to="/telegram/">{w[24]}</Link>
            </div>
          )}
        </>
      )}
      {!connecting && <Link className="vm-store" to="/services/nfc-cards">
        <div>
          <strong>{w[8]}</strong>
          <small>
            {labels[language][8]} <ChevronRight size={14} />
          </small>
        </div>
        <div className="vm-plastic">
          <BrandLogo light />
          <SmartphoneNfc />
        </div>
      </Link>}
    </main>
  );
}

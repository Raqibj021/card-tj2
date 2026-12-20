import BrandLogo from "../components/BrandLogo";
import QRCode from "qrcode";
import { useRef, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  ContactRound,
  Gift,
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
  Search,
  Send,
  SmartphoneNfc,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { mini, enter, bind, inside, contact } from "../lib/telegramMini";
import { supabase } from "../lib/supabase";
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
    "Проверьте данные. Привязка доступна для свободного аккаунта без визиток.",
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
    "Маълумотро санҷед. Пайвастшавӣ танҳо бе визитка имконпазир аст.",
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
    "Check credentials. Only accounts without cards can be connected.",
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
  ],
};
function Logo() {
  const { theme } = useApp();
  return <BrandLogo light={theme === "dark"} className="vm-logo" />;
}
function CardFace({ c }: { c: Card }) {
  const { language } = useApp(),
    w = useLabels(),
    t = labels[language];
  const [qr, setQr] = useState(""),
    [copied, setCopied] = useState(false),
    [manual, setManual] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const expired =
    c.plan_expires_at && Date.parse(c.plan_expires_at) <= Date.now();
  const live =
    c.review_status === "approved" &&
    ["public", "public_organization"].includes(c.visibility) &&
    !expired;
  const url = "https://vizora.tj/card/" + encodeURIComponent(c.slug);
  const state = live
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
  const edit = "/create?edit=" + encodeURIComponent(c.id);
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
            to={live ? "/card/" + encodeURIComponent(c.slug) : "/dashboard"}
          >
            {live ? "vizora.tj/" + c.slug : w[4]} <ArrowUpRight size={15} />
          </Link>
          <BrandLogo compact light />
        </div>
      </article>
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
            <button disabled={!qr} onClick={() => ref.current?.showModal()}>
              <QrCode />
              QR
            </button>
            <button aria-label={t[5]} onClick={copy}>
              {copied ? <Check /> : <Copy />}
            </button>
          </>
        )}
        <Link
          aria-label={t[4]}
          to={c.review_status === "pending" ? "/dashboard" : edit}
        >
          <Pencil />
          {!live && (c.review_status === "pending" ? w[4] : t[4])}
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
const routes = ["/telegram", "/dashboard", "/directory", "/dashboard/orders"];
const icons = [House, ContactRound, Search, Package];
export function MiniShell({ children }: { children: ReactNode }) {
  const w = useLabels(),
    { pathname } = useLocation(),
    nav = useNavigate();
  const { theme, toggleTheme } = useApp();
  const { user, loading } = useAuth();
  const [state, set] = useState(inside ? "busy" : "outside");
  useEffect(() => {
    if (!inside || !mini) return;
    mini.ready();
    mini.expand();
    enter().then(
      () => set("ready"),
      () => set("failed"),
    );
  }, []);
  useEffect(() => {
    if (!mini || !inside) return;
    const sync = () => {
      if (mini?.colorScheme !== theme) toggleTheme();
    };
    sync();
    mini.onEvent("themeChanged", sync);
    return () => mini?.offEvent("themeChanged", sync);
  }, [theme, toggleTheme]);
  useEffect(() => {
    if (!inside || !mini?.BackButton) return;
    const back = () => {
      const popup = document.querySelector<HTMLDialogElement>(".vm-qr[open]");
      if (popup) {
        popup.close();
        return;
      }
      if (window.history.state?.idx > 0) nav(-1);
      else nav("/telegram", { replace: true });
    };
    const b = mini.BackButton;
    if (pathname.replace(/\/$/, "") === "/telegram") b.hide();
    else b.show();
    b.onClick(back);
    return () => b.offClick(back);
  }, [pathname, nav]);
  const t = labels[useApp().language];
  const busy = state === "busy" || loading;
  if (!inside || state !== "ready" || !user)
    return (
      <div className="vm-center">
        <div className="vm-welcome">
          <Logo />
          <div className="vm-plastic">
            <BrandLogo light />
            <SmartphoneNfc />
          </div>
          <h1>{t[11]}</h1>
          <p role="status">{busy ? "•••" : inside ? w[17] : t[12]}</p>
          {!busy && (
            <a className="vm-btn" href={bot}>
              <Send />
              {w[18]}
            </a>
          )}
        </div>
      </div>
    );
  const blocked = ["/payment", "/start", "/free", "/akciya"].includes(
    pathname.replace(/\/$/, ""),
  );
  return (
    <div className="vm-shell">
      {blocked ? (
        <div className="vm-center">
          <p>{w[23]}</p>
          <Link className="vm-btn" to="/telegram">
            {w[0]}
          </Link>
        </div>
      ) : (
        children
      )}
      <nav className="vm-bar">
        {routes.map((to, i) => {
          const Icon = icons[i];
          return (
            <Link
              key={to}
              to={to}
              aria-current={
                pathname.replace(/\/$/, "") === to ||
                (to === "/dashboard" && pathname === "/create")
                  ? "page"
                  : undefined
              }
            >
              <Icon size={21} />
              {w[i]}
            </Link>
          );
        })}
      </nav>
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
  plan_expires_at: string | null;
};
export function MiniHome() {
  const { user } = useAuth(),
    { language, setLanguage } = useApp(),
    w = useLabels();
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
        "id,slug,full_name,position,views,visibility,review_status,plan_expires_at",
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
  const links = [
    "/services/nfc-cards",
    "/directory",
    "/organizations",
    "/dashboard/leads",
    "/invite",
    "/support",
    "/notifications",
  ];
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
      {failed ? (
        <button onClick={() => reload(retry + 1)}>{w[27]}</button>
      ) : !cards ? (
        <p>•••</p>
      ) : cards.length ? (
        cards.map((c) => <CardFace key={c.id} c={c} />)
      ) : (
        <>
          <article className="vm-face">
            <div className="vm-top">
              <span>{labels[language][11]}</span>
              <SmartphoneNfc />
            </div>
            <div className="vm-identity">
              <h1>{String(user?.user_metadata?.full_name || w[4])}</h1>
              <p>{labels[language][12]}</p>
            </div>
            <Link className="vm-create" to="/create">
              <Plus size={18} />
              {w[5]}
            </Link>
          </article>
          {user?.email?.endsWith("@telegram.vizora.tj") && (
            <details>
              <summary>{w[15]}</summary>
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
                    f.reset();
                    setSaving(false);
                  }
                }}
              >
                <p>{w[26]}</p>
                <input
                  name="email"
                  placeholder="Email"
                  type="email"
                  required
                  autoComplete="username"
                />
                <input
                  type="password"
                  name="password"
                  placeholder={w[25]}
                  required
                  autoComplete="current-password"
                />
                <label>
                  {
                    {
                      ru: "Отправьте /link этому боту и вставьте полученный код",
                      tj: "Ба ҳамин бот /link фиристед ва рамзро ворид кунед",
                      en: "Send /link to this bot and paste your code",
                    }[language]
                  }
                  <input
                    name="code"
                    placeholder="/link"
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
            </details>
          )}
        </>
      )}
      <Link className="vm-store" to={links[0]}>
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
      </Link>
      <h2>{labels[language][9]}</h2>
      <section>
        {[Search, Building2, BriefcaseBusiness, Gift, Headphones].map(
          (Icon, i) => (
            <Link key={links[i + 1]} to={links[i + 1]}>
              <Icon size={22} />
              {w[i + 9]}
              <ChevronRight size={17} />
            </Link>
          ),
        )}
      </section>
    </main>
  );
}

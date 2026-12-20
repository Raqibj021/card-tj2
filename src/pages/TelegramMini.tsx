import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  ContactRound,
  Gift,
  Headphones,
  House,
  MessageCircle,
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
      if (window.history.state?.idx > 0) nav(-1);
      else nav("/telegram", { replace: true });
    };
    const b = mini.BackButton;
    if (pathname === "/telegram") b.hide();
    else b.show();
    b.onClick(back);
    return () => b.offClick(back);
  }, [pathname, nav]);
  const busy = state === "busy" || loading;
  if (!inside || state !== "ready" || !user)
    return (
      <div className="vm-center">
        <strong>
          Vizora<span>.tj</span>
        </strong>
        <p role="status">{busy ? "•••" : inside ? w[17] : w[22]}</p>
        {!busy && (
          <a className="vm-btn" href={bot}>
            {w[18]}
          </a>
        )}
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
              aria-current={pathname === to ? "page" : undefined}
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
        "slug,full_name,position,views,visibility,review_status,plan_expires_at",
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
        <b>
          Vizora<span>.tj</span>
        </b>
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
      </header>
      {failed ? (
        <button onClick={() => reload(retry + 1)}>{w[27]}</button>
      ) : !cards ? (
        <p>•••</p>
      ) : cards.length ? (
        cards.map((c) => (
          <article key={c.slug}>
            <small>
              {w[4]} · {w[7]} · {c.views || 0}
            </small>
            <h1>{c.full_name}</h1>
            <p>{c.position}</p>
            <footer>
              <Link to="/dashboard">
                {w[1]} <ArrowUpRight size={17} />
              </Link>
              {c.review_status === "approved" &&
                ["public", "public_organization"].includes(c.visibility) &&
                (!c.plan_expires_at ||
                  Date.parse(c.plan_expires_at) > Date.now()) && (
                  <button
                    onClick={() =>
                      mini?.openTelegramLink(
                        "https://t.me/share/url?" +
                          new URLSearchParams({
                            url:
                              "https://vizora.tj/card/" +
                              encodeURIComponent(c.slug),
                            text: c.full_name,
                          }).toString(),
                      )
                    }
                  >
                    <Send size={16} />
                    {w[6]}
                  </button>
                )}
            </footer>
          </article>
        ))
      ) : (
        <>
          <article>
            <small>VIZORA · NFC + QR</small>
            <h1>{user?.user_metadata?.full_name || w[4]}</h1>
            <footer>
              <Link to="/create">
                <Plus size={18} />
                {w[5]}
              </Link>
            </footer>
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
                  {{ru:"Отправьте /link этому боту и вставьте полученный код",tj:"Ба ҳамин бот /link фиристед ва рамзро ворид кунед",en:"Send /link to this bot and paste your code"}[language]}
                  <input name="code" placeholder="/link" autoComplete="one-time-code" required pattern="[A-Fa-f0-9]{12}" />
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
      <section>
        {[
          SmartphoneNfc,
          Search,
          Building2,
          BriefcaseBusiness,
          Gift,
          Headphones,
          MessageCircle,
        ].map((Icon, i) => (
          <Link key={links[i]} to={links[i]}>
            <Icon size={22} />
            {w[i + 8]}
          </Link>
        ))}
      </section>
    </main>
  );
}

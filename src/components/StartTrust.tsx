import { ContactRound, RotateCcw, SmartphoneNfc, UserRoundPlus, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./StartTrust.css";
import { supabase } from "../lib/supabase";

type Lang = "ru" | "tj" | "en";

type Example = { slug: string; name: string; title: string; photo: string };
type Showcase = { cards: number; specialists: number; views: number; examples: Example[] };

const copy = {
  ru: {
    cards: "Активные визитки", specialists: "Специалисты", views: "Просмотры",
    live: "Уже на Vizora", liveHint: "Примеры визиток наших пользователей",
    how: "Как это работает", replay: "Повторить", demo: "Касание NFC-карты открывает визитку на телефоне",
    steps: [
      { t: "Заполните визитку", d: "Укажите имя, профессию и контакты. Фото можно добавить позже." },
      { t: "Поделитесь с клиентом", d: "Поднесите NFC-карту к его телефону или покажите QR-код." },
      { t: "Оставайтесь на связи", d: "Клиент сможет позвонить, написать вам или сохранить контакт." }
    ]
  },
  tj: {
    cards: "Визиткаҳои фаъол", specialists: "Мутахассисон", views: "Боздидҳо",
    live: "Аллакай дар Vizora", liveHint: "Намунаҳои визиткаҳои корбарони мо",
    how: "Чӣ тавр кор мекунад", replay: "Такрор", demo: "Бо наздик кардани корти NFC визитка дар телефон кушода мешавад",
    steps: [
      { t: "Визиткаро пур кунед", d: "Ном, касб ва маълумоти тамосро нависед. Аксро баъдтар ҳам илова карда метавонед." },
      { t: "Ба муштарӣ нишон диҳед", d: "Корти NFC-ро ба телефони муштарӣ наздик кунед ё рамзи QR-ро нишон диҳед." },
      { t: "Дар тамос бошед", d: "Муштарӣ метавонад занг занад, паём фиристад ё маълумоти тамосро захира кунад." }
    ]
  },
  en: {
    cards: "Active cards", specialists: "Specialists", views: "Card views",
    live: "Already on Vizora", liveHint: "Explore cards created by our users",
    how: "How it works", replay: "Replay", demo: "Tapping the NFC card opens the profile on a phone",
    steps: [
      { t: "Fill in your card", d: "Add your name, profession and contact details. A photo is optional." },
      { t: "Share with a client", d: "Hold your NFC card near their phone or show your QR code." },
      { t: "Stay in touch", d: "They can call, send a message or save your details to their contacts." }
    ]
  }
} satisfies Record<Lang, unknown>;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const cleanTitle = (title: string) => title.replace(/^[\s,.\-–—]+/, "").trim();

function NfcDemo({ lang }: { lang: Lang }) {
  const stage = useRef<HTMLDivElement>(null);
  const [take, setTake] = useState(0);
  const t = copy[lang];

  // Play once when the scene is actually visible. The resting frame shows
  // the full profile, including when motion is disabled or unsupported.
  useEffect(() => {
    const el = stage.current;
    if (!el || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.6) return;
      setTake((n) => n || 1);
      observer.disconnect();
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="start-nfc-demo" ref={stage}>
      <div className={take ? "tap-scene playing" : "tap-scene"} key={take} role="img" aria-label={t.demo}>
        <div className="tap-card"><img src="/start/demo-card.webp" alt="" width="640" height="414" /></div>
        <div className="tap-phone">
          <div className="tap-display">
            <div className="tap-idle"><Wifi size={32} /><b>NFC</b></div>
            <img src="/start/demo-screen.webp" alt="" width="464" height="926" />
          </div>
        </div>
        <span className="tap-wave" /><span className="tap-wave echo" />
      </div>
      <button type="button" className="tap-replay" onClick={() => setTake((n) => n + 1)}>
        <RotateCcw size={15} />{t.replay}
      </button>
    </div>
  );
}

/** Social proof and a 3-step explainer under the /start intro. Only real, already public data. */
export default function StartTrust({ lang }: { lang: Lang }) {
  const t = copy[lang];
  const [data, setData] = useState<Showcase | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.rpc("get_start_showcase").then(({ data: d }) => { if (d && Array.isArray(d.examples)) setData(d as Showcase); }, () => undefined);
  }, []);

  const stats = data ? [
    { n: data.cards, label: t.cards },
    { n: data.specialists, label: t.specialists },
    ...(data.views >= 100 ? [{ n: data.views, label: t.views }] : [])
  ].filter((s) => s.n > 0) : [];

  return (
    <section className="start-trust" aria-label={t.live}>
      <div className="start-how">
        <h2>{t.how}</h2>
        <NfcDemo lang={lang} />
        <ol className="start-steps">
          {t.steps.map((step, i) => {
            const Icon = [UserRoundPlus, SmartphoneNfc, ContactRound][i];
            return (
              <li key={step.t}>
                <span><Icon size={21} /></span>
                <div><b>{step.t}</b><small>{step.d}</small></div>
              </li>
            );
          })}
        </ol>
      </div>

      {stats.length > 0 && (
        <div className="start-trust-stats">
          {stats.map((s) => (
            <div key={s.label}><b>{s.n.toLocaleString(lang === "tj" ? "tg" : lang)}</b><span>{s.label}</span></div>
          ))}
        </div>
      )}

      {data && data.examples.length > 0 && (
        <div className="start-live">
          <h2>{t.live}</h2>
          <small>{t.liveHint}</small>
          <div className="start-live-row">
            {data.examples.map((e) => (
              <div key={e.slug} className="start-live-card">
                <span className="start-live-photo">{e.photo ? <img src={e.photo} alt="" loading="lazy" /> : initials(e.name)}</span>
                <b>{e.name}</b>
                <small>{cleanTitle(e.title)}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

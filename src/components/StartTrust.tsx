import { Phone, QrCode, Smartphone, UserCheck, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Lang = "ru" | "tj" | "en";

// Real business card shown in the demo: name, role, organisation and photo only (no contacts).
const DEMO_CARD = {
  name: "Муҳаммад Муродзода",
  position: "Руководитель",
  org: "Бюро Тезаурус",
  photo: "https://kzyjkvztucihkbhitrvu.supabase.co/storage/v1/object/public/card-assets/585062a4-4c1f-46f1-9dc9-3a85013ba32a/ea3d9a21-43a3-4d9a-bbcd-38f97885dbc8/photo.webp"
};
type Example = { slug: string; name: string; title: string; photo: string };
type Showcase = { cards: number; specialists: number; views: number; examples: Example[] };

const copy = {
  ru: {
    cards: "визиток уже работают", specialists: "специалистов в каталоге", views: "просмотров визиток",
    live: "Уже на Vizora", liveHint: "Специалисты, которые уже пользуются Vizora",
    how: "Как это работает",
    steps: [
      { t: "Создаёте за минуту", d: "Имя, фото, профессия и контакты — без дизайнера." },
      { t: "Подносите NFC-карту или QR", d: "Клиент касается карты телефоном — визитка открывается сразу." },
      { t: "Контакт в телефоне клиента", d: "Одним нажатием: звонок, WhatsApp, Telegram, сохранение." }
    ],
    tap: "Касание"
  },
  tj: {
    cards: "визитка аллакай кор мекунад", specialists: "мутахассис дар феҳрист", views: "тамошои визиткаҳо",
    live: "Аллакай дар Vizora", liveHint: "Мутахассисоне, ки аллакай аз Vizora истифода мебаранд",
    how: "Чӣ тавр кор мекунад",
    steps: [
      { t: "Дар 1 дақиқа месозед", d: "Ном, акс, касб ва тамосҳо — бе дизайнер." },
      { t: "Корти NFC ё QR нишон медиҳед", d: "Мизоҷ кортро бо телефон мерасонад — визитка фавран кушода мешавад." },
      { t: "Тамос дар телефони мизоҷ", d: "Бо як пахш: занг, WhatsApp, Telegram, захира." }
    ],
    tap: "Ламс"
  },
  en: {
    cards: "cards already live", specialists: "specialists in the directory", views: "card views",
    live: "Already on Vizora", liveHint: "Specialists already using Vizora",
    how: "How it works",
    steps: [
      { t: "Create it in a minute", d: "Name, photo, profession and contacts — no designer needed." },
      { t: "Tap an NFC card or show the QR", d: "A client touches the card with a phone — your card opens at once." },
      { t: "You're in their phone", d: "One tap to call, WhatsApp, Telegram or save the contact." }
    ],
    tap: "Tap"
  }
} satisfies Record<Lang, unknown>;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const cleanTitle = (title: string) => title.replace(/^[\s,.\-–—]+/, "").trim();

/** Social proof and a 3-step explainer under the /start intro. Only real, already public data. */
export default function StartTrust({ lang }: { lang: Lang }) {
  const t = copy[lang];
  const [data, setData] = useState<Showcase | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.rpc("get_start_showcase").then(({ data: d }) => { if (d) setData(d as Showcase); }, () => undefined);
  }, []);

  const stats = data ? [
    { n: data.cards, label: t.cards },
    { n: data.specialists, label: t.specialists },
    ...(data.views >= 100 ? [{ n: data.views, label: t.views }] : [])
  ].filter((s) => s.n > 0) : [];

  return (
    <section className="start-trust" aria-label={t.live}>
      {stats.length > 0 && (
        <div className="start-trust-stats">
          {stats.map((s) => (
            <div key={s.label}><b>{s.n.toLocaleString("ru-RU")}+</b><span>{s.label}</span></div>
          ))}
        </div>
      )}

      <div className="start-how">
        <h2>{t.how}</h2>
        <div className="start-nfc-demo" aria-hidden="true">
          <div className="demo-card demo-card-real"><img src={DEMO_CARD.photo} alt="" /><span className="demo-card-text"><b>{DEMO_CARD.name}</b><small>{DEMO_CARD.position}</small><small>{DEMO_CARD.org}</small></span><span className="demo-nfc">NFC</span></div>
          <div className="demo-phone"><i /><span className="demo-screen demo-screen-real"><img src={DEMO_CARD.photo} alt="" /><b>{DEMO_CARD.name}</b><small>{DEMO_CARD.position}</small><span className="demo-actions"><Phone size={11} /><UserPlus size={11} /></span></span></div>
          <span className="demo-wave" /><span className="demo-wave w2" />
          <span className="demo-label">{t.tap}</span>
        </div>
        <ol className="start-steps">
          {t.steps.map((s, i) => {
            const Icon = [UserCheck, Smartphone, QrCode][i];
            return <li key={s.t}><span><Icon size={17} /></span><div><b>{s.t}</b><small>{s.d}</small></div></li>;
          })}
        </ol>
      </div>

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

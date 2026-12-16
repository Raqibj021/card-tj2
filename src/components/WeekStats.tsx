import { BookmarkCheck, Eye, MessageCircle, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Lang = "ru" | "tj" | "en";
type Row = { periodViews: number; periodSaves: number; periodContacts: number };

const copy = {
  ru: { title: "Ваша визитка за 7 дней", views: "просмотров", saves: "сохранили контакт", contacts: "написали или позвонили", empty: "Пока тихо. Поделитесь ссылкой в статусе WhatsApp или в шапке Instagram — и здесь появятся первые клиенты.", hint: "Каждый понедельник пришлём короткий отчёт." },
  tj: { title: "Визиткаи Шумо дар 7 рӯз", views: "тамошо", saves: "тамосро захира карданд", contacts: "навиштанд ё занг заданд", empty: "Ҳоло ором аст. Истинодро дар статуси WhatsApp ё профили Instagram гузоред — ва мизоҷони аввал ин ҷо пайдо мешаванд.", hint: "Ҳар душанбе ҳисоботи кӯтоҳ мефиристем." },
  en: { title: "Your card in the last 7 days", views: "views", saves: "saved your contact", contacts: "messaged or called", empty: "Quiet so far. Share your link in your WhatsApp status or Instagram bio and your first clients will show up here.", hint: "We send a short report every Monday." }
} satisfies Record<Lang, Record<string, string>>;

/** Last-7-days activity of the owner's cards, from card_events. Hidden until there is an approved card. */
export default function WeekStats({ lang, enabled }: { lang: Lang; enabled: boolean }) {
  const t = copy[lang];
  const [total, setTotal] = useState<{ v: number; s: number; c: number } | null>(null);

  useEffect(() => {
    if (!enabled || !supabase) return;
    let active = true;
    void supabase.rpc("get_my_card_stats", { days: 7 }).then(({ data }) => {
      if (!active || !Array.isArray(data)) return;
      const rows = data as Row[];
      setTotal({
        v: rows.reduce((a, r) => a + (Number(r.periodViews) || 0), 0),
        s: rows.reduce((a, r) => a + (Number(r.periodSaves) || 0), 0),
        c: rows.reduce((a, r) => a + (Number(r.periodContacts) || 0), 0)
      });
    }, () => undefined);
    return () => { active = false; };
  }, [enabled]);

  if (!total) return null;
  const quiet = total.v === 0;

  return (
    <section className="week-stats">
      <header><TrendingUp size={18} /><strong>{t.title}</strong></header>
      {quiet ? <p>{t.empty}</p> : (
        <div className="week-stats-grid">
          <div><Eye size={16} /><b>{total.v}</b><small>{t.views}</small></div>
          <div><BookmarkCheck size={16} /><b>{total.s}</b><small>{t.saves}</small></div>
          <div><MessageCircle size={16} /><b>{total.c}</b><small>{t.contacts}</small></div>
        </div>
      )}
      <em>{t.hint}</em>
    </section>
  );
}

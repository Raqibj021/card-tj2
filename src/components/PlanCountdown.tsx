import { useEffect, useState } from "react";
import "./PlanCountdown.css";

/** Live countdown to the end of the card's plan: years, months, days, hours, minutes, seconds. */
export function splitLeft(until: Date, now: Date) {
  if (until <= now) return null;
  const c = new Date(now);
  let y = until.getFullYear() - c.getFullYear();
  let m = until.getMonth() - c.getMonth();
  if (m < 0) { y -= 1; m += 12; }
  const step = (yy: number, mm: number) => { const d = new Date(now); d.setFullYear(d.getFullYear() + yy, d.getMonth() + mm); return d; };
  let base = step(y, m);
  if (base > until) { if (m === 0) { y -= 1; m = 11; } else m -= 1; base = step(y, m); }
  let rest = Math.floor((until.getTime() - base.getTime()) / 1000);
  const d = Math.floor(rest / 86400); rest -= d * 86400;
  const h = Math.floor(rest / 3600); rest -= h * 3600;
  const min = Math.floor(rest / 60); const s = rest - min * 60;
  return { y, m, d, h, min, s };
}

const pad = (n: number) => String(n).padStart(2, "0");
const L = {
  ru: { y: "г", m: "мес", d: "дн", h: "ч", min: "мин", s: "сек", left: "Тариф действует ещё", till: "до", over: "Срок тарифа истёк" },
  tg: { y: "сол", m: "моҳ", d: "рӯз", h: "соат", min: "дақ", s: "сония", left: "Тариф боз амал мекунад", till: "то", over: "Мӯҳлати тариф гузашт" },
  en: { y: "y", m: "mo", d: "d", h: "h", min: "min", s: "s", left: "Plan active for", till: "until", over: "Plan expired" }
};

export function PlanCountdown({ until, compact, inline, modal, lang = "ru" }: { until?: string | null; compact?: boolean; inline?: boolean; modal?: boolean; lang?: "ru" | "tg" | "en" }) {
  const [now, setNow] = useState(() => new Date());
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!until) return; const t = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(t); }, [until]);
  if (!until) return compact ? <span className="plan-cd plan-cd-none">—</span> : null;
  const end = new Date(until); const left = splitLeft(end, now); const t = L[lang] ?? L.ru;
  const date = end.toLocaleDateString(lang === "en" ? "en-GB" : "ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
  const urgent = left && left.y === 0 && left.m === 0 && left.d < 14;
  const units = left ? [[left.y, t.y], [left.m, t.m], [left.d, t.d], [left.h, t.h], [left.min, t.min], [left.s, t.s]] as const : [];
  if (compact) return (
    <span className={`plan-cd plan-cd-compact${!left ? " over" : urgent ? " urgent" : ""}`} title={`${t.till} ${date}`}>
      {left ? <>⏳ {left.y > 0 && `${left.y}${t.y} `}{left.m}{t.m} {left.d}{t.d} {pad(left.h)}:{pad(left.min)}:{pad(left.s)}</> : t.over}
    </span>
  );
  if (modal) return (
    <>
      <button type="button" className={`plan-cd-pill${!left ? " over" : urgent ? " urgent" : ""}`} onClick={() => setOpen(true)}>
        <span aria-hidden="true">⏳</span>{left ? `${t.till} ${date}` : t.over}
      </button>
      {open && <div className="plan-cd-overlay" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
        <div className={`plan-cd-box${!left ? " over" : urgent ? " urgent" : ""}`} onClick={(e) => e.stopPropagation()}>
          <button type="button" className="plan-cd-close" aria-label="Закрыть" onClick={() => setOpen(false)}>×</button>
          <small>{left ? t.left : t.over}</small>
          {left && <div className="plan-cd-grid">{units.map(([v, u]) => <span key={u}><b>{u === t.h || u === t.min || u === t.s ? pad(v) : v}</b><i>{u}</i></span>)}</div>}
          <p>{t.till} {date}</p>
          <a className="plan-cd-renew" href="/payment?plan=personal">{lang === "tg" ? "Тамдиди тариф" : lang === "en" ? "Renew plan" : "Продлить тариф"}</a>
        </div>
      </div>}
    </>
  );
  if (inline) return (
    <div className={`plan-cd plan-cd-inline${!left ? " over" : urgent ? " urgent" : ""}`}>
      <small>{left ? `${t.left} · ${t.till} ${date}` : t.over}</small>
      {left && <div className="plan-cd-grid">{units.map(([v, u]) => <span key={u}><b>{u === t.h || u === t.min || u === t.s ? pad(v) : v}</b><i>{u}</i></span>)}</div>}
    </div>
  );
  return (
    <div className={`plan-cd plan-cd-card${open ? " open" : ""}${!left ? " over" : urgent ? " urgent" : ""}`}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span aria-hidden="true">⏳</span>{left ? `${t.till} ${date}` : t.over}
      </button>
      {open && left && <div className="plan-cd-pop" role="status">
        <small>{t.left}</small>
        <div className="plan-cd-grid">{units.map(([v, u]) => <span key={u}><b>{u === t.h || u === t.min || u === t.s ? pad(v) : v}</b><i>{u}</i></span>)}</div>
      </div>}
    </div>
  );
}

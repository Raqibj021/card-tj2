import { Filter } from "lucide-react";
import { useEffect, useState } from "react";
import { adminSupabase as supabase } from "../../lib/supabase";

const steps = [
  ["visit", "Открыли /start"],
  ["started", "Начали заполнять"],
  ["form_done", "Дошли до почты"],
  ["code_sent", "Получили код"],
  ["plans", "Выбирают тариф"],
  ["pay", "На оплате"],
  ["sent", "Отправили чек"]
] as const;

/** Where visitors of /start drop off: anonymous counts per step for 7 or 30 days. */
export default function AdminFunnel() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.rpc("get_start_funnel", { days }).then(({ data: d }) => { if (active && d) setData(d as Record<string, number>); }, () => undefined);
    return () => { active = false; };
  }, [days]);

  if (!data) return null;
  const top = Math.max(1, data.visit ?? 0);

  return (
    <section className="admin-funnel">
      <header>
        <span className="admin-funnel-icon"><Filter size={17} /></span>
        <div><b>Воронка /start</b><small>Сколько людей проходит каждый шаг. Видно, где теряются клиенты.</small></div>
        <div className="admin-funnel-days">
          {[7, 30].map((d) => <button key={d} type="button" className={d === days ? "on" : ""} onClick={() => setDays(d)}>{d} дн.</button>)}
        </div>
      </header>
      <ol>
        {steps.map(([key, label], i) => {
          const n = data[key] ?? 0;
          const prev = i ? data[steps[i - 1][0]] ?? 0 : 0;
          const conv = i && prev ? Math.round((n / prev) * 100) : null;
          return (
            <li key={key}>
              <span>{label}</span>
              <i><em style={{ width: `${Math.max(n ? 3 : 0, (n / top) * 100)}%` }} /></i>
              <b>{n}</b>
              <small>{conv === null ? "" : `${conv}%`}</small>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

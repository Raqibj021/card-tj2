import { CheckCircle2, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Status = { linked: boolean; username?: string | null; linkedAt?: string };

/**
 * New payments can come straight to the admin's Telegram (@vizora_tj_bot) with
 * the receipt and «Одобрить / Отклонить» buttons. This card links it.
 */
export default function AdminTelegramLink() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);

  const load = async () => {
    if (!supabase) return;
    const { data } = await supabase.rpc("admin_telegram_status");
    if (data) setStatus(data as Status);
  };

  useEffect(() => { void load(); }, []);

  // after the bot link opens, check back when the admin returns to this tab
  useEffect(() => {
    if (!waiting) return;
    const onBack = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(() => void load(), 4000);
    document.addEventListener("visibilitychange", onBack);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onBack); };
  }, [waiting]);

  useEffect(() => { if (status?.linked) setWaiting(false); }, [status?.linked]);

  const connect = async () => {
    if (!supabase || busy) return;
    setBusy(true);
    const tab = window.open("about:blank", "_blank");
    const { data, error } = await supabase.rpc("admin_telegram_link");
    setBusy(false);
    const url = (data as { url?: string } | null)?.url;
    if (error || !url) { tab?.close(); return; }
    if (tab) tab.location.href = url; else window.location.href = url;
    setWaiting(true);
  };

  const unlink = async () => {
    if (!supabase || !window.confirm("Отключить уведомления об оплатах в Telegram?")) return;
    await supabase.rpc("admin_telegram_unlink");
    await load();
  };

  if (!status) return null;
  return (
    <section className={`admin-tg-link${status.linked ? " is-linked" : ""}`}>
      <span className="admin-tg-icon">{status.linked ? <CheckCircle2 size={20} /> : <Send size={19} />}</span>
      <div>
        <b>{status.linked ? "Telegram подключён" : "Оплаты в Telegram"}</b>
        <small>
          {status.linked
            ? `Новые оплаты приходят в @vizora_tj_bot${status.username ? ` (@${status.username})` : ""} с чеком и кнопками «Одобрить / Отклонить».`
            : waiting
              ? "Нажмите «Start» в открывшемся Telegram — подключение займёт пару секунд."
              : "Получайте каждую новую оплату с фото чека и одобряйте одним нажатием — клиент сразу получит визитку."}
        </small>
      </div>
      {status.linked
        ? <button type="button" className="admin-tg-btn ghost" onClick={() => void unlink()}>Отключить</button>
        : <button type="button" className="admin-tg-btn" disabled={busy} onClick={() => void connect()}><Send size={15} /> {waiting ? "Открыть снова" : "Подключить"}</button>}
    </section>
  );
}

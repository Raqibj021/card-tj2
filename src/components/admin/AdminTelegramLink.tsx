import { CheckCircle2, Copy, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { adminSupabase as supabase } from "../../lib/supabase";

type Pending = { url: string; command: string; expiresAt: string };
type Status = { linked: boolean; username?: string | null; linkedAt?: string; pending?: Pending | null };

/**
 * New payments can come straight to the admin's Telegram (@vizora_tj_bot) with
 * the receipt and «Одобрить / Отклонить» buttons. This card links it.
 * The link step survives a page refresh: while a code is open the card keeps waiting.
 */
export default function AdminTelegramLink() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = async () => {
    if (!supabase) return;
    const { data } = await supabase.rpc("admin_telegram_status");
    if (data) setStatus(data as Status);
  };

  useEffect(() => { void load(); }, []);

  const waiting = !!status && !status.linked && !!status.pending;

  // while waiting, check every few seconds and when the admin comes back from Telegram
  useEffect(() => {
    if (!waiting) return;
    const onBack = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(() => void load(), 4000);
    document.addEventListener("visibilitychange", onBack);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onBack); };
  }, [waiting]);

  const open = (url: string, tab: Window | null) => {
    if (tab) tab.location.href = url; else window.location.href = url;
  };

  const connect = async () => {
    if (!supabase || busy) return;
    if (status?.pending) { open(status.pending.url, null); return; }
    setBusy(true); setError("");
    // phones open t.me straight in the Telegram app; on a computer a new tab keeps the admin open
    const phone = window.matchMedia("(pointer: coarse)").matches;
    const tab = phone ? null : window.open("about:blank", "_blank");
    const { data, error: rpcError } = await supabase.rpc("admin_telegram_link");
    setBusy(false);
    const url = (data as { url?: string } | null)?.url;
    if (rpcError || !url) {
      tab?.close();
      setError("Не удалось получить ссылку. Войдите в админку заново и попробуйте ещё раз.");
      return;
    }
    await load();
    open(url, tab);
  };

  const copy = async () => {
    if (!status?.pending) return;
    try { await navigator.clipboard.writeText(status.pending.command); } catch { /* the command stays visible */ }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  const unlink = async () => {
    if (!supabase || !window.confirm("Отключить уведомления об оплатах в Telegram?")) return;
    await supabase.rpc("admin_telegram_unlink");
    await load();
  };

  if (!status) return null;

  if (status.linked) {
    return (
      <section className="admin-tg-link is-linked">
        <span className="admin-tg-icon"><CheckCircle2 size={18} /></span>
        <div><b>Telegram подключён{status.username ? ` · @${status.username}` : ""}</b></div>
        <button type="button" className="admin-tg-btn ghost" onClick={() => void unlink()}>Отключить</button>
      </section>
    );
  }

  return (
    <section className={`admin-tg-link${waiting ? " is-waiting" : ""}`}>
      <span className="admin-tg-icon"><Send size={17} /></span>
      <div>
        <b>{waiting ? "Осталось нажать START в Telegram" : "Оплаты в Telegram"}</b>
        {error && <small className="admin-tg-error">{error}</small>}
      </div>
      <button type="button" className="admin-tg-btn" disabled={busy} onClick={() => void connect()}>
        <Send size={14} /> {waiting ? "Открыть" : "Подключить"}
      </button>
      {waiting && status.pending && (
        <div className="admin-tg-steps">
          <p>В чате бота нажмите <b>START</b> внизу. Если кнопки нет — отправьте боту эту команду:</p>
          <button type="button" className="admin-tg-code" onClick={() => void copy()}>
            <code>{status.pending.command}</code><span><Copy size={13} /> {copied ? "Скопировано" : "Копировать"}</span>
          </button>
        </div>
      )}
    </section>
  );
}

import { BellRing, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { adminNotificationRepository, adminRefreshCardsEvent, signalAdminCountsChanged } from "../../lib/adminNotificationRepository";
import { payAdminRepository } from "../../lib/payRepository";
import "./AdminCardSound.css";

// Audio survives route changes. A new browser session requires a user gesture.
let context: AudioContext | null = null;
let soundEnabled = false;
let previousIds: Set<string> | null = null;
let baseline = "";
let previousPayIds: Set<string> | null = null;
let payBaseline = "";

function chime() {
  if (!context || context.state !== "running") return;
  const start = context.currentTime;
  for (const [offset, frequency] of [[0, 660], [.18, 880]]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start + offset);
    gain.gain.linearRampToValueAtTime(.12, start + offset + .025);
    gain.gain.exponentialRampToValueAtTime(.001, start + offset + .35);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + .4);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
}

export default function AdminCardSound() {
  const [enabled, setEnabled] = useState(soundEnabled);
  const [notice, setNotice] = useState(false);
  const [payNotice, setPayNotice] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let fetching = false;
    const poll = async () => {
      if (fetching) return;
      fetching = true;
      try {
        const [cards,orders] = await Promise.all([adminNotificationRepository.latestCards(),payAdminRepository.latestOrders()]);
        if (cancelled) return;
        const hasNew = previousIds !== null && cards.some(card => !previousIds!.has(card.id) && card.createdAt >= baseline);
        const hasNewPay = previousPayIds !== null && orders.some(order => !previousPayIds!.has(order.id) && order.created_at >= payBaseline);
        if (previousPayIds === null) payBaseline = orders[0]?.created_at ?? "";
        previousPayIds ??= new Set();
        orders.forEach(order => previousPayIds!.add(order.id));
        if (previousIds === null) baseline = cards[0]?.createdAt ?? "";
        previousIds ??= new Set();
        cards.forEach(card => previousIds!.add(card.id));
        setError("");
        if (hasNew || hasNewPay) {
          if (context?.state !== "running") {
            soundEnabled = false;
            setEnabled(false);
            setError("Браузер приостановил звук. Включите его снова.");
          } else chime();
          if (hasNew) setNotice(true);
          if (hasNewPay) setPayNotice(true);
          signalAdminCountsChanged();
        }
      } catch {
        if (!cancelled) setError("Не удалось проверить новые визитки. Повторим автоматически.");
      } finally { fetching = false; }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 10_000);
    const onFocus = () => void poll();
    window.addEventListener("focus", onFocus);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [enabled]);

  const toggle = async () => {
    if (enabled) {
      soundEnabled = false;
      setEnabled(false);
      setError("");
      return;
    }
    setBusy(true);
    try {
      context ??= new AudioContext();
      // Resume inside the click handler to satisfy browser autoplay rules.
      await context.resume();
      if (context.state !== "running") throw new Error("Audio suspended");
      chime();
      soundEnabled = true;
      setEnabled(true);
      setError("");
    } catch { setError("Не удалось включить звук. Проверьте разрешение звука для сайта."); }
    finally { setBusy(false); }
  };

  return <div className="admin-card-sound">
    <button type="button" className="admin-toolbar-button" aria-pressed={enabled} disabled={busy} onClick={() => void toggle()}
      title="Звук новых визиток и заказов Vizora Pay действует, пока открыта админка. После перезагрузки включите его снова.">
      {enabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
      <span className="admin-btn-label">{enabled ? "Звук включён" : "Включить звук"}</span>
    </button>
    {error && <small role="status">{error}</small>}
    {payNotice && <div className="admin-new-card-toast" role="status"><BellRing size={21}/><div><strong>Новый заказ Vizora Pay</strong><Link to="/admin/pay" onClick={()=>setPayNotice(false)}>Открыть заказы</Link></div><button type="button" aria-label="Скрыть уведомление о заказе" onClick={()=>setPayNotice(false)}><X size={17}/></button></div>}
    {notice && <div className="admin-new-card-toast" role="status">
      <BellRing size={21} />
      <div><strong>Появились новые визитки</strong><Link to="/admin/cards" onClick={() => { setNotice(false); window.dispatchEvent(new Event(adminRefreshCardsEvent)); }}>Открыть раздел визиток</Link></div>
      <button type="button" aria-label="Скрыть уведомление" onClick={() => setNotice(false)}><X size={17}/></button>
    </div>}
  </div>;
}

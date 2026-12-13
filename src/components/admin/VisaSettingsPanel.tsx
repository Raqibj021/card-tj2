import { useEffect, useState } from "react";
import { siteSettings, formatCard } from "../../lib/siteSettings";

/** Admin: Visa card shown on the payment page for clients abroad. */
export function VisaSettingsPanel() {
  const [card, setCard] = useState(""); const [bank, setBank] = useState(""); const [holder, setHolder] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { void siteSettings.visa().then((v) => { setCard(formatCard(v.card)); setBank(v.bank); setHolder(v.holder); }); }, []);
  const save = async () => {
    const digits = card.replace(/\D/g, "");
    if (digits && (digits.length < 13 || digits.length > 19)) { setMsg("Номер карты должен содержать 13–19 цифр"); return; }
    setBusy(true); setMsg("");
    try { await siteSettings.saveVisa({ card: digits, bank, holder }); setMsg(digits ? "Сохранено — карта показывается на странице оплаты" : "Сохранено — блок Visa скрыт"); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Не удалось сохранить"); }
    finally { setBusy(false); }
  };
  return (
    <section className="commerce-section visa-settings">
      <header><div><h2>Оплата из-за рубежа (Visa)</h2><p>Только номер карты, без срока действия и CVV. Пустое поле — блок на странице оплаты скрыт.</p></div></header>
      <div className="visa-settings-grid">
        <label><span>Номер карты</span><input inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000 0000" value={card} onChange={(e) => setCard(formatCard(e.target.value).slice(0, 23))} /></label>
        <label><span>Банк</span><input value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Alif Bank · Visa" /></label>
        <label><span>Получатель (как на карте)</span><input value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="IVAN IVANOV" /></label>
        <button type="button" disabled={busy} onClick={save}>{busy ? "Сохраняю…" : "Сохранить"}</button>
      </div>
      {msg && <p className="visa-settings-msg">{msg}</p>}
    </section>
  );
}

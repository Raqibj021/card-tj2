import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { ALIF_PAY_URL, dcNextPaymentUrl, formatRecipient } from "../../lib/vizoraPay";
import { WALLETS } from "../../lib/startRepository";
import "./PayWallets.css";

const words = {
  ru: { pay: "Оплатить", open: "Открыть", copy: "Скопировать номер", copied: "Номер скопирован", failed: "Не удалось скопировать. Введите номер вручную.", hint: (sum?: string) => `В DC Next номер уже набран, введите сумму${sum ? ` ${sum}` : ""}. В Alif вставьте скопированный номер. Потом вернитесь и прикрепите чек.` },
  tj: { pay: "Пардохт", open: "Кушодан", copy: "Нусхаи рақам", copied: "Рақам нусха шуд", failed: "Нусха нашуд. Рақамро дастӣ ворид кунед.", hint: (sum?: string) => `Дар DC Next рақам тайёр аст, маблағро${sum ? ` (${sum})` : ""} ворид кунед. Дар Alif рақами нусхашударо гузоред. Баъд баргашта, расидро замима кунед.` },
  en: { pay: "Pay", open: "Open", copy: "Copy number", copied: "Number copied", failed: "Could not copy. Enter the number manually.", hint: (sum?: string) => `In DC Next the number is filled in, enter the amount${sum ? ` ${sum}` : ""}. In Alif paste the copied number. Then come back and attach the receipt.` }
};

/** Vizora's DC QR number: set by the administrator in Vizora Pay; the built-in number is used only if it cannot be read. */
function useVizoraDc(): string | null {
  const [dc, setDc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const done = (value: unknown) => { if (active) setDc(typeof value === "string" && /^\d{16}$/.test(value) ? value : WALLETS.dc); };
    if (!supabase) { done(null); return; }
    void supabase.rpc("pay_checkout_dc").then(({ data }) => done(data), () => done(null));
    return () => { active = false; };
  }, []);
  return dc;
}

/** Bank buttons for paying Vizora: DC Next opens with the recipient filled in, Alif opens with the number copied. */
export default function PayWallets({ language, amount }: { language: "ru" | "tj" | "en"; amount?: string }) {
  const t = words[language];
  const dc = useVizoraDc();
  const [state, setState] = useState<"" | "dc" | "alif" | "failed">("");
  const copy = async (bank: "dc" | "alif", number: string) => {
    try { await navigator.clipboard.writeText(number); setState(bank); return true; }
    catch { setState("failed"); return false; }
  };
  const openAlif = async () => { if (await copy("alif", WALLETS.alif)) window.location.assign(ALIF_PAY_URL); };
  const number = (bank: "dc" | "alif", value: string) => (
    <button type="button" className="pw-copy" aria-label={`${t.copy} ${value}`} title={t.copy} onClick={() => void copy(bank, value)}>
      <span>{formatRecipient(bank, value)}</span> {state === bank ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
  return (
    <div className="pw">
      <div className="pw-list">
        <div className="pw-bank dc">
          <span className="pw-logo"><img src="/banks/dc-bank.svg" alt="" /></span>
          <span className="pw-id"><strong>DC Next</strong>{dc && number("dc", dc)}</span>
          <a className="pw-open" href={dc ? dcNextPaymentUrl(dc) : undefined} aria-disabled={!dc} aria-label={`${t.pay} DC Next`}>{t.pay} <ArrowUpRight size={14} aria-hidden="true" /></a>
        </div>
        <div className="pw-bank alif">
          <span className="pw-logo"><img src="/banks/alif.svg" alt="" /></span>
          <span className="pw-id"><strong>Alif Bank</strong>{number("alif", WALLETS.alif)}</span>
          <button type="button" className="pw-open" aria-label={`${t.open} Alif`} onClick={() => void openAlif()}>{t.open} <ArrowUpRight size={14} aria-hidden="true" /></button>
        </div>
      </div>
      {state && <p className="pw-note" role="status">{state === "failed" ? t.failed : t.copied}</p>}
      <p className="pw-hint">{t.hint(amount)}</p>
    </div>
  );
}

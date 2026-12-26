import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { ALIF_PAY_URL, dcNextPaymentUrl, formatRecipient } from "../../lib/vizoraPay";
import { WALLETS } from "../../lib/startRepository";
import "./PayWallets.css";

const words = {
  ru: { pay: "Оплатить", alif: "Открыть Alif", copy: "Скопировать номер", copied: "Номер скопирован", failed: "Не удалось скопировать. Введите номер вручную.", hint: (sum?: string) => `DC Next откроется с готовым номером, останется ввести сумму${sum ? ` ${sum}` : ""}. Для Alif номер скопируется: вставьте его в приложении. Затем вернитесь сюда и прикрепите чек.` },
  tj: { pay: "Пардохт", alif: "Кушодани Alif", copy: "Нусхаи рақам", copied: "Рақам нусха шуд", failed: "Нусха нашуд. Рақамро дастӣ ворид кунед.", hint: (sum?: string) => `DC Next бо рақами тайёр кушода мешавад, танҳо маблағро${sum ? ` (${sum})` : ""} ворид кунед. Барои Alif рақам нусха мешавад: онро дар барнома гузоред. Баъд ба ин ҷо баргашта, расидро замима кунед.` },
  en: { pay: "Pay", alif: "Open Alif", copy: "Copy number", copied: "Number copied", failed: "Could not copy. Enter the number manually.", hint: (sum?: string) => `DC Next opens with the number filled in, you only enter the amount${sum ? ` ${sum}` : ""}. For Alif the number is copied: paste it in the app. Then come back here and attach the receipt.` }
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
          <a className="pw-open" href={dc ? dcNextPaymentUrl(dc) : undefined} aria-disabled={!dc}>
            <span className="pw-logo"><img src="/banks/dc-bank.svg" alt="" /></span>
            <strong>DC Next</strong>
            <span className="pw-cta">{t.pay} <ArrowUpRight size={15} aria-hidden="true" /></span>
          </a>
          {dc && number("dc", dc)}
        </div>
        <div className="pw-bank alif">
          <button type="button" className="pw-open" onClick={() => void openAlif()}>
            <span className="pw-logo"><img src="/banks/alif.svg" alt="" /></span>
            <strong>Alif Bank</strong>
            <span className="pw-cta">{t.alif} <ArrowUpRight size={15} aria-hidden="true" /></span>
          </button>
          {number("alif", WALLETS.alif)}
        </div>
      </div>
      {state && <p className="pw-note" role="status">{state === "failed" ? t.failed : t.copied}</p>}
      <p className="pw-hint">{t.hint(amount)}</p>
    </div>
  );
}

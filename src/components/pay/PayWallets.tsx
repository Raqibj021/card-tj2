import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { ALIF_PAY_URL, dcNextPaymentUrl, formatRecipient } from "../../lib/vizoraPay";
import { WALLETS } from "../../lib/startRepository";
import "./PayWallets.css";

const words = {
  ru: {
    pay: "Оплатить", open: ["Скопировать", "и открыть Alif"], copy: "Скопировать номер", copied: "Номер скопирован", failed: "Не удалось скопировать. Введите номер вручную.",
    steps: (sum?: string) => [
      [sum ? `Оплатите ${sum}` : "Оплатите нужную сумму", "В DC Next номер уже набран. В Alif вставьте скопированный номер."],
      ["Вернитесь на эту страницу", "Сохраните чек или сделайте его скриншот."],
      ["Отправьте нам чек", "Прикрепите его ниже. Без чека мы не увидим оплату."]
    ]
  },
  tj: {
    pay: "Пардохт", open: ["Нусха ва", "кушодани Alif"], copy: "Нусхаи рақам", copied: "Рақам нусха шуд", failed: "Нусха нашуд. Рақамро дастӣ ворид кунед.",
    steps: (sum?: string) => [
      [sum ? `${sum} пардохт кунед` : "Маблағро пардохт кунед", "Дар DC Next рақам аллакай навишта шудааст. Дар Alif рақами нусхашударо гузоред."],
      ["Ба ин саҳифа баргардед", "Расидро захира кунед ё скриншот гиред."],
      ["Расидро ба мо фиристед", "Онро дар поён замима кунед. Бе расид пардохтро намебинем."]
    ]
  },
  en: {
    pay: "Pay", open: ["Copy and", "open Alif"], copy: "Copy number", copied: "Number copied", failed: "Could not copy. Enter the number manually.",
    steps: (sum?: string) => [
      [sum ? `Pay ${sum}` : "Pay the amount due", "In DC Next the number is already filled in. In Alif paste the copied number."],
      ["Come back to this page", "Save the receipt or take a screenshot of it."],
      ["Send us the receipt", "Attach it below. We cannot see the payment without it."]
    ]
  }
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
          <button type="button" className="pw-open" aria-label={t.open.join(" ")} onClick={() => void openAlif()}><span>{t.open[0]}<br />{t.open[1]}</span></button>
        </div>
      </div>
      {state && <p className="pw-note" role="status">{state === "failed" ? t.failed : t.copied}</p>}
      <ol className="pw-steps">
        {t.steps(amount).map(([title, text], i) => <li key={title}><i aria-hidden="true">{i + 1}</i><span><b>{title}</b><small>{text}</small></span></li>)}
      </ol>
    </div>
  );
}

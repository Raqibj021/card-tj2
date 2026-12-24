import { useState } from "react";
import { dcNextPaymentUrl } from "../lib/vizoraPay";
import { Smartphone, ArrowUpRight, ShieldCheck, CreditCard, QrCode } from "lucide-react";

export default function VizoraPayPage() {
  const [lang,setLang]=useState<"TJ"|"RU"|"EN">("TJ");
  const [recipient,setRecipient]=useState("");
  const [kind,setKind]=useState(0);
  const [qty,setQty]=useState(1);
  const t = {TJ:["Телефонро гузор. Пардохт кун. Тайёр!","Пардохти бидуни тамос","Навъи лавҳаро интихоб кунед","Миқдор","Санҷиши DC Next","Рақами қабулкунанда","Кушодани DC Next","Пешнамоиш — фармоиш ҳоло дастрас нест","Рӯимизӣ","Часпак","Корт"],RU:["Приложи телефон. Оплати. Готово!","Бесконтактная оплата","Выберите формат таблички","Количество","Тест DC Next","Номер получателя","Открыть DC Next","Предпросмотр — заказы пока недоступны","Настольная","Наклейка","Карта"],EN:["Tap your phone. Pay. Done!","Contactless payments","Choose your NFC format","Quantity","Test DC Next","Recipient identifier","Open DC Next","Preview — ordering is not available yet","Stand","Sticker","Card"]}[lang];
  const valid=/^\d{16}$/.test(recipient.trim());
  return <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
    <section className="rounded-3xl bg-[#071b35] text-white p-6 md:p-12 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4"><div className="text-2xl font-black tracking-tight">VIZORA<span className="text-emerald-400"> PAY</span></div><div className="flex gap-2">{(["TJ","RU","EN"] as const).map(l=><button key={l} onClick={()=>setLang(l)} className={`rounded-full px-3 py-1 text-sm ${lang===l?"bg-white text-slate-900":"bg-white/10"}`}>{l}</button>)}</div></div>
      <div className="grid md:grid-cols-2 gap-8 items-center mt-10"><div><p className="text-emerald-300 text-sm uppercase tracking-widest">{t[1]}</p><h1 className="text-4xl md:text-5xl font-bold leading-tight mt-4">{t[0]}</h1><div className="flex gap-3 mt-6 text-sm"><ShieldCheck/> NFC + QR</div></div><div className="mx-auto w-52 rounded-3xl bg-white text-slate-900 p-6 shadow-2xl text-center rotate-3"><div className="font-black">VIZORA <span className="text-emerald-600">PAY</span></div><Smartphone className="mx-auto my-5 text-blue-600" size={72}/><QrCode className="mx-auto" size={48}/><p className="text-xs mt-3">NFC / QR</p></div></div>
    </section>
    <section className="rounded-2xl border border-slate-200/30 p-5 space-y-4"><h2 className="text-xl font-bold">{t[2]}</h2><div className="grid grid-cols-3 gap-2">{[8,9,10].map((n,i)=><button key={n} onClick={()=>setKind(i)} className={`rounded-xl border p-3 ${kind===i?"border-emerald-500 bg-emerald-500/10":"border-slate-400/30"}`}><CreditCard className="mx-auto mb-2"/>{t[n]}</button>)}</div><label className="flex items-center justify-between">{t[3]}<input className="w-24 rounded-lg border border-slate-400/40 bg-transparent p-2" type="number" min={1} max={1000} value={qty} onChange={e=>setQty(Math.max(1,Math.min(1000,Number(e.target.value)||1)))}/></label><p className="text-sm opacity-70">{t[7]}</p></section>
    <section className="rounded-2xl border border-slate-400/30 p-5 space-y-4"><h2 className="text-xl font-bold">{t[4]}</h2><label className="block text-sm">{t[5]}<input inputMode="numeric" autoComplete="off" maxLength={16} value={recipient} onChange={e=>setRecipient(e.target.value.replace(/\D/g,""))} className="block mt-2 w-full rounded-xl border border-slate-400/40 bg-transparent p-3" placeholder="0000000000000000"/></label>{valid?<a className="flex justify-center items-center gap-2 rounded-xl bg-blue-600 text-white p-3 font-semibold" href={dcNextPaymentUrl(recipient)}>{t[6]}<ArrowUpRight size={18}/></a>:<button disabled className="w-full rounded-xl bg-slate-500/20 p-3 opacity-50">{t[6]}</button>}</section>
  </main>;
}

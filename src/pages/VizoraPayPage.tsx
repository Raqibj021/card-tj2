import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, ChevronDown, Check, CreditCard, Nfc, QrCode, ShieldCheck, Smartphone, Store, Wallet } from "lucide-react";
import VizoraPayBrand from "../components/VizoraPayBrand";
import BankLogo from "../components/pay/BankLogo";
import { PAY_BANKS, payRepository } from "../lib/payRepository";
import { useApp } from "../context/AppContext";

export default function VizoraPayPage(){
 const {language}=useApp();
 const [showBanks,setShowBanks]=useState(false);
 const [enabled,setEnabled]=useState<string[]|null>(null);
 useEffect(()=>{void payRepository.bankSettings().then(rows=>setEnabled(rows.filter(row=>row.enabled).map(row=>row.code))).catch(()=>setEnabled(null));},[]);
 const availableBanks=PAY_BANKS.filter(b=>enabled===null||enabled.includes(b.code));
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const featured=["dc","alif","humo","eskhata","amonat","spitamen"];
 const steps=[
  {icon:Nfc,title:tr("Приложить телефон","Телефонро гузоштан","Tap the phone"),desc:tr("Или сканировать QR","Ё QR-ро скан кунед","Or scan the QR")},
  {icon:Wallet,title:tr("Выбрать банк","Интихоби бонк","Choose a bank"),desc:tr("При необходимости","Агар лозим бошад","If needed")},
  {icon:Check,title:tr("Оплатить","Пардохт кардан","Make a payment"),desc:tr("В приложении банка","Дар барномаи бонк","In your bank app")}
 ];
 return <main className="mx-auto max-w-6xl space-y-5 px-4 pb-10 pt-5 md:space-y-6 md:pt-8">
  <section className="relative overflow-hidden rounded-[28px] bg-[#071e38] text-white">
   <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl"/>
   <div className="relative grid items-center gap-5 p-5 sm:p-8 md:grid-cols-[1fr_265px] md:p-9">
    <div className="min-w-0">
     <VizoraPayBrand/>
     <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-emerald-200"><Nfc size={14}/> NFC <span className="opacity-50">+</span> QR</div>
     <h1 className="mt-3 max-w-[550px] text-[29px] font-black leading-[1.12] tracking-tight sm:text-[37px] md:text-[43px]">{tr("Приложи. Оплати. Готово!","Телефонро гузор. Пардохт кун. Тайёр!","Tap. Pay. Done!")}</h1>
     <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">{tr("NFC-таблички для магазинов, кафе и услуг. Одна постоянная ссылка — разные банки и кассы.","Лавҳаҳои NFC барои мағоза ва хизматрасонӣ. Як пайванди доимӣ барои бонкҳо ва хазинаҳо.","NFC signs for stores and services. One permanent link for your banks and registers.")}</p>
     <div className="mt-5 flex flex-wrap gap-2.5">
      <Link to="/pay/order" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-[#052b28] shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-300"><CreditCard size={18}/>{tr("Заказать NFC-табличку","Фармоиши лавҳаи NFC","Order an NFC sign")}<ArrowRight size={16}/></Link>
      <Link to="/pay/dashboard" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"><Store size={17}/>{tr("Мои кассы","Хазинаҳои ман","My registers")}</Link>
     </div>
    </div>
    <div className="hidden items-center justify-center md:flex" aria-hidden="true">
     <div className="relative w-[214px] rotate-[5deg] rounded-[27px] border border-white/60 bg-gradient-to-b from-white to-slate-100 p-5 text-center text-slate-900 shadow-[0_24px_65px_rgba(0,0,0,.28)]">
      <div className="text-sm font-black tracking-tight">VIZORA <span className="text-emerald-600">PAY</span></div>
      <div className="mx-auto mt-6 flex h-[94px] w-[94px] items-center justify-center rounded-2xl bg-[#e8f8f2]"><Smartphone size={55} className="text-emerald-700"/></div>
      <QrCode className="mx-auto mt-3 text-slate-700" size={40}/><div className="mt-3 text-[11px] font-bold uppercase tracking-widest text-slate-500">NFC / QR</div>
     </div>
    </div>
   </div>
  </section>
  <section className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-400/20 p-3 sm:gap-4 sm:p-4" aria-label={tr("Как работает","Чӣ тавр кор мекунад","How it works")}>
   {steps.map(({icon:Icon,title,desc},i)=><div key={title} className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl p-1.5 text-center sm:flex-row sm:gap-3 sm:text-left ${i>0?"border-l border-slate-400/15":""}`}>
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500"><Icon size={21}/></span>
    <span className="min-w-0"><b className="block text-[11px] leading-tight sm:text-sm">{i+1}. {title}</b><small className="mt-1 hidden text-[11px] opacity-60 sm:block">{desc}</small></span>
   </div>)}
  </section>
  <section id="banks" className="rounded-2xl border border-slate-400/20 p-4 sm:p-5">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <div><h2 className="text-lg font-bold">{tr("Поддерживаемые банки","Бонкҳои дастрас","Available banks")}</h2><p className="mt-0.5 text-xs opacity-60">{tr("Выбираются при заказе или настройке кассы","Ҳангоми фармоиш ё танзими хазина интихоб мешаванд","Choose them when ordering or setting up a register")}</p></div>
    <button type="button" aria-expanded={showBanks} aria-controls="pay-bank-directory" onClick={()=>setShowBanks(s=>!s)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-400/25 px-3 py-2 text-xs font-semibold hover:bg-slate-500/10">
     {showBanks?tr("Свернуть","Пӯшидан","Show less"):tr("Все банки","Ҳамаи бонкҳо","All banks")} ({availableBanks.length})<ChevronDown size={15} className={showBanks?"rotate-180 transition":"transition"}/>
    </button>
   </div>
   <div id="pay-bank-directory" className={`mt-3 grid gap-2 ${showBanks?"grid-cols-2 sm:grid-cols-3 lg:grid-cols-6":"grid-cols-3 sm:grid-cols-6"}`}>
    {(showBanks?availableBanks:availableBanks.filter(b=>featured.includes(b.code))).map(b=><div key={b.code} className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl bg-slate-500/[.055] p-2 text-center sm:flex-row sm:text-left">
     <BankLogo code={b.code} size={38}/><span className="line-clamp-2 text-[11px] font-semibold leading-tight sm:text-xs">{b.name}</span>
    </div>)}
   </div>
   <p className="mt-3 flex items-center gap-1.5 text-[11px] opacity-60"><ShieldCheck size={13}/>{tr("Автозаполнение реквизитов зависит от банка. Непроверенные ссылки не используются.","Пуркунии худкор аз бонк вобаста аст.","Automatic bank prefill depends on verified links.")}</p>
  </section>
  <div className="grid gap-3 sm:grid-cols-2">
   <Link to="/pay/order" className="group flex items-center gap-3 rounded-2xl border border-slate-400/20 p-4 transition hover:border-emerald-500/50 hover:bg-emerald-500/[.045]">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500"><CreditCard size={23}/></span><span className="min-w-0 flex-1"><b className="block text-sm">{tr("Нужна NFC-табличка?","Лавҳаи NFC лозим аст?","Need an NFC sign?")}</b><small className="mt-0.5 block text-xs opacity-60">{tr("Выбор формата и заказ","Интихоби намуд ва фармоиш","Choose a format and order")}</small></span><ArrowUpRight size={18} className="text-emerald-500"/>
   </Link>
   <Link to="/pay/dashboard" className="group flex items-center gap-3 rounded-2xl border border-slate-400/20 p-4 transition hover:border-emerald-500/50 hover:bg-emerald-500/[.045]">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500"><Store size={23}/></span><span className="min-w-0 flex-1"><b className="block text-sm">{tr("Уже есть табличка?","Аллакай лавҳа доред?","Already have a sign?")}</b><small className="mt-0.5 block text-xs opacity-60">{tr("Управление банками и кассами","Идораи бонкҳо ва хазинаҳо","Manage banks and registers")}</small></span><ArrowUpRight size={18} className="text-sky-500"/>
   </Link>
  </div>
 </main>;
}

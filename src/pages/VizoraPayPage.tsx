import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, Check, CreditCard, Nfc, QrCode, Smartphone, Store, Wallet } from "lucide-react";
import VizoraPayBrand from "../components/VizoraPayBrand";
import BankPicker from "../components/pay/BankPicker";
import { payRepository } from "../lib/payRepository";
import { useApp } from "../context/AppContext";

export default function VizoraPayPage(){
 const {language}=useApp();
 const [enabled,setEnabled]=useState<string[]|null>(null);
 useEffect(()=>{void payRepository.bankSettings().then(rows=>setEnabled(rows.filter(row=>row.enabled).map(row=>row.code))).catch(()=>setEnabled(null));},[]);
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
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
     <div className="mt-4 flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-emerald-200"><Nfc size={14}/> NFC <span className="opacity-50">+</span> QR</div>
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
   <h2 className="text-lg font-bold">{tr("Банки для оплаты","Бонкҳо барои пардохт","Payment banks")}</h2>
   <p className="mb-3 mt-0.5 text-xs opacity-60">{tr("Горят те, что уже работают. Остальные подключаем.","Равшанҳо аллакай кор мекунанд. Дигаронро пайваст мекунем.","The lit ones work now. We are connecting the rest.")}</p>
   <BankPicker live={enabled??["dc","alif"]} soonLabel={tr("Скоро","Ба наздикӣ","Coming soon")} soonText={tr("подключим в ближайшее время. Пока доступны","ба наздикӣ пайваст мешавад. Ҳоло дастрас","is coming soon. Available now")}/>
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

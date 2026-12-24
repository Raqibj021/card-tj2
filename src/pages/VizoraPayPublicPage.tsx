import VizoraPayBrand from "../components/VizoraPayBrand";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowUpRight, Copy, ShieldCheck, Wallet, AlertTriangle } from "lucide-react";
import { PAY_BANKS, payRepository, paymentUrl, type PublicPayRegister } from "../lib/payRepository";
import { useApp } from "../context/AppContext";

export default function VizoraPayPublicPage(){
 const {slug=""}=useParams();
 const {language}=useApp();
 const [data,setData]=useState<PublicPayRegister|null>(null);
 const [busy,setBusy]=useState(true),[error,setError]=useState(""),[selected,setSelected]=useState<string|null>(null),[copied,setCopied]=useState(false);
 const tr=(r:string,t:string,e:string)=>language==="ru"?r:language==="tj"?t:e;
 useEffect(()=>{let active=true;setBusy(true);setError("");
  void payRepository.publicRegister(slug).then(d=>{if(active){setData(d);setBusy(false);}}).catch(e=>{if(active){setError(e instanceof Error?e.message:String(e));setBusy(false);}});
  return()=>{active=false;};
 },[slug]);
 const wallets=useMemo(()=>data?.wallets??[],[data]);
 const extras=Boolean(data?.card||data?.reviews);
 useEffect(()=>{
  if(!data?.payment||extras||wallets.length!==1)return;
  const url=paymentUrl(wallets[0].bank,wallets[0].recipient);
  if(url)window.location.replace(url);
 },[data,extras,wallets]);
 if(busy)return <main className="mx-auto max-w-lg px-4 py-24 text-center" aria-busy="true">Vizora Pay · {tr("Загрузка…","Боргирӣ…","Loading…")}</main>;
 if(error)return <main className="mx-auto max-w-lg px-4 py-24 text-center"><AlertTriangle className="mx-auto text-amber-500"/><h1 className="mt-4 font-bold">{tr("Не удалось загрузить страницу","Саҳифа бор нашуд","Unable to load page")}</h1><p className="text-sm opacity-70">{error}</p></main>;
 if(!data)return <main className="mx-auto max-w-lg px-4 py-24 text-center"><ShieldCheck className="mx-auto text-amber-500"/><h1 className="mt-4 text-2xl font-bold">{tr("Табличка ещё не активирована","Лавҳа ҳанӯз фаъол нест","This sign is not active")}</h1><p className="mt-2 text-sm opacity-70">{tr("Обратитесь к владельцу торговой точки.","Ба соҳиби нуқтаи савдо муроҷиат кунед.","Please contact the merchant.")}</p></main>;
 const wallet=wallets.find(w=>w.bank===selected);
 const direct=wallet?paymentUrl(wallet.bank,wallet.recipient):null;
 const bankName=(code:string)=>PAY_BANKS.find(b=>b.code===code)?.name??code;
 const logo=(code:string)=>PAY_BANKS.find(b=>b.code===code)?.logo;
 const copy=async(value:string)=>{try{await navigator.clipboard.writeText(value);setCopied(true);}catch{setCopied(false);}};
 return <main className="mx-auto min-h-[80vh] max-w-xl px-4 py-9 space-y-5">
  <section className="rounded-3xl bg-[#071b35] text-white p-7 text-center"><div className="flex justify-center"><VizoraPayBrand/></div><h1 className="mt-5 text-3xl font-bold">{data.business}</h1><p className="mt-2 text-white/80">{data.branch&&data.branch+" · "}{data.label}</p><div className="mt-6 flex items-center justify-center gap-2 text-sm text-emerald-200"><ShieldCheck size={16}/>{tr("Проверенная торговая точка","Нуқтаи тасдиқшуда","Verified merchant")}</div></section>
  {data.payment&&<section className="rounded-3xl border border-slate-400/20 p-5 space-y-4"><h2 className="flex items-center gap-2 text-xl font-bold"><Wallet className="text-emerald-500"/>{tr("Выберите банк для оплаты","Бонкро барои пардохт интихоб намоед","Choose your bank")}</h2>
   {!wallets.length&&<p className="text-sm opacity-70">{tr("Реквизиты пока не добавлены","Реквизитҳо дастрас нестанд","No payment destinations available")}</p>}
   <div className="grid gap-2 sm:grid-cols-2">{wallets.map(w=><button type="button" key={w.bank} onClick={()=>{setSelected(w.bank);setCopied(false);}} className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${selected===w.bank?"border-emerald-500 bg-emerald-500/10":"border-slate-400/20"}`}>
    {logo(w.bank)?<img src={logo(w.bank)} alt="" className="h-10 w-10 rounded-lg bg-white p-1 object-contain"/>:<span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-500/10 font-bold">{bankName(w.bank).slice(0,2).toUpperCase()}</span>}
    <strong className="text-sm">{bankName(w.bank)}</strong></button>)}</div>
   {wallet&&<div className="rounded-2xl bg-slate-500/10 p-4 space-y-3"><p className="text-sm opacity-70">{tr("Номер получателя","Рақами қабулкунанда","Recipient")}</p><p className="break-all font-mono font-semibold">{wallet.recipient}</p>
    <div className="flex flex-wrap gap-2"><button className="inline-flex items-center gap-2 rounded-xl border border-slate-400/30 px-4 py-3" onClick={()=>void copy(wallet.recipient)}><Copy size={16}/>{copied?tr("Скопировано","Нусхабардорӣ шуд","Copied"):tr("Скопировать","Нусха","Copy")}</button>{direct&&<a href={direct} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white">{tr("Открыть оплату","Кушодани пардохт","Open payment")}<ArrowUpRight size={16}/></a>}</div>
    {!direct&&<p className="text-xs opacity-70">{tr("Автоматическое заполнение этого банка пока не подтверждено. Скопируйте номер и выполните перевод в банковском приложении.","Пайванди мустақими ин бонк тасдиқ нашудааст. Рақамро нусха гиред.","Direct link not yet verified. Copy the recipient and complete payment in your bank app.")}</p>}
   </div>}
  </section>}
  {(data.card||data.reviews)&&<section className="grid grid-cols-1 gap-3 sm:grid-cols-2">{data.card&&<a className="rounded-2xl border border-emerald-500/30 p-5 text-center font-semibold" href={data.card} target="_blank" rel="noopener noreferrer">{tr("Цифровая визитка","Варақаи рақамӣ","Digital business card")} <ArrowUpRight className="inline" size={16}/></a>}{data.reviews&&<a className="rounded-2xl border border-emerald-500/30 p-5 text-center font-semibold" href={data.reviews} target="_blank" rel="noopener noreferrer">{tr("Оставить отзыв Google","Шарҳ гузоштан","Review on Google")} <ArrowUpRight className="inline" size={16}/></a>}</section>}
  <p className="text-center text-xs opacity-60">{tr("Vizora Pay не принимает и не подтверждает переводы. Оплата осуществляется напрямую в приложении банка.","Vizora Pay пардохтро қабул намекунад.","Payments are handled by banks, not Vizora Pay.")}</p><Link to="/pay" className="block text-center text-sm underline">Vizora Pay</Link>
 </main>;
}

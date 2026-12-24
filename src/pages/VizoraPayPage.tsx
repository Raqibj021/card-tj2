import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, ShieldCheck, CreditCard, QrCode, Smartphone, ShoppingBag, Check } from "lucide-react";
import { PAY_BANKS, payRepository as api, dcNextPaymentUrl, type Merchant } from "../lib/payRepository";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
const styles={input:"w-full rounded-xl border border-slate-400/30 bg-transparent p-3",button:"rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50"};
const formats=[{code:"stand",ru:"Настольная табличка",tj:"Лавҳаи рӯимизӣ",en:"Desk stand"},{code:"sticker",ru:"NFC-наклейка",tj:"Часпак",en:"NFC sticker"},{code:"card",ru:"NFC-карта",tj:"Корти NFC",en:"NFC card"},{code:"custom",ru:"Индивидуальный дизайн",tj:"Тарҳи инфиродӣ",en:"Custom design"}] as const;
export default function VizoraPayPage(){
 const {user}=useAuth();const {language}=useApp();
 const [banks,setBanks]=useState<string[]>(["dc"]),[kind,setKind]=useState<string>("stand"),[qty,setQty]=useState(1);
 const [recipient,setRecipient]=useState(""),[merchantId,setMerchantId]=useState(""),[merchants,setMerchants]=useState<Merchant[]>([]);
 const [notes,setNotes]=useState(""),[design,setDesign]=useState("standard"),[prices,setPrices]=useState<{kind:string;price_tjs:number|null}[]>([]);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const tr=(r:string,t:string,e:string)=>language==="ru"?r:language==="tj"?t:e;
 useEffect(()=>{if(user)void api.merchants().then(setMerchants).catch(()=>{});void api.prices().then(setPrices).catch(()=>{});},[user]);
 const price=useMemo(()=>prices.find(x=>x.kind===kind)?.price_tjs??null,[prices,kind]);
 const estimate=price===null?null:Number(price)*qty;
 const order=async()=>{
  if(!user)return;
  setBusy(true);setMessage("");
  try{await api.createOrder(merchantId||null,kind,qty,banks,design,notes.trim());setMessage(tr("Заказ отправлен. Статус доступен в кабинете.","Фармоиш фиристода шуд.","Order submitted. Track it in your dashboard."));}
  catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 const valid=/^\d{16}$/.test(recipient);
 return <main className="mx-auto max-w-6xl px-4 py-8 space-y-7">
  <section className="overflow-hidden rounded-3xl bg-[#071b35] p-6 text-white md:p-12">
   <div className="text-2xl font-black tracking-tight">VIZORA<span className="text-emerald-400"> PAY</span></div>
   <div className="mt-9 grid items-center gap-8 md:grid-cols-2">
    <div><p className="text-sm font-semibold uppercase tracking-[.2em] text-emerald-300">NFC + QR</p><h1 className="mt-4 text-4xl font-bold leading-tight md:text-5xl">{tr("Приложи телефон. Оплати. Готово!","Телефонро гузор. Пардохт кун. Тайёр!","Tap your phone. Pay. Done!")}</h1><p className="mt-5 text-slate-300">{tr("Одна NFC-ссылка, любые кассы, несколько банков и удобное управление.","Як NFC барои бонкҳо ва хазинаҳо.","One permanent NFC link, multiple banks and registers.")}</p><Link to="/pay/dashboard" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-[#071b35]">{tr("Мой кабинет Vizora Pay","Ҳисоби Vizora Pay","My Vizora Pay dashboard")}<ArrowUpRight size={17}/></Link></div>
    <div className="mx-auto w-56 rotate-3 rounded-3xl bg-white p-6 text-center text-slate-900 shadow-2xl"><div className="font-black">VIZORA <span className="text-emerald-600">PAY</span></div><Smartphone className="mx-auto my-5 text-blue-600" size={72}/><QrCode className="mx-auto" size={48}/><p className="mt-3 text-xs">NFC / QR</p></div>
   </div>
  </section>
  <section id="banks" className="rounded-3xl border border-slate-400/30 p-5 md:p-7">
   <h2 className="text-2xl font-bold">{tr("Выберите банки","Бонкҳоро интихоб кунед","Choose banks")}</h2><p className="mt-2 text-sm opacity-70">{tr("Прямую ссылку подтверждаем отдельно для каждого банка.","Пайванди мустақим барои ҳар бонк санҷида мешавад.","Direct bank links require individual verification.")}</p>
   <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{PAY_BANKS.map(b=><button type="button" key={b.code} aria-pressed={banks.includes(b.code)} onClick={()=>setBanks(old=>old.includes(b.code)?old.filter(x=>x!==b.code):[...old,b.code])} className={`rounded-2xl border p-3 text-left transition ${banks.includes(b.code)?"border-emerald-500 bg-emerald-500/10":"border-slate-400/20"}`}>
    <span className="flex items-center gap-2">{b.logo?<img className="h-10 w-10 rounded-lg bg-white p-1 object-contain" src={b.logo} alt=""/>:<span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-500/10 font-bold">{b.name.slice(0,2)}</span>}<strong className="text-sm">{b.name}</strong>{banks.includes(b.code)&&<Check size={15} className="ml-auto text-emerald-500"/>}</span><span className="mt-2 block text-xs opacity-60">{b.verified?tr("Тестовая ссылка","Пайванди санҷишӣ","Test link"):tr("Ручной перевод","Интиқоли дастӣ","Manual transfer")}</span>
   </button>)}</div>
  </section>
  <section className="rounded-3xl border border-slate-400/30 p-5 md:p-7 space-y-5">
   <h2 className="flex items-center gap-2 text-2xl font-bold"><ShoppingBag/> {tr("Заказать NFC-таблички","Фармоиши лавҳаҳои NFC","Order NFC signs")}</h2>
   <div className="grid gap-3 md:grid-cols-4">{formats.map(f=><button key={f.code} className={`rounded-2xl border p-4 text-left ${kind===f.code?"border-emerald-500 bg-emerald-500/10":"border-slate-400/20"}`} onClick={()=>{setKind(f.code);setDesign(f.code==="custom"?"custom":"standard");}}><CreditCard className="mb-3 text-emerald-500"/><b>{f[language]}</b></button>)}</div>
   <div className="grid gap-3 md:grid-cols-2">
    <label className="text-sm">{tr("Количество","Миқдор","Quantity")}<input type="number" min={1} max={1000} className={`mt-2 ${styles.input}`} value={qty} onChange={e=>setQty(Math.max(1,Math.min(1000,Number(e.target.value)||1)))}/></label>
    <label className="text-sm">{tr("Мой бизнес (необязательно)","Тиҷорати ман (ихтиёрӣ)","My business (optional)")}<select className={`mt-2 ${styles.input}`} value={merchantId} onChange={e=>setMerchantId(e.target.value)}><option value="">{tr("Без привязки","Бе пайваст","No business selected")}</option>{merchants.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
   </div>
   <label className="block text-sm">{tr("Пожелания по дизайну и доставке","Хоҳишҳо барои тарҳ ва расонидан","Design and delivery notes")}<textarea className={`mt-2 min-h-28 ${styles.input}`} value={notes} maxLength={1000} onChange={e=>setNotes(e.target.value)} placeholder={tr("Цвет, логотип, адрес доставки, контактный телефон…","Ранг, логотип, суроға…","Colors, logo, delivery address, contact number…")}/></label>
   <p className="font-semibold">{tr("Предварительная стоимость","Арзиши тахминӣ","Estimated price")}: {estimate===null?tr("Уточняется после заявки","Баъд аз дархост","Quoted after review"):`${estimate.toLocaleString()} сомони`}</p>
   {message&&<p role="status" className="rounded-xl bg-emerald-500/10 p-3">{message}</p>}
   {user?<button disabled={busy||banks.length===0} className={styles.button} onClick={()=>void order()}>{busy?tr("Отправляется…","Фиристода мешавад…","Submitting…"):tr("Отправить заказ","Фармоиш додан","Place order")}</button>:<Link to="/login" className={`inline-block ${styles.button}`}>{tr("Войти для заказа","Воридшавӣ барои фармоиш","Sign in to order")}</Link>}
   <Link to="/pay/dashboard" className="ml-3 text-sm underline">{tr("Мои заказы","Фармоишҳои ман","My orders")}</Link>
  </section>
  <section className="rounded-3xl border border-slate-400/30 p-5 md:p-7 space-y-3">
   <h2 className="font-bold">{tr("Проверка ссылки DC Next","Санҷиши пайванди DC Next","DC Next link test")}</h2><label className="block text-sm">{tr("16-значный номер получателя","Рақами 16-рақама","16-digit recipient")}<input value={recipient} inputMode="numeric" maxLength={16} onChange={e=>setRecipient(e.target.value.replace(/\D/g,""))} className={`mt-2 ${styles.input}`} placeholder="0000000000000000"/></label>
   {valid?<a className={`inline-flex items-center gap-2 ${styles.button}`} href={dcNextPaymentUrl(recipient)} target="_blank" rel="noopener noreferrer">{tr("Открыть ссылку","Кушодани пайванд","Open link")}<ArrowUpRight size={17}/></a>:<button className={styles.button} disabled>{tr("Открыть ссылку","Кушодани пайванд","Open link")}</button>}
   <p className="flex items-center gap-2 text-xs opacity-70"><ShieldCheck size={15}/>{tr("Vizora Pay не списывает деньги и не проверяет факт перевода.","Vizora Pay интиқоли маблағро идора намекунад.","Vizora Pay does not process or verify transfers.")}</p>
  </section>
 </main>;
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, CreditCard, Minus, Plus, QrCode, Search, ShieldCheck, ShoppingBag, Sticker, X } from "lucide-react";
import BankLogo from "../components/pay/BankLogo";
import { PAY_BANKS, payRepository as api, type Merchant } from "../lib/payRepository";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";

type Format = "stand" | "sticker" | "card" | "custom";
const formats: {code:Format; icon:typeof CreditCard; ru:string; tj:string; en:string}[] = [
 {code:"stand",icon:QrCode,ru:"Настольная",tj:"Рӯимизӣ",en:"Desk stand"},
 {code:"sticker",icon:Sticker,ru:"Наклейка",tj:"Часпак",en:"Sticker"},
 {code:"card",icon:CreditCard,ru:"Карта",tj:"Корт",en:"Card"},
 {code:"custom",icon:ShoppingBag,ru:"Свой дизайн",tj:"Тарҳи шахсӣ",en:"Custom"}
];
const field="w-full min-w-0 rounded-xl border border-slate-400/25 bg-transparent px-3.5 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50";

export default function VizoraPayOrderPage(){
 const {language}=useApp();
 const {user,profile}=useAuth();
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const [kind,setKind]=useState<Format>("stand");
 const [quantity,setQuantity]=useState(1);
 const [banks,setBanks]=useState<string[]>(["dc"]);
 const [enabledBankCodes,setEnabledBankCodes]=useState<string[]|null>(null);
 const [bankOpen,setBankOpen]=useState(false);
 const [search,setSearch]=useState("");
 const searchRef=useRef<HTMLInputElement>(null);
 const [merchantId,setMerchantId]=useState("");
 const [merchants,setMerchants]=useState<Merchant[]>([]);
 const [prices,setPrices]=useState<{kind:string;price_tjs:number|null}[]>([]);
 const [contact,setContact]=useState("");
 const [address,setAddress]=useState("");
 const [notes,setNotes]=useState("");
 const [more,setMore]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [savedId,setSavedId]=useState("");
 const [extraError,setExtraError]=useState("");
 useEffect(()=>{
  if(user)void api.merchants().then(setMerchants).catch(()=>{});
  void api.prices().then(setPrices).catch(()=>{});
  void api.bankSettings().then(rows=>{
   const available=rows.filter(row=>row.enabled).map(row=>row.code);
   setEnabledBankCodes(available);
   setBanks(previous=>{const filtered=previous.filter(code=>available.includes(code));return filtered.length?filtered:available.slice(0,1);});
  }).catch(()=>setError(tr("Не удалось загрузить банки. Повторно откройте страницу.","Рӯйхати бонкҳо бор нашуд.","Could not load banks. Please reopen the page.")));
 },[user]);
 useEffect(()=>{if(profile?.phone)setContact(s=>s||profile.phone);},[profile?.phone]);
 useEffect(()=>{
  if(!bankOpen)return;
  const old=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setBankOpen(false);};
  document.addEventListener("keydown",onKey);
  searchRef.current?.focus();
  return()=>{document.body.style.overflow=old;document.removeEventListener("keydown",onKey);};
 },[bankOpen]);
 const perUnit=prices.find(p=>p.kind===kind)?.price_tjs??null;
 const total=perUnit===null?null:Number(perUnit)*quantity;
 const availableBanks=PAY_BANKS.filter(b=>enabledBankCodes!==null&&enabledBankCodes.includes(b.code));
 const results=useMemo(()=>PAY_BANKS.filter(b=>enabledBankCodes?.includes(b.code)&&b.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),[search,enabledBankCodes]);
 const selected=availableBanks.filter(b=>banks.includes(b.code));
 const toggle=(code:string)=>setBanks(old=>old.includes(code)?old.filter(v=>v!==code):[...old,code]);
 const isValidContact=/^[+()\d\s-]{7,25}$/.test(contact.trim());
 const placeOrder=async()=>{
  if(!user||busy)return;
  if(enabledBankCodes===null){setError(tr("Банки ещё не загружены.","Бонкҳо ҳанӯз бор нашудаанд.","Banks are still loading."));return;}
  if(banks.some(code=>!enabledBankCodes.includes(code))){setError(tr("Один из банков временно недоступен. Выберите другие банки.","Яке аз бонкҳо дастрас нест.","A bank is unavailable; please select another."));return;}
  if(banks.length===0){setBankOpen(true);setExtraError(tr("Выберите хотя бы один банк.","Камаш як бонкро интихоб кунед.","Select at least one bank."));return;}
  if(!isValidContact){setError(tr("Укажите действительный номер телефона.","Рақами телефони дурустро ворид кунед.","Enter a valid contact number."));return;}
  setBusy(true);setError("");setExtraError("");
  try{
   const sections=[`Контакт: ${contact.trim()}`,address.trim()?`Доставка: ${address.trim()}`:"",notes.trim()?`Пожелания: ${notes.trim()}`:""].filter(Boolean);
   const record=await api.createOrder(merchantId||null,kind,quantity,banks,kind==="custom"?"custom":"standard",sections.join("\n"));
   if(!record?.id)throw new Error(tr("Заказ не был подтверждён сервером.","Сервер фармоишро тасдиқ накард.","Server did not confirm the order."));
   setSavedId(record.id);
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 if(savedId)return <main className="mx-auto max-w-xl space-y-4 px-4 py-10">
  <section className="rounded-3xl border border-emerald-500/30 p-8 text-center"><span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500"><CheckCircle2 size={34}/></span><h1 className="mt-4 text-2xl font-bold">{tr("Заказ принят!","Фармоиш қабул шуд!","Order received!")}</h1><p className="mt-2 text-sm opacity-70">{tr("Мы сохранили вашу заявку. Статус можно посмотреть в кабинете Vizora Pay.","Дархости шумо сабт шуд. Ҳолати фармоиш дар ҳисоб аст.","Your order was saved. Track its status in your Vizora Pay dashboard.")}</p><p className="mt-3 font-mono text-xs opacity-60">№ {savedId.slice(0,8).toUpperCase()}</p><Link className={`${primary} mt-6 w-full`} to="/pay/dashboard">{tr("Мои заказы","Фармоишҳои ман","My orders")}<ArrowRight size={17}/></Link></section>
  <Link to="/pay" className="block text-center text-sm underline">{tr("Назад в Vizora Pay","Бозгашт ба Vizora Pay","Back to Vizora Pay")}</Link>
 </main>;
 return <main className="mx-auto max-w-5xl space-y-4 px-4 pb-10 pt-5 md:pt-7">
  <div className="flex items-center justify-between gap-3">
   <Link to="/pay" className="inline-flex items-center gap-1.5 text-sm opacity-70 transition hover:opacity-100"><ArrowLeft size={17}/>{tr("Vizora Pay","Vizora Pay","Vizora Pay")}</Link>
   <Link to="/pay/dashboard" className="text-xs font-semibold text-emerald-500">{tr("Мои заказы","Фармоишҳо","My orders")}</Link>
  </div>
  <div className="flex flex-wrap items-end justify-between gap-3"><div><span className="text-xs font-bold uppercase tracking-[.15em] text-emerald-500">NFC + QR</span><h1 className="mt-0.5 text-2xl font-black tracking-tight md:text-[30px]">{tr("Заказать NFC-табличку","Фармоиши лавҳаи NFC","Order an NFC sign")}</h1><p className="mt-1 text-sm opacity-65">{tr("Всё необходимое — в одной короткой форме.","Ҳамааш дар як шакли кӯтоҳ.","Everything in one quick form.")}</p></div><span className="hidden rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 md:inline-flex"><ShieldCheck size={14} className="mr-1"/> Vizora Pay</span></div>
  <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_290px]">
   <section className="min-w-0 space-y-4">
    <div className="rounded-[22px] border border-slate-400/25 p-4 sm:p-5">
     <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">1</span>{tr("Формат таблички","Намуди лавҳа","Choose a format")}</h2>
     <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{formats.map(f=>{const Icon=f.icon;return <button type="button" key={f.code} aria-pressed={kind===f.code} onClick={()=>setKind(f.code)} className={`relative flex min-h-[90px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-center transition ${kind===f.code?"border-emerald-500 bg-emerald-500/[.09] shadow-sm":"border-slate-400/20 hover:border-slate-400/50"}`}><Icon size={23} className={kind===f.code?"text-emerald-500":"opacity-65"}/><span className="text-xs font-semibold">{f[language]}</span>{kind===f.code&&<Check size={14} className="absolute right-2 top-2 text-emerald-500"/>}</button>;})}</div>
     <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-500/[.055] px-3 py-2.5">
      <span className="text-sm font-medium">{tr("Количество","Миқдор","Quantity")}</span>
      <div className="flex items-center gap-2"><button type="button" className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-400/25" aria-label={tr("Уменьшить","Кам кардан","Decrease")} onClick={()=>setQuantity(n=>Math.max(1,n-1))}><Minus size={17}/></button><input type="number" min={1} max={1000} className="w-12 bg-transparent text-center text-sm font-bold outline-none" aria-label={tr("Количество","Миқдор","Quantity")} value={quantity} onChange={e=>setQuantity(Math.min(1000,Math.max(1,Number(e.target.value)||1)))}/><button type="button" className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-400/25" aria-label={tr("Увеличить","Зиёд кардан","Increase")} onClick={()=>setQuantity(n=>Math.min(1000,n+1))}><Plus size={17}/></button></div>
     </div>
    </div>
    <div className="rounded-[22px] border border-slate-400/25 p-4 sm:p-5">
     <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">2</span>{tr("Банки для оплаты","Бонкҳо барои пардохт","Payment banks")}</h2>
     <button type="button" onClick={()=>{setExtraError("");setBankOpen(true);}} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-slate-400/25 p-2.5 text-left transition hover:border-emerald-500/70">
      <span className="flex flex-shrink-0 -space-x-2">{selected.slice(0,4).map(b=><BankLogo key={b.code} code={b.code} size={38} className="shadow-sm"/>)}{!selected.length&&<span className="text-xs opacity-60">{tr("Не выбраны","Интихоб нашудаанд","None selected")}</span>}</span>
      <span className="min-w-0 flex-1"><b className="block text-sm">{selected.length?tr(`Выбрано банков: ${selected.length}`,`Бонкҳо: ${selected.length}`,`${selected.length} selected`):tr("Выбрать банки","Интихоби бонкҳо","Choose banks")}</b><small className="mt-0.5 block text-[11px] opacity-60">{tr("Нажмите, чтобы изменить список","Барои тағйир додан пахш кунед","Tap to edit the list")}</small></span>
      <span className="rounded-lg bg-emerald-500/10 px-2 py-1.5 text-xs font-bold text-emerald-600">{tr("Изменить","Тағйир","Edit")}</span>
     </button>
     <p className="mt-2 text-xs opacity-60">{tr("Покупатель увидит выбранные банки. Прямой переход есть только там, где ссылка проверена.","Харидор бонкҳои интихобшударо мебинад.","Customers see the chosen banks. Direct links are provided only where verified.")}</p>
    </div>
    <div className="rounded-[22px] border border-slate-400/25 p-4 sm:p-5">
     <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">3</span>{tr("Контакты и доставка","Алоқа ва расонидан","Contact and delivery")}</h2>
     <div className="grid gap-2 sm:grid-cols-2"><label className="block text-xs font-semibold">{tr("Телефон для связи *","Телефон *","Contact phone *")}<input type="tel" autoComplete="tel" required maxLength={25} className={`mt-1 ${field}`} value={contact} onChange={e=>setContact(e.target.value)} placeholder="+992 900 00 00 00"/></label><label className="block text-xs font-semibold">{tr("Город или адрес","Шаҳр ё суроға","City or address")}<input maxLength={180} className={`mt-1 ${field}`} value={address} onChange={e=>setAddress(e.target.value)} placeholder={tr("Душанбе, ...","Душанбе, ...","Dushanbe, ...")}/></label></div>
     <button type="button" onClick={()=>setMore(s=>!s)} aria-expanded={more} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">{more?tr("Скрыть дополнительные пожелания","Пинҳон кардан","Hide optional details"):tr("Дополнительно: дизайн и пожелания","Иловагӣ: тарҳ ва хоҳишҳо","Optional: design and notes")}<ChevronDown size={15} className={more?"rotate-180":""}/></button>
     {more&&<div className="mt-3 space-y-3"><label className="block text-xs font-semibold">{tr("Пожелания по дизайну","Хоҳишҳо оид ба тарҳ","Design notes")}<textarea className={`mt-1 min-h-[74px] resize-y ${field}`} maxLength={500} value={notes} onChange={e=>setNotes(e.target.value)} placeholder={tr("Логотип, цвет, другие пожелания","Логотип, ранг, хоҳишҳо","Logo, colors, preferences")}/></label>{merchants.length>0&&<label className="block text-xs font-semibold">{tr("Привязать к моему бизнесу","Ба тиҷорати ман пайваст кардан","Link to my business")}<select className={`mt-1 ${field}`} value={merchantId} onChange={e=>setMerchantId(e.target.value)}><option value="">{tr("Не выбрано","Интихоб нашудааст","Not selected")}</option>{merchants.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>}</div>}
    </div>
    {error&&<p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-500">{error}</p>}
   </section>
   <aside className="space-y-3 lg:sticky lg:top-5">
    <section className="rounded-[22px] border border-slate-400/25 p-4 sm:p-5">
     <h2 className="mb-3 font-bold">{tr("Ваш заказ","Фармоиши шумо","Your order")}</h2>
     <div className="space-y-2.5 text-sm"><div className="flex justify-between gap-3"><span className="opacity-65">{tr("Товар","Мол","Product")}</span><b className="text-right">{formats.find(f=>f.code===kind)?.[language]}</b></div><div className="flex justify-between gap-3"><span className="opacity-65">{tr("Количество","Миқдор","Quantity")}</span><b>× {quantity}</b></div><div className="flex justify-between gap-3"><span className="opacity-65">{tr("Банки","Бонкҳо","Banks")}</span><b>{banks.length}</b></div></div>
     <div className="mt-4 flex items-baseline justify-between gap-2 border-t border-slate-400/20 pt-4"><span className="text-sm font-semibold">{tr("Итого","Ҳамагӣ","Total")}</span><strong className="text-lg font-black">{total===null?tr("По запросу","Бо дархост","On request"):`${total.toLocaleString("ru-RU")} ${tr("сом.","сом.","TJS")}`}</strong></div>
     <p className="mt-1 text-[11px] opacity-60">{tr("Окончательная цена подтверждается менеджером.","Нархи ниҳоиро менеҷер тасдиқ мекунад.","Final price confirmed by the manager.")}</p>
     {user?<button type="button" onClick={()=>void placeOrder()} disabled={busy||!banks.length||enabledBankCodes===null} className={`${primary} mt-4 w-full`}>{busy?tr("Отправляем…","Фиристода мешавад…","Submitting…"):tr("Отправить заказ","Фармоиш додан","Submit order")}<ArrowRight size={16}/></button>:<Link to="/login" state={{from:"/pay/order"}} className={`${primary} mt-4 w-full`}>{tr("Войти и оформить","Ворид шудан ва фармоиш додан","Sign in to order")}<ArrowRight size={16}/></Link>}
     {!user&&<p className="mt-2 text-center text-[11px] opacity-65">{tr("Для отправки нужен аккаунт Vizora.","Барои фармоиш ҳисоби Vizora лозим аст.","A Vizora account is required to submit.")}</p>}
    </section>
    <div className="flex items-start gap-2 rounded-xl bg-emerald-500/[.055] p-3 text-[11px] leading-relaxed opacity-75"><ShieldCheck size={17} className="shrink-0 text-emerald-500"/>{tr("Данные карты не нужны. Vizora Pay не списывает деньги.","Маълумоти корти шумо лозим нест. Vizora Pay маблағро намегирад.","No card data needed. Vizora Pay does not charge your account.")}</div>
   </aside>
  </div>

  {bankOpen&&<div className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setBankOpen(false);}}>
   <section role="dialog" aria-modal="true" aria-label={tr("Выбор банков","Интихоби бонкҳо","Choose banks")} className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[26px] bg-[var(--background,#111b2b)] shadow-2xl sm:max-h-[82vh] sm:rounded-[24px]" style={{background:"var(--surface, #fff)",color:"var(--ink, #122137)"}}>
    <header className="flex items-center justify-between gap-2 border-b border-slate-400/15 p-4"><div><h2 className="text-lg font-bold">{tr("Выберите банки","Бонкҳоро интихоб кунед","Choose banks")}</h2><p className="text-xs opacity-60">{tr(`Отмечено: ${banks.length}`,`Интихоб: ${banks.length}`,`Selected: ${banks.length}`)}</p></div><button type="button" className="rounded-lg p-2 hover:bg-slate-500/10" onClick={()=>setBankOpen(false)} aria-label={tr("Закрыть","Пӯшидан","Close")}><X size={22}/></button></header>
    <div className="border-b border-slate-400/15 px-4 py-3"><label className="flex items-center gap-2 rounded-xl border border-slate-400/25 px-3"><Search size={18} className="opacity-50"/><input ref={searchRef} className="w-full bg-transparent py-3 text-sm outline-none" placeholder={tr("Поиск банка","Ҷустуҷӯи бонк","Search banks")} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="mt-2 flex justify-between"><button type="button" onClick={()=>setBanks(availableBanks.map(b=>b.code))} className="text-xs font-semibold text-emerald-600">{tr("Выбрать все","Ҳамаро интихоб кардан","Select all")}</button><button type="button" onClick={()=>setBanks([])} className="text-xs opacity-60">{tr("Сбросить","Тоза кардан","Clear")}</button></div></div>
    <div className="grid flex-1 grid-cols-2 gap-2 overflow-y-auto p-4 sm:grid-cols-3">{results.map(b=><button type="button" key={b.code} aria-pressed={banks.includes(b.code)} onClick={()=>toggle(b.code)} className={`relative flex min-w-0 items-center gap-2 rounded-xl border p-2.5 text-left transition ${banks.includes(b.code)?"border-emerald-500 bg-emerald-500/10":"border-slate-400/20"}`}><BankLogo code={b.code} size={38}/><span className="min-w-0 break-words text-xs font-semibold leading-tight">{b.name}</span>{banks.includes(b.code)&&<Check size={13} className="absolute right-1.5 top-1 text-emerald-600"/>}</button>)}</div>
    {extraError&&<p role="alert" className="px-4 text-xs text-rose-500">{extraError}</p>}
    <footer className="border-t border-slate-400/15 bg-slate-500/[.04] p-4"><button type="button" className={`${primary} w-full`} onClick={()=>{if(!banks.length){setExtraError(tr("Выберите хотя бы один банк.","Камаш як бонк интихоб кунед.","Select at least one bank."));return;}setBankOpen(false);setExtraError("");}}>{tr("Готово","Тайёр","Done")} · {banks.length}<Check size={18}/></button></footer>
   </section>
  </div>}
 </main>;
}

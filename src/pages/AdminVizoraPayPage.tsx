import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Activity, ArrowUpRight, Ban, CheckCircle2, Copy, CreditCard, FileText, Landmark, RefreshCw, Search, ShieldCheck, ShoppingBag, Store, WalletCards } from "lucide-react";
import AdminShell from "../components/admin/AdminShell";
import BankLogo from "../components/pay/BankLogo";
import { PAY_BANKS, payAdminRepository as api, type Merchant, type Register, type Wallet, type PayOrder, type PayEvent, type BankSetting, type PayOwnerProfile } from "../lib/payRepository";

type Tab = "overview" | "orders" | "merchants" | "registers" | "banks" | "prices" | "history";
type ItemStatus = "all" | "pending" | "active" | "blocked" | "new" | "processing" | "completed" | "cancelled";
const names:Record<string,string>={new:"Новый",pending:"На проверке",active:"Активно",blocked:"Заблокировано",processing:"В работе",completed:"Выполнено",cancelled:"Отменено"};
const formatNames:Record<string,string>={stand:"Настольная табличка",sticker:"NFC-наклейка",card:"NFC-карта",custom:"Индивидуальный дизайн"};
const tabs:{id:Tab;title:string;icon:typeof ShoppingBag}[]=[
 {id:"overview",title:"Обзор",icon:Activity},
 {id:"orders",title:"Заказы",icon:ShoppingBag},
 {id:"merchants",title:"Бизнесы",icon:Store},
 {id:"registers",title:"Кассы",icon:WalletCards},
 {id:"banks",title:"Банки",icon:Landmark},
 {id:"prices",title:"Цены",icon:CreditCard},
 {id:"history",title:"История",icon:FileText}
];
const outline="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-sky-500 disabled:opacity-40";
const input="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500";
const shell="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const PAGE_SIZE=10;
const money=(sum:number|null)=>sum===null?"По согласованию":sum.toLocaleString("ru-RU",{maximumFractionDigits:2})+" сом.";
const displayDate=(date:string)=>new Date(date).toLocaleString("ru-RU",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
const Status=({value}:{value:string})=><span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${value==="active"||value==="completed"?"bg-emerald-50 text-emerald-700":value==="blocked"||value==="cancelled"?"bg-rose-50 text-rose-700":value==="pending"||value==="new"?"bg-amber-50 text-amber-700":"bg-blue-50 text-blue-700"}`}>{names[value]??value}</span>;

export default function AdminVizoraPayPage(){
 const [tab,setTab]=useState<Tab>("overview");
 const [merchants,setMerchants]=useState<Merchant[]>([]);
 const [registers,setRegisters]=useState<Register[]>([]);
 const [wallets,setWallets]=useState<Wallet[]>([]);
 const [orders,setOrders]=useState<PayOrder[]>([]);
 const [prices,setPrices]=useState<{kind:string;price_tjs:number|null}[]>([]);
 const [events,setEvents]=useState<PayEvent[]>([]);
 const [bankSettings,setBankSettings]=useState<BankSetting[]>([]);
 const [owners,setOwners]=useState<PayOwnerProfile[]>([]);
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState<ItemStatus>("all");
 const [page,setPage]=useState(1);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");

 const load=useCallback(async()=>{
  const tasks=[api.merchants(),api.registers(),api.wallets(),api.orders(),api.prices(),api.events(),api.bankSettings(),api.ownerProfiles()] as const;
  const results=await Promise.allSettled(tasks);
  // Each section loads independently: an error in one tab never hides orders or prices.
  for(let i=0;i<results.length;i++){
   const item=results[i];
   if(item.status==="fulfilled"){
    if(i===0)setMerchants(item.value as Merchant[]);
    if(i===1)setRegisters(item.value as Register[]);
    if(i===2)setWallets(item.value as Wallet[]);
    if(i===3)setOrders(item.value as PayOrder[]);
    if(i===4)setPrices(item.value as {kind:string;price_tjs:number|null}[]);
    if(i===5)setEvents(item.value as PayEvent[]);
    if(i===6)setBankSettings(item.value as BankSetting[]);
    if(i===7)setOwners(item.value as PayOwnerProfile[]);
   }
  }
  const failures=results.map((x,i)=>x.status==="rejected"?`${["Бизнесы","Кассы","Кошельки","Заказы","Цены","История","Банки","Владельцы"][i]}: ${x.reason instanceof Error?x.reason.message:String(x.reason)}`:"").filter(Boolean);
  setError(failures.join("; "));
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{setPage(1);setQuery("");},[tab]);
 const execute=async(fn:()=>Promise<unknown>,success="Сохранено")=>{
  if(busy)return;
  setBusy(true);setError("");setMessage("");
  try{await fn();await load();setMessage(success);}
  catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setBusy(false);}
 };
 const review=(kind:"merchant"|"register"|"order",id:string,status:string)=>{
  if(status==="blocked"&&!window.confirm("Заблокировать? Публичная NFC-ссылка станет недоступна."))return;
  const note=(status==="blocked"||status==="cancelled")?window.prompt("Причина решения (необязательно)"):"";
  if(note===null)return;
  void execute(()=>api.review(kind,id,status,note??""),"Статус обновлён");
 };
 const copy=async(value:string)=>{try{await navigator.clipboard.writeText(value);setMessage("Скопировано");}catch{setError("Браузер не разрешил копирование");}};
 const merchantName=(id:string)=>merchants.find(m=>m.id===id)?.name??"Неизвестный бизнес";
 const owner=(id:string)=>owners.find(p=>p.id===id);
 const walletsFor=(id:string)=>wallets.filter(w=>w.register_id===id);
 const pendingOrders=orders.filter(x=>x.status==="new").length;
 const pendingMerchants=merchants.filter(x=>x.status==="pending").length;
 const pendingRegisters=registers.filter(x=>x.status==="pending").length;
 const activeRegisters=registers.filter(x=>x.status==="active").length;
 const blockedRegisters=registers.filter(x=>x.status==="blocked").length;
 const bankEnabled=(code:string)=>bankSettings.find(b=>b.code===code)?.enabled??false;
 const count=Object.fromEntries([["orders",pendingOrders],["merchants",pendingMerchants],["registers",pendingRegisters]]);
 const data=useMemo(()=>{
  const q=query.trim().toLocaleLowerCase();
  const statusMatch=(s:string)=>filter==="all"||s===filter;
  if(tab==="orders")return orders.filter(o=>statusMatch(o.status)&&[o.id,o.kind,o.notes,o.bank_codes.join(" ")].join(" ").toLocaleLowerCase().includes(q));
  if(tab==="merchants")return merchants.filter(m=>statusMatch(m.status)&&[m.name,m.description,m.id].join(" ").toLocaleLowerCase().includes(q));
  if(tab==="registers")return registers.filter(x=>statusMatch(x.status)&&[x.label,x.slug,merchantName(x.merchant_id),walletsFor(x.id).map(w=>w.recipient).join(" ")].join(" ").toLocaleLowerCase().includes(q));
  if(tab==="history")return events.filter(e=>[e.action,e.merchant_id??"",e.id].join(" ").toLocaleLowerCase().includes(q));
  return [];
 },[tab,orders,merchants,registers,events,query,filter,wallets]);
 const filteredCount=data.length;
 const lastPage=Math.max(1,Math.ceil(filteredCount/PAGE_SIZE));
 const visible=data.slice((Math.min(page,lastPage)-1)*PAGE_SIZE,Math.min(page,lastPage)*PAGE_SIZE);

 return <AdminShell title="Vizora Pay" description="Все NFC-кассы, заказы, проверки и цены в одном месте" actions={<button type="button" onClick={()=>void execute(load,"Обновлено")} disabled={busy||loading} className={outline}><RefreshCw size={17}/><span className="hidden sm:inline">Обновить</span></button>} compact>
  <div className="space-y-4 px-1 py-3 md:px-2">
   {error&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><strong>Ошибка загрузки:</strong> {error}<button type="button" onClick={()=>void load()} className="ml-2 underline">Повторить</button></div>}
   {message&&<p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{message}</p>}
   <section className="grid grid-cols-2 gap-2 lg:grid-cols-4">
    {[
     {label:"Новые заказы",value:pendingOrders,tab:"orders" as Tab},
     {label:"Бизнесы на проверке",value:pendingMerchants,tab:"merchants" as Tab},
     {label:"Кассы на проверке",value:pendingRegisters,tab:"registers" as Tab},
     {label:"Активные NFC-кассы",value:activeRegisters,tab:"registers" as Tab}
    ].map(card=><button type="button" key={card.label} onClick={()=>{setTab(card.tab);setFilter(card.label==="Активные NFC-кассы"?"active":card.tab==="orders"?"new":"pending");}} className="rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm hover:border-sky-300"><span className="block text-[11px] font-semibold text-slate-500">{card.label}</span><b className="mt-2 block text-2xl text-slate-900">{card.value}</b></button>)}
   </section>

   <nav aria-label="Разделы Vizora Pay" className="flex gap-1.5 overflow-x-auto rounded-xl bg-white p-2 shadow-sm">{tabs.map(x=>{const Icon=x.icon;return <button type="button" key={x.id} aria-current={tab===x.id?"page":undefined} onClick={()=>{setTab(x.id);setFilter("all");}} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ${tab===x.id?"bg-[#0f365d] text-white":"text-slate-600 hover:bg-slate-100"}`}><Icon size={15}/>{x.title}{x.id in count&&count[x.id]>0&&<span className="rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{count[x.id]}</span>}</button>})}</nav>

   {tab==="overview"&&<section className="grid gap-3 md:grid-cols-2">
    <div className={shell}><h2 className="font-bold text-slate-900">Требуют внимания</h2><p className="mb-4 mt-1 text-xs text-slate-500">Новые обращения отображаются здесь сразу после загрузки.</p><div className="space-y-2">{[
     {title:"Обработать заказы",value:pendingOrders,to:"orders" as Tab},
     {title:"Проверить новые бизнесы",value:pendingMerchants,to:"merchants" as Tab},
     {title:"Активировать NFC-кассы",value:pendingRegisters,to:"registers" as Tab}
    ].map(a=><button key={a.to} type="button" onClick={()=>{setTab(a.to);setFilter(a.to==="orders"?"new":"pending");}} className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-3 text-left text-sm text-slate-800 hover:bg-slate-50"><span>{a.title}</span><b>{a.value}</b></button>)}</div></div>
    <div className={shell}><h2 className="font-bold text-slate-900">Состояние платформы</h2><div className="mt-3 grid grid-cols-2 gap-2">{[
     {label:"Бизнесы",value:merchants.length},{label:"Всего касс",value:registers.length},{label:"Активные",value:activeRegisters},{label:"Заблокированные",value:blockedRegisters},{label:"Банки",value:PAY_BANKS.length},{label:"Заказы",value:orders.length}
    ].map(x=><div className="rounded-xl bg-slate-50 p-3" key={x.label}><span className="block text-[11px] text-slate-500">{x.label}</span><b className="text-lg text-slate-900">{x.value}</b></div>)}</div><Link to="/pay" target="_blank" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-600">Открыть страницу Vizora Pay <ArrowUpRight size={14}/></Link></div>
   </section>}

   {["orders","merchants","registers","history"].includes(tab)&&<>
    <div className="flex flex-wrap gap-2">
     <label className="relative min-w-[190px] flex-1"><Search size={17} className="absolute left-3 top-3 text-slate-400"/><input value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} className={input+" pl-9"} placeholder="Найти запись, номер или название" aria-label="Поиск"/></label>
     {tab!=="history"&&<select aria-label="Фильтр статуса" className={input+" !w-auto"} value={filter} onChange={e=>{setFilter(e.target.value as ItemStatus);setPage(1);}}><option value="all">Все статусы</option>{(tab==="orders"?["new","processing","completed","cancelled"]:["pending","active","blocked"]).map(s=><option value={s} key={s}>{names[s]}</option>)}</select>}
    </div>
    {loading&&<p className="text-sm text-slate-500">Загружаем записи…</p>}
    {!loading&&visible.length===0&&<div className={shell+" text-center text-sm text-slate-500"}>По выбранным условиям записей нет.</div>}
   </>}

   {tab==="orders"&&<div className="space-y-2">{(visible as PayOrder[]).map(o=><article key={o.id} className={shell}>
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><ShoppingBag size={19} className="text-sky-700"/><strong className="text-sm text-slate-900">{formatNames[o.kind]??o.kind} · {o.quantity} шт.</strong></div><Status value={o.status}/></div>
    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500"><span>№ {o.id.slice(0,8)}</span><span>{displayDate(o.created_at)}</span><span>{o.bank_codes.length} банк(ов)</span><strong className="text-slate-800">{money(o.price_tjs)}</strong></div>
    {owner(o.owner_id)&&<p className="mt-2 text-xs text-slate-600">Заказчик: {owner(o.owner_id)?.full_name||owner(o.owner_id)?.email} · {owner(o.owner_id)?.phone||"телефон указан в заявке"}</p>}{o.notes&&<div className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{o.notes}</div>}
    <div className="mt-3 flex flex-wrap items-center gap-2">
     {o.status!=="cancelled"&&o.status!=="completed"&&<>
      <button className={outline} disabled={busy} onClick={()=>{const s=window.prompt("Итоговая стоимость заказа в сомони",String(o.price_tjs??""));if(s===null)return;const n=Number(s.replace(",","."));if(!s.trim()||!Number.isFinite(n)||n<0){setError("Введите положительную сумму или ноль.");return;}void execute(()=>api.quoteOrder(o.id,n),"Стоимость заказа сохранена");}}>Указать сумму</button>
      {o.status==="new"&&<button className={outline} disabled={busy} onClick={()=>review("order",o.id,"processing")}>В работу</button>}
      <button className={outline} disabled={busy} onClick={()=>review("order",o.id,"completed")}>Завершить</button>
      <button className={outline} disabled={busy} onClick={()=>review("order",o.id,"cancelled")}>Отменить</button>
     </>}
     <button className={outline} type="button" onClick={()=>void copy(o.id)}><Copy size={14}/> ID</button>
    </div>
   </article>)}</div>}

   {tab==="merchants"&&<div className="space-y-2">{(visible as Merchant[]).map(m=><article key={m.id} className={shell}>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><strong className="text-sm text-slate-900">{m.name}</strong>{m.description&&<p className="mt-1 text-xs text-slate-600">{m.description}</p>}{owner(m.owner_id)&&<p className="mt-1 text-xs text-slate-500">Владелец: {owner(m.owner_id)?.full_name||"—"} · {owner(m.owner_id)?.email||"—"}{owner(m.owner_id)?.phone&&" · "+owner(m.owner_id)?.phone}</p>}</div><Status value={m.status}/></div>
    {m.review_note&&<p className="mt-2 text-xs text-slate-600">Примечание: {m.review_note}</p>}
    <div className="mt-3 flex flex-wrap gap-2">{m.status!=="active"&&<button className={outline} disabled={busy} onClick={()=>review("merchant",m.id,"active")}><CheckCircle2 size={15}/>Одобрить</button>}{m.status!=="pending"&&<button className={outline} disabled={busy} onClick={()=>review("merchant",m.id,"pending")}>На проверку</button>}{m.status!=="blocked"&&<button className={outline} disabled={busy} onClick={()=>review("merchant",m.id,"blocked")}><Ban size={15}/>Блокировать</button>}</div>
   </article>)}</div>}

   {tab==="registers"&&<div className="space-y-2">{(visible as Register[]).map(reg=><article key={reg.id} className={shell}>
    <div className="flex flex-wrap items-start justify-between gap-2"><div><strong className="text-sm text-slate-900">{reg.label}</strong><p className="text-xs text-slate-500">{merchantName(reg.merchant_id)}</p></div><Status value={reg.status}/></div>
    <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 p-2"><code className="min-w-0 flex-1 truncate text-[11px] text-slate-700">vizora.tj/pay/m/{reg.slug}</code><button aria-label="Копировать NFC-ссылку" className={outline} onClick={()=>void copy(`https://vizora.tj/pay/m/${reg.slug}`)}><Copy size={15}/></button><a href={`/pay/m/${reg.slug}`} target="_blank" rel="noreferrer" title="Проверить NFC-страницу" className={outline}><ArrowUpRight size={15}/></a></div>
    <div className="mt-2 flex flex-wrap items-center gap-1.5">{walletsFor(reg.id).map(w=><div key={w.id} className="flex items-center gap-2 rounded-xl border border-slate-200 px-2 py-1.5"><BankLogo code={w.bank_code} size={29}/><span className="text-[11px] text-slate-800"><b>{PAY_BANKS.find(b=>b.code===w.bank_code)?.name??w.bank_code}</b><span className="block font-mono">{w.recipient}</span></span></div>)}{!walletsFor(reg.id).length&&<span className="text-xs text-amber-700">Банковские реквизиты не добавлены</span>}</div>
    <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500"><span>Оплата {reg.enable_payment?"✓":"–"}</span><span>Визитка {reg.enable_card?"✓":"–"}</span><span>Отзывы {reg.enable_reviews?"✓":"–"}</span></div>
    <div className="mt-3 flex flex-wrap gap-2">
     {reg.status!=="active"&&<button className={outline} disabled={busy} onClick={()=>review("register",reg.id,"active")}><ShieldCheck size={15}/>Проверено · Активировать</button>}
     {reg.status!=="pending"&&<button className={outline} disabled={busy} onClick={()=>review("register",reg.id,"pending")}>На проверку</button>}
     {reg.status!=="blocked"&&<button className={outline} disabled={busy} onClick={()=>review("register",reg.id,"blocked")}><Ban size={15}/>Блокировать</button>}
    </div>
   </article>)}</div>}

   {tab==="banks"&&<section className={shell}>
    <header className="flex items-center justify-between gap-2"><div><h2 className="font-bold text-slate-900">Банковский каталог</h2><p className="text-xs text-slate-500">Логотипы и текущая поддержка прямого открытия платежа.</p></div><span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{PAY_BANKS.length}</span></header>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{PAY_BANKS.map(b=><article key={b.code} className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 p-2.5"><BankLogo code={b.code} size={40}/><div className="min-w-0"><strong className="block truncate text-xs text-slate-800">{b.name}</strong><small className={b.verified?"text-emerald-700":"text-slate-500"}>{b.verified?"Прямая ссылка":"Ввод номера вручную"}</small></div><button type="button" disabled={busy||loading} aria-pressed={bankEnabled(b.code)} aria-label={`${b.name}: ${bankEnabled(b.code)?"Выключить":"Включить"}`} onClick={()=>{if(bankEnabled(b.code)&&!window.confirm(`Отключить ${b.name}? Банк исчезнет с NFC-страниц покупателей до повторного включения.`))return;void execute(()=>api.setBankEnabled(b.code,!bankEnabled(b.code)),`Банк ${b.name}: ${bankEnabled(b.code)?"выключен":"включён"}`);}} className={`ml-auto shrink-0 rounded-lg px-2 py-1.5 text-[10px] font-bold ${bankEnabled(b.code)?"bg-emerald-100 text-emerald-800":"bg-slate-200 text-slate-600"}`}>{bankEnabled(b.code)?"Вкл.":"Выкл."}</button></article>)}</div>
    <p className="mt-4 text-xs text-slate-500">Выключенный банк скрывается из выбора заказа и с публичных NFC-страниц. Прямое подключение доступно только по проверенной ссылке.</p>
   </section>}

   {tab==="prices"&&<section className="grid gap-3 sm:grid-cols-2">{prices.map(p=><form key={p.kind} className={shell+" flex flex-col gap-2"} onSubmit={event=>{event.preventDefault();const fd=new FormData(event.currentTarget);const raw=String(fd.get("price")??"").trim();const sum=raw===""?null:Number(raw.replace(",","."));if(sum!==null&&(!Number.isFinite(sum)||sum<0)){setError("Некорректная стоимость");return;}void execute(()=>api.setPrice(p.kind,sum),"Стоимость обновлена");}}><label className="text-sm font-bold text-slate-800">{formatNames[p.kind]??p.kind}</label><span className="text-xs text-slate-500">Цена за 1 единицу, сомони. Пустое поле — по запросу.</span><input name="price" type="number" min={0} step=".01" defaultValue={p.price_tjs??""} className={input} placeholder="По согласованию"/><button type="submit" disabled={busy} className={outline}>Сохранить цену</button></form>)}</section>}

   {tab==="history"&&<section className={shell}><h2 className="mb-3 font-bold text-slate-900">Журнал действий</h2><div className="divide-y divide-slate-100">{(visible as PayEvent[]).map(e=><div key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs text-slate-700"><span>{e.action}</span><time className="text-slate-500">{displayDate(e.created_at)}</time></div>)}</div></section>}

   {["orders","merchants","registers","history"].includes(tab)&&lastPage>1&&<div className="flex items-center justify-between rounded-xl bg-white p-3 text-xs text-slate-700"><span>Найдено: {filteredCount}</span><div className="flex items-center gap-2"><button className={outline} disabled={page<=1} onClick={()=>setPage(n=>Math.max(1,n-1))}>Назад</button><b>{Math.min(page,lastPage)} / {lastPage}</b><button className={outline} disabled={page>=lastPage} onClick={()=>setPage(n=>n+1)}>Далее</button></div></div>}
  </div>
 </AdminShell>;
}

import BankLogo from "../components/pay/BankLogo";
import { useCallback, useEffect, useState } from "react";
import { payAdminRepository as api, PAY_BANKS, type Merchant, type Register, type PayOrder, type Wallet, type PayEvent } from "../lib/payRepository";
import AdminShell from "../components/admin/AdminShell";
import { CheckCircle2, Ban, RefreshCw, ShoppingBag, ShieldCheck, History } from "lucide-react";
const box="rounded-2xl border border-slate-400/20 p-4 space-y-3";
const btn="rounded-xl border border-slate-400/40 px-3 py-2 text-sm disabled:opacity-50";
const status:Record<string,string>={pending:"Ожидает проверки",active:"Активно",blocked:"Заблокировано",new:"Новый",processing:"В работе",completed:"Завершён",cancelled:"Отменён"};
export default function AdminVizoraPayPage(){
 const [merchants,setMerchants]=useState<Merchant[]>([]),[registers,setRegisters]=useState<Register[]>([]);
 const [wallets,setWallets]=useState<Wallet[]>([]),[orders,setOrders]=useState<PayOrder[]>([]);
 const [events,setEvents]=useState<PayEvent[]>([]),[prices,setPrices]=useState<{kind:string;price_tjs:number|null}[]>([]);
 const [tab,setTab]=useState<"merchants"|"registers"|"orders"|"prices"|"history">("merchants");
 const [search,setSearch]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const load=useCallback(async()=>{
  const [m,r,w,o,e,p]=await Promise.all([api.merchants(),api.registers(),api.wallets(),api.orders(),api.events(),api.prices()]);
  setMerchants(m);setRegisters(r);setWallets(w);setOrders(o);setEvents(e);setPrices(p);
 },[]);
 useEffect(()=>{void load().catch(e=>setMessage(String(e)));},[load]);
 const perform=async(fn:()=>Promise<void>)=>{setBusy(true);setMessage("");try{await fn();await load();setMessage("Изменения сохранены");}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 const review=async(kind:"merchant"|"register"|"order",id:string,value:string)=>{if(value==="blocked"&&!window.confirm("Заблокировать запись?"))return;let note="";if(value==="blocked"||value==="cancelled"){note=window.prompt("Укажите причину (необязательно)")?.trim()??"";}await perform(()=>api.review(kind,id,value,note));};
 const merchantName=(id:string)=>merchants.find(m=>m.id===id)?.name??id.slice(0,8);
 const findWallets=(id:string)=>wallets.filter(w=>w.register_id===id);
 const filtered=(value:string)=>value.toLowerCase().includes(search.trim().toLowerCase());
 const tabs=[["merchants","Бизнесы"],["registers","Кассы и NFC"],["orders","Заказы"],["prices","Цены"],["history","История"]] as const;
 return <AdminShell title="Vizora Pay" description="Проверки, активация, таблички, заказы и цены" actions={<button className={btn} onClick={()=>void perform(async()=>{})} disabled={busy}><RefreshCw size={16}/></button>}>
 <div className="space-y-4 p-3 md:p-6">
  {message&&<p role="status" className="rounded-xl border border-emerald-500/30 p-3">{message}</p>}
  <div className="flex flex-wrap gap-2">{tabs.map(([id,label])=><button key={id} className={`${btn} ${tab===id?"bg-emerald-600 text-white":""}`} onClick={()=>setTab(id)}>{label}</button>)}</div>
  {tab!=="prices"&&<input className="w-full rounded-xl border border-slate-400/30 bg-transparent p-3" placeholder="Поиск по названию, статусу, номеру…" value={search} onChange={e=>setSearch(e.target.value)}/>}
  {tab==="merchants"&&<div className="grid gap-3">{merchants.filter(m=>filtered(m.name+" "+m.status)).map(m=><article className={box} key={m.id}>
   <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{m.name}</h2><span className="text-xs">{status[m.status]??m.status}</span></div>{m.description&&<p className="text-sm">{m.description}</p>}{m.review_note&&<p className="text-xs opacity-70">{m.review_note}</p>}
   <div className="flex flex-wrap gap-2"><button disabled={busy} className={btn} onClick={()=>void review("merchant",m.id,"active")}><CheckCircle2 size={16} className="inline"/> Активировать</button><button disabled={busy} className={btn} onClick={()=>void review("merchant",m.id,"pending")}>На проверку</button><button disabled={busy} className={btn} onClick={()=>void review("merchant",m.id,"blocked")}><Ban size={16} className="inline"/> Блокировать</button></div>
  </article>)}</div>}
  {tab==="registers"&&<div className="grid gap-3">{registers.filter(r=>filtered(r.label+" "+r.status+" "+merchantName(r.merchant_id))).map(r=><article className={box} key={r.id}>
   <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold"><ShieldCheck size={17} className="inline mr-2"/>{r.label} · {merchantName(r.merchant_id)}</h2><span className="text-xs">{status[r.status]??r.status}</span></div>
   <p className="break-all text-sm opacity-70">{`/pay/m/${r.slug}`}</p>
   <div className="space-y-1 text-sm">{findWallets(r.id).map(w=><p key={w.id}><BankLogo code={w.bank_code} size={31} className="mr-2"/>{PAY_BANKS.find(b=>b.code===w.bank_code)?.name??w.bank_code}: {w.recipient}</p>)}</div>
   <p className="text-xs opacity-70">Оплата: {r.enable_payment?"да":"нет"} · Визитка: {r.enable_card?"да":"нет"} · Google: {r.enable_reviews?"да":"нет"}</p>
   <div className="flex flex-wrap gap-2"><button disabled={busy} className={btn} onClick={()=>void review("register",r.id,"active")}>Проверено · Активировать</button><button disabled={busy} className={btn} onClick={()=>void review("register",r.id,"pending")}>На проверку</button><button disabled={busy} className={btn} onClick={()=>void review("register",r.id,"blocked")}>Блокировать</button></div>
  </article>)}</div>}
  {tab==="orders"&&<div className="grid gap-3">{orders.filter(o=>filtered(o.kind+" "+o.status+" "+o.id)).map(o=><article className={box} key={o.id}>
   <div className="flex justify-between gap-2"><h2 className="font-bold flex gap-2"><ShoppingBag size={18}/>{o.kind} × {o.quantity}</h2><span>{status[o.status]??o.status}</span></div>
   <p className="text-xs opacity-70">{new Date(o.created_at).toLocaleString()} · #{o.id.slice(0,8)} · {o.design_option}</p>
   <p className="text-sm">{o.bank_codes.map(b=>PAY_BANKS.find(x=>x.code===b)?.name??b).join(", ")}</p>{o.notes&&<p className="text-sm">{o.notes}</p>}<b>{o.price_tjs===null?"Цена уточняется":`${o.price_tjs} сомони`}</b><button className={btn} disabled={busy||o.status==="cancelled"||o.status==="completed"} onClick={()=>{const val=window.prompt("Укажите итоговую сумму заказа в сомони",String(o.price_tjs??""));if(val===null||val.trim()==="")return;const amount=Number(val);if(!Number.isFinite(amount)||amount<0){setMessage("Неверная сумма");return;}void perform(()=>api.quoteOrder(o.id,amount));}}>Указать стоимость</button>
   <div className="flex flex-wrap gap-2">{(["new","processing","completed","cancelled"] as const).map(s=><button disabled={busy||s===o.status} key={s} className={btn} onClick={()=>void review("order",o.id,s)}>{status[s]}</button>)}</div>
  </article>)}</div>}
  {tab==="prices"&&<div className="grid gap-3 sm:grid-cols-2">{prices.map(p=><article className={box} key={p.kind}><h2 className="font-bold">{p.kind}</h2><p className="text-xs opacity-60">Сомони за единицу</p><input id={`price-${p.kind}`} className="w-full rounded-xl border border-slate-400/30 bg-transparent p-3" type="number" min="0" step=".01" defaultValue={p.price_tjs??""} placeholder="Не установлена"/><button className={btn} disabled={busy} onClick={()=>void perform(async()=>{const s=document.getElementById(`price-${p.kind}`) as HTMLInputElement;const n=s.value===""?null:Number(s.value);if(n!==null&&(!Number.isFinite(n)||n<0))throw new Error("Неверная цена");await api.setPrice(p.kind,n);})}>Сохранить цену</button></article>)}</div>}
  {tab==="history"&&<div className={box}><h2 className="flex gap-2 font-bold"><History/> Журнал действий</h2>{events.filter(e=>filtered(e.action+" "+(e.merchant_id??""))).slice(0,100).map(e=><div className="border-b border-slate-400/20 py-2 text-xs" key={e.id}>{new Date(e.created_at).toLocaleString()} · {e.action} · {e.merchant_id?merchantName(e.merchant_id):"заказ"} </div>)}</div>}
 </div></AdminShell>;
}

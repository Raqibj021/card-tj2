import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { ArrowLeft, Check, CheckCircle2, Hammer, Inbox, PackageCheck, Plus, XCircle, Zap } from "lucide-react";
import BankLogo from "../components/pay/BankLogo";
import { orderItems, payRepository as api, type Merchant, type PayEvent, type PayOrder, type Register } from "../lib/payRepository";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import "../components/pay/pay.css";

const kinds:Record<string,[string,string,string]>={stand:["Настольная табличка","Лавҳаи рӯимизӣ","Desk stand"],sticker:["NFC-наклейка","Часпаки NFC","NFC sticker"],card:["NFC-карта","Корти NFC","NFC card"],custom:["Свой дизайн","Тарҳи шахсӣ","Custom design"]};
const STEPS=["new","processing","completed"];

/** Customer's orders. The status set in admin appears here by itself. */
export default function VizoraPayOrdersPage(){
 const {language}=useApp();
 const {user}=useAuth();
 const sentId=(useLocation().state as {sent?:string}|null)?.sent;
 const [orders,setOrders]=useState<PayOrder[]|null>(null),[merchants,setMerchants]=useState<Merchant[]>([]),[registers,setRegisters]=useState<Register[]>([]),[events,setEvents]=useState<PayEvent[]>([]);
 const [failed,setFailed]=useState(false);
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const userId=user?.id;
 const load=useCallback(async()=>{
  if(!userId)return;
  try{
   const [o,m,r,e]=await Promise.all([api.orders(),api.merchants(),api.registers(),api.events()]);
   setOrders(o.filter(x=>x.owner_id===userId));setMerchants(m);setRegisters(r);setEvents(e);setFailed(false);
  }catch{setFailed(true);}
 },[userId]);
 useEffect(()=>{
  void load();
  const refresh=()=>{if(!document.hidden)void load();};
  const timer=window.setInterval(refresh,20_000);
  document.addEventListener("visibilitychange",refresh);
  return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
 },[load]);
 const date=(value:string)=>{const d=new Date(value),two=(n:number)=>String(n).padStart(2,"0");return `${two(d.getDate())}.${two(d.getMonth()+1)}, ${two(d.getHours())}:${two(d.getMinutes())}`;};
 const reached=(o:PayOrder,step:string)=>step==="new"?o.created_at:events.find(e=>e.order_id===o.id&&e.action==="pay_orders.review"&&e.detail.new_status===step&&e.detail.old_status!==step)?.created_at;
 const steps=[{icon:Check,text:tr("Принята","Қабул шуд","Received")},{icon:Hammer,text:tr("В работе","Дар кор","In progress")},{icon:PackageCheck,text:tr("Готово","Тайёр","Ready")}];
 const hint=(status:string)=>status==="new"?tr("Проверяем реквизиты. Скоро возьмём в работу.","Маълумотро месанҷем. Ба наздикӣ ба кор мегирем.","We are checking your details."):status==="processing"?tr("Готовим ваши таблички.","Лавҳаҳои шуморо омода мекунем.","We are preparing your signs."):tr("Таблички готовы. Мы свяжемся с вами, чтобы передать их.","Лавҳаҳо тайёранд. Барои супоридан бо шумо тамос мегирем.","Your signs are ready. We will contact you to hand them over.");

 return <main className="vpo vpm">
  <header className="vpo-head"><Link to="/pay"><ArrowLeft size={16}/>Vizora Pay</Link><div><h1>{tr("Мои заявки","Дархостҳои ман","My orders")}</h1><Link to="/pay/order" className="vpm-new"><Plus size={17}/>{tr("Новая","Нав","New")}</Link></div></header>
  {sentId&&<p role="status" className="vpm-sent"><CheckCircle2 size={22}/><span><b>{tr("Заявка отправлена","Дархост фиристода шуд","Order sent")}</b>{tr("Следите за ней здесь: статус обновляется сам.","Онро дар ин ҷо пайгирӣ кунед: ҳолат худаш нав мешавад.","Follow it here: the status updates by itself.")}</span></p>}
  {failed&&<p role="alert" className="vpo-err">{tr("Не удалось обновить заявки. Проверьте интернет.","Дархостҳо нав нашуданд. Интернетро санҷед.","Could not refresh. Check your internet.")} <button type="button" onClick={()=>void load()}>{tr("Повторить","Аз нав","Try again")}</button></p>}
  {orders===null&&!failed&&<p className="vpm-wait" aria-busy="true">{tr("Загружаем заявки…","Дархостҳо бор мешаванд…","Loading orders…")}</p>}
  {orders?.length===0&&<section className="vpo-card vpo-done"><Inbox size={44}/><h1>{tr("Заявок пока нет","Ҳоло дархост нест","No orders yet")}</h1><p>{tr("Закажите табличку, и здесь будет видно, на каком она шаге.","Лавҳа фармоиш диҳед, ва дар ин ҷо қадами он намоён мешавад.","Order a sign and follow its progress here.")}</p><Link className="vpo-send" to="/pay/order">{tr("Заказать табличку","Фармоиши лавҳа","Order a sign")}</Link></section>}
  <div className="vpm-list">{orders?.map(o=>{
   const at=STEPS.indexOf(o.status),off=o.status==="cancelled";
   const reg=registers.find(r=>r.id===o.register_id),shop=merchants.find(m=>m.id===o.merchant_id),live=reg?.status==="active"&&shop?.status==="active";
   return <article key={o.id} className={`vpo-card ${o.id===sentId?"vpm-fresh":""}`}>
    <header><strong>{shop?.name??tr("Заявка","Дархост","Order")}</strong><small>№ {o.id.slice(0,8).toUpperCase()}</small></header>
    {off?<p className="vpm-off"><XCircle size={20}/><span><b>{tr("Заявка отменена","Дархост бекор шуд","Order cancelled")}</b>{o.admin_note}</span></p>:<>
     <ol className="vpm-steps">{steps.map((s,i)=>{const Icon=i<at?Check:s.icon,when=i<=at?reached(o,STEPS[i]):undefined;return <li key={s.text} className={i<at||(i===at&&at===2)?"done":i===at?"now":""} aria-current={i===at?"step":undefined}><span><Icon size={19}/></span><b>{s.text}</b><small>{when?date(when):""}</small></li>;})}</ol>
     <p className="vpm-hint">{hint(o.status)}</p>
     {o.admin_note&&<p className="vpm-hint">{o.admin_note}</p>}
    </>}
    <ul>{orderItems(o).map(i=><li key={i.kind}><span>{kinds[i.kind]?tr(...kinds[i.kind]):i.kind}</span><b>× {i.quantity}</b></li>)}
     <li><span className="vpm-banks">{o.bank_codes.map(code=><BankLogo key={code} code={code} size={30}/>)}</span><strong>{o.price_tjs===null?tr("Цена по запросу","Нарх бо дархост","Price on request"):`${Number(o.price_tjs).toLocaleString("ru-RU")} ${tr("сомони","сомонӣ","TJS")}`}</strong></li></ul>
    {live&&!off&&<Link to="/pay/dashboard" className="vpm-live"><Zap size={17}/>{tr("Оплата по табличке включена. Реквизиты и QR","Пардохт фаъол аст. Реквизитҳо ва QR","Payments are on. Details and QR")}</Link>}
   </article>;})}</div>
 </main>;
}

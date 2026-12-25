import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Copy, Check, CheckCircle2, Hammer, Inbox, PackageCheck, Plus, XCircle, Zap } from "lucide-react";
import { ALIF_PAY_URL, dcNextPaymentUrl } from "../lib/vizoraPay";
import { WALLETS } from "../lib/startRepository";
import BankLogo from "../components/pay/BankLogo";
import { orderItems, payRepository as api, type Merchant, type PayEvent, type PayOrder, type Register } from "../lib/payRepository";
import VizoraPayBrand from "../components/VizoraPayBrand";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import "../components/pay/pay.css";
import "../components/pay/pay-checkout.css";

const kinds:Record<string,[string,string,string]>={stand:["Настольная табличка","Лавҳаи рӯимизӣ","Desk stand"],sticker:["NFC-наклейка","Часпаки NFC","NFC sticker"],card:["NFC-карта","Корти NFC","NFC card"],custom:["Свой дизайн","Тарҳи шахсӣ","Custom design"]};
const STEPS=["new","processing","completed"];
const PAGE_SIZE=10;

/** Customer's orders. The status set in admin appears here by itself. */
export default function VizoraPayOrdersPage(){
 const {language}=useApp();
 const {user}=useAuth();
 const sentId=(useLocation().state as {sent?:string}|null)?.sent;
 const [orders,setOrders]=useState<PayOrder[]|null>(null),[merchants,setMerchants]=useState<Merchant[]>([]),[registers,setRegisters]=useState<Register[]>([]),[events,setEvents]=useState<PayEvent[]>([]);
 const [failed,setFailed]=useState(false);
 const [expanded,setExpanded]=useState<string|null>(sentId??null);
 const [page,setPage]=useState(1);
 const [receiptBusy,setReceiptBusy]=useState(""),[receiptError,setReceiptError]=useState("");
 const [copyMessage,setCopyMessage]=useState("");
 const [receiptErrorId,setReceiptErrorId]=useState("");
 const [dcRecipient,setDcRecipient]=useState<string|null>(null);
 useEffect(()=>{let active=true;setDcRecipient(null);if(user?.id)void api.checkoutDc().then(v=>{if(active)setDcRecipient(v);}).catch(()=>{});return()=>{active=false;};},[user?.id]);
 const copyPayment=async(number:string,url?:string)=>{try{await navigator.clipboard.writeText(number);setCopyMessage(tr("Номер скопирован","Рақам нусха шуд","Number copied"));if(url)window.location.assign(url);}catch{setCopyMessage(tr("Не удалось скопировать. Номер можно ввести вручную.","Нусха нашуд. Рақамро дастӣ ворид кунед.","Could not copy. Enter the number manually."));}};
 const upload=async(o:PayOrder,form:HTMLFormElement)=>{if(receiptBusy||o.price_tjs===null)return;const fields=new FormData(form),file=fields.get("receipt");if(!(file instanceof File)||!file.size)return;setReceiptBusy(o.id);setReceiptErrorId(o.id);setReceiptError("");try{await api.submitReceipt(o.id,String(fields.get("payer")??""),file,Number(o.price_tjs));await load();}catch(e){setReceiptError((e as {message?:string})?.message??String(e));}finally{setReceiptBusy("");}};
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const userId=user?.id;
 const load=useCallback(async()=>{
  if(!userId)return;
  try{
   const [o,m,r,e]=await Promise.all([api.orders(),api.merchants(),api.registers(),api.events()]);
   setOrders(o.filter(x=>x.owner_id===userId).sort((a,b)=>b.created_at.localeCompare(a.created_at)));setMerchants(m);setRegisters(r);setEvents(e);setFailed(false);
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
 const pageCount=Math.max(1,Math.ceil((orders?.length??0)/PAGE_SIZE));
 const currentPage=Math.min(page,pageCount);
 const statusFor=(o:PayOrder):[string,string]=>o.status==="cancelled"?["cancelled",tr("Отменён","Бекор шуд","Cancelled")]:o.delivered_at?["delivered",tr("Выдано","Супорида шуд","Delivered")]:o.status==="completed"?["completed",tr("Готово","Тайёр","Ready")]:o.status==="processing"?["processing",tr("Изготавливается","Истеҳсол","In production")]:o.payment_status==="review"?["review",tr("Чек на проверке","Расид дар санҷиш","Receipt review")]:o.payment_status==="rejected"?["rejected",tr("Чек отклонён","Расид рад шуд","Receipt rejected")]:o.price_tjs===null?["quote",tr("Ожидает цены","Интизори нарх","Awaiting quote")]:["awaiting",tr("Ожидает оплаты","Интизори пардохт","Awaiting payment")];
 const steps=[{icon:Check,text:tr("Проверка","Санҷиш","Review")},{icon:Hammer,text:tr("Изготовление","Истеҳсол","Production")},{icon:PackageCheck,text:tr("Готово","Тайёр","Ready")}];
 const hint=(status:string)=>status==="new"?tr("После подтверждения оплаты начнём изготовление.","Пас аз тасдиқи пардохт истеҳсолро оғоз мекунем.","Production starts after payment approval."):status==="processing"?tr("Готовим ваши таблички.","Лавҳаҳои шуморо омода мекунем.","We are preparing your signs."):tr("Таблички готовы. Мы свяжемся с вами, чтобы передать их.","Лавҳаҳо тайёранд. Барои супоридан бо шумо тамос мегирем.","Your signs are ready. We will contact you to hand them over.");

 return <main className="vpo vpm vpm-branded">
  <header className="vpo-head vpm-hero"><Link to="/pay"><ArrowLeft size={16}/><VizoraPayBrand tone="white" className="h-6"/></Link><div><h1>{tr("Мои заявки","Дархостҳои ман","My orders")}</h1><Link to="/pay/order" className="vpm-new"><Plus size={17}/>{tr("Новая","Нав","New")}</Link></div></header>
  {sentId&&<p role="status" className="vpm-sent"><CheckCircle2 size={22}/><span><b>{tr("Заказ создан","Фармоиш эҷод шуд","Order created")}</b>{tr("Оплатите заказ ниже и отправьте чек. Если цена по запросу, дождитесь расчёта.","Дар поён пардохт кунед ва расидро фиристед. Агар нарх муайян набошад, ҳисобро интизор шавед.","Pay below and send the receipt. For a custom price, wait for a quote.")}</span></p>}
  {failed&&<p role="alert" className="vpo-err">{tr("Не удалось обновить заявки. Проверьте интернет.","Дархостҳо нав нашуданд. Интернетро санҷед.","Could not refresh. Check your internet.")} <button type="button" onClick={()=>void load()}>{tr("Повторить","Аз нав","Try again")}</button></p>}
  {orders===null&&!failed&&<p className="vpm-wait" aria-busy="true">{tr("Загружаем заявки…","Дархостҳо бор мешаванд…","Loading orders…")}</p>}
  {orders?.length===0&&<section className="vpo-card vpo-done"><Inbox size={44}/><h1>{tr("Заявок пока нет","Ҳоло дархост нест","No orders yet")}</h1><p>{tr("Закажите табличку, и здесь будет видно, на каком она шаге.","Лавҳа фармоиш диҳед, ва дар ин ҷо қадами он намоён мешавад.","Order a sign and follow its progress here.")}</p><Link className="vpo-send" to="/pay/order">{tr("Заказать табличку","Фармоиши лавҳа","Order a sign")}</Link></section>}
  {!!orders?.length&&<p className="vpm-list-count">{tr("Всего заявок","Ҳамагӣ дархостҳо","Total orders")}: {orders.length}</p>}
  <div className="vpm-list">{orders?.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE).map(o=>{
   const at=STEPS.indexOf(o.status),off=o.status==="cancelled";
   const reg=registers.find(r=>r.id===o.register_id),shop=merchants.find(m=>m.id===o.merchant_id),live=reg?.status==="active"&&shop?.status==="active";
   const open=expanded===o.id,[status,statusLabel]=statusFor(o),amount=o.price_tjs===null?tr("По запросу","Бо дархост","On request"):`${Number(o.price_tjs).toLocaleString("ru-RU")} ${tr("сомони","сомонӣ","TJS")}`;
   return <article key={o.id} className={`vpo-card vpm-order-card ${open?"vpm-fresh":""}`}>
    <button type="button" className="vpm-order-toggle" aria-expanded={open} aria-controls={`order-${o.id}`} disabled={!!receiptBusy&&receiptBusy!==o.id} onClick={()=>{setExpanded(open?null:o.id);setCopyMessage("");}}><span className="vpm-order-identity"><strong>{shop?.name??tr("Заявка","Дархост","Order")}</strong><small>№ {o.id.slice(0,8).toUpperCase()} · {date(o.created_at)}</small><small>{orderItems(o).reduce((n,i)=>n+i.quantity,0)} {tr("шт.","дона","pcs")}</small><span className="vpm-banks">{o.bank_codes.map(code=><BankLogo key={code} code={code} size={23}/>)}</span></span><span className="vpm-order-meta"><strong>{amount}</strong><span className={`vpm-order-status ${status}`}>{statusLabel}</span></span><ChevronDown className="vpm-order-chevron" size={18}/></button>
    <div className="vpm-order-body" id={`order-${o.id}`} hidden={!open}>
    {off?<p className="vpm-off"><XCircle size={20}/><span><b>{tr("Заявка отменена","Дархост бекор шуд","Order cancelled")}</b>{o.admin_note}</span></p>:<>
     <ol className="vpm-steps">{steps.map((s,i)=>{const Icon=i<at?Check:s.icon,when=i<=at?reached(o,STEPS[i]):undefined;return <li key={s.text} className={i<at||(i===at&&at===2)?"done":i===at?"now":""} aria-current={i===at?"step":undefined}><span><Icon size={19}/></span><b>{i===0&&o.status==="new"&&o.payment_status!=="review"?tr("Оплата","Пардохт","Payment"):i===2&&o.delivered_at?tr("Выдано","Супорида шуд","Delivered"):s.text}</b><small>{i===2&&o.delivered_at?date(o.delivered_at):when?date(when):""}</small></li>;})}</ol>
     <p className="vpm-hint">{o.delivered_at?tr("Заказ выдан. Спасибо!","Фармоиш супорида шуд. Ташаккур!","Order delivered. Thank you!"):o.status==="new"&&o.payment_status==="review"?tr("Чек получен. Ожидайте проверки оплаты.","Расид қабул шуд. Санҷиши пардохтро интизор шавед.","Receipt received. Awaiting payment review."):o.status==="new"&&o.price_tjs===null?tr("Ожидайте расчёта стоимости.","Ҳисоби нархро интизор шавед.","Awaiting price quote."):hint(o.status)}</p>
     {o.admin_note&&<p className="vpm-hint">{o.admin_note}</p>}
    </>}
    <ul>{orderItems(o).map(i=><li key={i.kind}><span>{kinds[i.kind]?tr(...kinds[i.kind]):i.kind}</span><b>× {i.quantity}</b></li>)}
     <li><span className="vpm-banks">{o.bank_codes.map(code=><BankLogo key={code} code={code} size={30}/>)}</span><strong>{o.price_tjs===null?tr("Цена по запросу","Нарх бо дархост","Price on request"):`${Number(o.price_tjs).toLocaleString("ru-RU")} ${tr("сомони","сомонӣ","TJS")}`}</strong></li></ul>
    {!off&&o.status==="new"&&o.price_tjs!==null&&["awaiting","rejected"].includes(o.payment_status)&&<form className="vpo-fields vpm-checkout" onSubmit={e=>{e.preventDefault();void upload(o,e.currentTarget);}}>
     <h2>{tr("Оплата заказа","Пардохти фармоиш","Order payment")}</h2><p>{tr("Переведите указанную сумму на один из кошельков Vizora и прикрепите чек.","Маблағро ба яке аз ҳамёнҳои Vizora гузаронед ва расидро бор кунед.","Transfer the total to one Vizora wallet and attach the receipt.")}</p>
     <div className="vpm-pay-methods"><div className="vpm-pay-method dc"><BankLogo code="dc" size={42}/><div><strong>DC Next</strong><small>{dcRecipient?`DC QR · •••• ${dcRecipient.slice(-4)}`:WALLETS.dc}</small></div>{dcRecipient?<a className="vpm-pay-button" href={dcNextPaymentUrl(dcRecipient)}>{tr("Оплатить в DC Next","Пардохт дар DC Next","Pay in DC Next")}<ArrowUpRight size={17}/></a>:<button type="button" className="vpm-pay-button" onClick={()=>void copyPayment(WALLETS.dc)}>{tr("Скопировать кошелёк","Нусхаи ҳамён","Copy wallet")}<Copy size={17}/></button>}</div><div className="vpm-pay-method alif"><BankLogo code="alif" size={42}/><div><strong>Alif</strong><small>92 921 35 37</small></div><button type="button" className="vpm-pay-button" onClick={()=>void copyPayment(WALLETS.alif,ALIF_PAY_URL)}>{tr("Скопировать и открыть Alif","Нусха гирифтан ва кушодани Alif","Copy and open Alif")}<ArrowUpRight size={17}/></button></div></div><small className="vpm-pay-hint">{tr("Проверьте получателя в приложении, введите точную сумму заказа и вернитесь сюда для загрузки чека.","Қабулкунандаро санҷед, маблағи фармоишро ворид кунед ва барои бор кардани расид баргардед.","Verify the recipient, enter the exact total and return here to upload your receipt.")}</small>
     {copyMessage&&<small role="status">{copyMessage}</small>}
     <label className="vpo-field">{tr("Имя плательщика","Номи пардохткунанда","Payer name")}<input name="payer" required minLength={2} maxLength={100}/></label>
     <label className="vpo-field">{tr("Чек оплаты (JPG, PNG, PDF до 5 МБ)","Расид (JPG, PNG, PDF то 5 МБ)","Receipt (JPG, PNG, PDF up to 5 MB)")}<input name="receipt" type="file" accept="image/jpeg,image/png,application/pdf" required/></label>
     {receiptError&&receiptErrorId===o.id&&<p role="alert" className="vpo-err">{receiptError}</p>}<button className="vpo-send" disabled={!!receiptBusy}>{receiptBusy===o.id?tr("Отправляем…","Фиристода мешавад…","Sending…"):tr("Отправить чек","Фиристодани расид","Submit receipt")}</button>
    </form>}
    {live&&!off&&<Link to="/pay/dashboard" className="vpm-live"><Zap size={17}/>{tr("Оплата по табличке включена. Реквизиты и QR","Пардохт фаъол аст. Реквизитҳо ва QR","Payments are on. Details and QR")}</Link>}
   </div></article>;})}</div>
  {pageCount>1&&<nav className="vpm-pagination" aria-label={tr("Страницы заявок","Саҳифаҳои дархостҳо","Order pages")}><button type="button" aria-label={tr("Назад","Бозгашт","Previous")} disabled={currentPage<=1||!!receiptBusy} onClick={()=>{setPage(currentPage-1);setExpanded(null);setCopyMessage("");}}><ChevronLeft size={19}/></button><span>{currentPage} / {pageCount}</span><button type="button" aria-label={tr("Далее","Баъдӣ","Next")} disabled={currentPage>=pageCount||!!receiptBusy} onClick={()=>{setPage(currentPage+1);setExpanded(null);setCopyMessage("");}}><ChevronRight size={19}/></button></nav>}
 </main>;
}

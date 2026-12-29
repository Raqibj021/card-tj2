import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Bell, Upload, Copy, Check, Hammer, Inbox, PackageCheck, Plus, XCircle, Zap, Pencil, UserRound, Wallet, ShoppingBag, Info, Send } from "lucide-react";
import { ALIF_PAY_URL, dcNextPaymentUrl } from "../lib/vizoraPay";
import { WALLETS } from "../lib/startRepository";
import BankLogo from "../components/pay/BankLogo";
import { orderItems, isPayAddon, payRepository as api, type Merchant, type PayEvent, type PayOrder, type Register } from "../lib/payRepository";
import VizoraPayBrand from "../components/VizoraPayBrand";
import { useApp } from "../context/AppContext";
import { useNotificationCounts } from "../hooks/useNotificationCounts";
import { stopPayReminders } from "../lib/payFunnel";
import { useAuth } from "../context/AuthContext";
import "../components/pay/pay.css";
import "../components/pay/pay-checkout.css";

const kinds:Record<string,[string,string,string]>={bank_edit:["Изменение реквизитов","Тағйири реквизитҳо","Change payment details"],service_card:["Электронная визитка","Визиткаи электронӣ","Digital business card"],service_reviews:["Отзывы Google","Шарҳҳои Google","Google reviews"],bank:["Подключение банка","Пайвасти бонк","Bank connection"],stand:["Настольная табличка","Лавҳаи рӯимизӣ","Desk stand"],sticker:["NFC-наклейка","Часпаки NFC","NFC sticker"],card:["NFC-карта","Корти NFC","NFC card"],custom:["Свой дизайн","Тарҳи шахсӣ","Custom design"]};
const STEPS=["new","processing","completed"];
const PAGE_SIZE=10;

/** Customer's orders. The status set in admin appears here by itself. */
export default function VizoraPayOrdersPage(){
 const {language}=useApp();
 const {user}=useAuth();
 const {counts}=useNotificationCounts();
 const [params,setParams]=useSearchParams();const selectedId=params.get("order");
 const [orders,setOrders]=useState<PayOrder[]|null>(null),[merchants,setMerchants]=useState<Merchant[]>([]),[registers,setRegisters]=useState<Register[]>([]),[events,setEvents]=useState<PayEvent[]>([]);
 const [failed,setFailed]=useState(false);
 const [reminderMessage,setReminderMessage]=useState(""),[reminderBusy,setReminderBusy]=useState(false);
 const [page,setPage]=useState(1);
 const [receiptBusy,setReceiptBusy]=useState(""),[receiptError,setReceiptError]=useState("");
 const [copyMessage,setCopyMessage]=useState("");
 const [receiptErrorId,setReceiptErrorId]=useState("");
 const [dcRecipient,setDcRecipient]=useState<string|null>(null);
 useEffect(()=>{let active=true;setDcRecipient(null);if(user?.id)void api.checkoutDc().then(v=>{if(active)setDcRecipient(v);}).catch(()=>{});return()=>{active=false;};},[user?.id]);
 const copyPayment=async(number:string,url?:string)=>{try{await navigator.clipboard.writeText(number);setCopyMessage(tr("Номер скопирован","Рақам нусха шуд","Number copied"));if(url)window.location.assign(url);}catch{setCopyMessage(tr("Не удалось скопировать. Номер 92 921 35 37 можно ввести вручную.","Нусха нашуд. 92 921 35 37-ро дастӣ ворид кунед.","Could not copy. Enter 92 921 35 37 manually."));}};
 const upload=async(o:PayOrder,form:HTMLFormElement)=>{if(receiptBusy||o.price_tjs===null)return;const fields=new FormData(form),file=fields.get("receipt");if(!(file instanceof File)||!file.size)return;setReceiptBusy(o.id);setReceiptErrorId(o.id);setReceiptError("");try{await api.submitReceipt(o.id,String(fields.get("payer")??""),file,Number(o.price_tjs));await load();}catch(e){const m=(e as {message?:string})?.message??String(e);setReceiptError(m==="receipt_read"?tr("Не удалось прочитать файл. Выберите чек заново из галереи.","Файл хонда нашуд. Расидро аз нав интихоб кунед.","Could not read the file. Select the receipt again."):m==="receipt_format"?tr("Выберите JPG, PNG или PDF до 5 МБ.","JPG, PNG ё PDF то 5 МБ интихоб кунед.","Choose JPG, PNG or PDF up to 5 MB."):m==="receipt_auth"?tr("Войдите в аккаунт повторно.","Аз нав ворид шавед.","Sign in again."):m==="receipt_upload_network"?tr("Файл не дошёл до сервера. Проверьте интернет и повторите отправку чека. Повторно платить не нужно.","Файл ба сервер нарасид. Интернетро санҷед ва расидро аз нав фиристед.","Upload did not reach the server. Check your connection and retry the receipt. Do not pay again."):m.startsWith("receipt_submit")?tr("Чек загружен, но заявка не обновилась. Обновите страницу и проверьте статус.","Расид бор шуд, аммо дархост нав нашуд. Саҳифаро нав кунед.","Receipt uploaded, but order status could not be updated. Refresh and check its status."):tr("Не удалось загрузить чек: ","Боркунии расид ноком шуд: ","Could not upload receipt: ")+m.replace(/^receipt_upload:\s*/,""));}finally{setReceiptBusy("");}};
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const disableReminders=async()=>{setReminderBusy(true);try{await stopPayReminders();setReminderMessage(tr("Напоминания отключены","Ёдрасиҳо хомӯш шуданд","Reminders turned off"));try{sessionStorage.removeItem("vizora.pay.reminders");}catch{/* private mode */}}catch{setReminderMessage(tr("Не удалось отключить. Повторите попытку.","Хомӯш нашуд. Боз кӯшиш кунед.","Could not turn off. Try again."));}finally{setReminderBusy(false);}};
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
  window.addEventListener("focus",refresh);
  const timer=window.setInterval(refresh,20_000);
  document.addEventListener("visibilitychange",refresh);
  return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("focus",refresh);};
 },[load]);
 const date=(value:string)=>{const d=new Date(value),two=(n:number)=>String(n).padStart(2,"0");return `${two(d.getDate())}.${two(d.getMonth()+1)}, ${two(d.getHours())}:${two(d.getMinutes())}`;};
 const reached=(o:PayOrder,step:string)=>step==="new"?o.created_at:events.find(e=>e.order_id===o.id&&e.action==="pay_orders.review"&&e.detail.new_status===step&&e.detail.old_status!==step)?.created_at;
 const pageCount=Math.max(1,Math.ceil((orders?.length??0)/PAGE_SIZE));
 const currentPage=Math.min(page,pageCount);
 const selected=orders?.find(o=>o.id===selectedId);
 const canEdit=(o:PayOrder)=>!isPayAddon(o.kind)&&o.status==="new"&&o.payment_status==="awaiting"&&!o.receipt_path&&registers.some(r=>r.id===o.register_id&&r.status==="pending");
 const editLink=selected&&canEdit(selected)?`/pay/order?edit=${selected.id}`:null;
 const showOrder=(id:string)=>{setCopyMessage("");setParams({order:id});window.scrollTo(0,0);};
 const closeOrder=()=>{setCopyMessage("");setParams({});window.scrollTo(0,0);};
 const statusFor=(o:PayOrder):[string,string]=>o.status==="cancelled"?["cancelled",tr("Отменён","Бекор шуд","Cancelled")]:!isPayAddon(o.kind)&&o.delivered_at?["delivered",tr("Выдано","Супорида шуд","Delivered")]:isPayAddon(o.kind)&&o.status==="completed"?["completed",o.kind==="bank_edit"?tr("Изменено","Тағйир ёфт","Updated"):tr("Подключён","Пайваст шуд","Connected")]:o.status==="completed"?["completed",tr("Готово","Тайёр","Ready")]:o.kind==="bank_edit"?["review",tr("На проверке","Дар санҷиш","Under review")]:o.status==="processing"?["processing",tr("Изготавливается","Истеҳсол","In production")]:o.payment_status==="review"?["review",tr("Чек на проверке","Расид дар санҷиш","Receipt review")]:o.payment_status==="rejected"?["rejected",tr("Чек отклонён","Расид рад шуд","Receipt rejected")]:o.price_tjs===null?["quote",tr("Ожидает цены","Интизори нарх","Awaiting quote")]:["awaiting",tr("Ожидает оплаты","Интизори пардохт","Awaiting payment")];
 const steps=[{icon:Check,text:tr("Проверка","Санҷиш","Review")},{icon:Hammer,text:tr("Изготовление","Истеҳсол","Production")},{icon:PackageCheck,text:tr("Готово","Тайёр","Ready")}];
 const hint=(status:string)=>status==="new"?tr("После подтверждения оплаты начнём изготовление.","Пас аз тасдиқи пардохт истеҳсолро оғоз мекунем.","Production starts after payment approval."):status==="processing"?tr("Готовим ваши таблички.","Лавҳаҳои шуморо омода мекунем.","We are preparing your signs."):tr("Таблички готовы. Мы свяжемся с вами, чтобы передать их.","Лавҳаҳо тайёранд. Барои супоридан бо шумо тамос мегирем.","Your signs are ready. We will contact you to hand them over.");

 return <main className={`vpo vpm vpm-branded${selectedId?" vpm-detail-screen":""}`}>
  <header className="vpo-head vpm-hero"><div className="vpm-top"><Link to="/pay"><ArrowLeft size={16}/>{tr("Назад","Бозгашт","Back")}</Link><Link to="/pay" className="vp-home-brand" aria-label="Vizora Pay"><VizoraPayBrand tone="white" className="h-6"/></Link><Link className="vpm-bell" to="/notifications?section=services" aria-label={tr("Уведомления","Огоҳиномаҳо","Notifications")}><Bell size={19}/>{counts.services>0&&<b>{Math.min(counts.services,99)}</b>}</Link></div></header><div className="vpm-page-title"><h1>{selectedId?tr("Заявка","Дархост","Order"):tr("Мои заявки","Дархостҳои ман","My orders")}</h1>{selectedId?<button type="button" className="vpm-new" onClick={closeOrder} disabled={!!receiptBusy}>{tr("Все заявки","Ҳамаи дархостҳо","All orders")}</button>:<Link to="/pay/order" className="vpm-new"><Plus size={17}/>{tr("Новая","Нав","New")}</Link>}</div>

  {failed&&<p role="alert" className="vpo-err">{tr("Не удалось обновить заявки. Проверьте интернет.","Дархостҳо нав нашуданд. Интернетро санҷед.","Could not refresh. Check your internet.")} <button type="button" onClick={()=>void load()}>{tr("Повторить","Аз нав","Try again")}</button></p>}
  {orders===null&&!failed&&<p className="vpm-wait" aria-busy="true">{tr("Загружаем заявки…","Дархостҳо бор мешаванд…","Loading orders…")}</p>}
  {orders?.length===0&&<section className="vpo-card vpo-done"><Inbox size={44}/><h1>{tr("Заявок пока нет","Ҳоло дархост нест","No orders yet")}</h1><p>{tr("Закажите табличку, и здесь будет видно, на каком она шаге.","Лавҳа фармоиш диҳед, ва дар ин ҷо қадами он намоён мешавад.","Order a sign and follow its progress here.")}</p><Link className="vpo-send" to="/pay/order">{tr("Заказать табличку","Фармоиши лавҳа","Order a sign")}</Link></section>}
  {!selectedId&&<div className="vpm-reminder-control"><button type="button" disabled={reminderBusy} onClick={()=>void disableReminders()}>{tr("Отключить напоминания","Хомӯш кардани ёдрасиҳо","Turn off reminders")}</button>{reminderMessage&&<small role="status">{reminderMessage}</small>}</div>}
  {!selectedId&&!!orders?.length&&<p className="vpm-list-count">{tr("Всего заявок","Ҳамагӣ дархостҳо","Total orders")}: {orders.length}</p>}
  {selectedId&&orders&&!selected&&<p className="vpo-err">{tr("Заявка не найдена","Дархост ёфт нашуд","Order not found")}</p>}
  <div className="vpm-list">{(selectedId?(selected?[selected]:[]):orders?.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE))?.map(o=>{
   const at=STEPS.indexOf(o.status),off=o.status==="cancelled";
   const reg=registers.find(r=>r.id===o.register_id),shop=merchants.find(m=>m.id===o.merchant_id),live=reg?.status==="active"&&shop?.status==="active";
   const open=!!selectedId,[status,statusLabel]=statusFor(o),amount=o.price_tjs===null?tr("По запросу","Бо дархост","On request"):`${Number(o.price_tjs).toLocaleString("ru-RU")} ${tr("сомони","сомонӣ","TJS")}`;
   return <article key={o.id} className={`vpo-card vpm-order-card ${open?"vpm-fresh":""}`}>
    <button type="button" className="vpm-order-toggle" disabled={open||!!receiptBusy} onClick={()=>showOrder(o.id)}><span className="vpm-order-identity"><strong>{shop?.name??tr("Заявка","Дархост","Order")}</strong><small>№ {o.id.slice(0,8).toUpperCase()} · {date(o.created_at)}</small>{!open&&<><small>{isPayAddon(o.kind)?tr(...kinds[o.kind]):o.quantity+" "+tr("шт.","дона","pcs")}</small><span className="vpm-banks">{o.bank_codes.map(code=><BankLogo key={code} code={code} size={23}/>)}</span></>}</span><span className="vpm-order-meta"><strong>{amount}</strong><span className={`vpm-order-status ${status}`}>{statusLabel}</span></span>{!open&&<ChevronRight className="vpm-order-chevron" size={18}/>}</button>
    {open&&<div className="vpm-order-body" id={`order-${o.id}`}>
    <div className="vpm-edit-row">{editLink&&!receiptBusy&&<Link className="vpm-edit-link" to={editLink}><Pencil size={14} aria-hidden="true"/>{tr("Изменить заявку","Тағйири дархост","Edit order")}</Link>}
    {canEdit(o)&&<p className="vpm-hint">{tr("Если уже оплатили, не меняйте заказ — отправьте чек.","Агар пардохт кардед, фармоишро иваз накунед — расидро фиристед.","If already paid, do not change the order — submit the receipt.")}</p>}
    </div>{off?<p className="vpm-off"><XCircle size={20}/><span><b>{tr("Заявка отменена","Дархост бекор шуд","Order cancelled")}</b>{o.admin_note}</span></p>:<>
     {!isPayAddon(o.kind)&&<ol className="vpm-steps">{steps.map((s,i)=>{const Icon=i<at?Check:i===0&&o.payment_status!=="review"?Copy:s.icon,when=i<=at?reached(o,STEPS[i]):undefined;return <li key={s.text} className={i<at||(i===at&&at===2)?"done":i===at?"now":""} aria-current={i===at?"step":undefined}><span><Icon size={19}/></span><b>{i===0&&o.status==="new"&&o.payment_status!=="review"?tr("Оплата","Пардохт","Payment"):i===2&&o.delivered_at?tr("Выдано","Супорида шуд","Delivered"):s.text}</b><small>{i===2&&o.delivered_at?date(o.delivered_at):when?date(when):""}</small></li>;})}</ol>}
     <p className="vpm-hint">{isPayAddon(o.kind)?(o.status==="completed"?tr("Изменения применены.","Тағйирот татбиқ шуд.","Changes applied."):o.kind==="bank_edit"?tr("Старые реквизиты работают до одобрения новых.","Реквизитҳои куҳна то тасдиқи нав фаъоланд.","Old payment details remain live until approval."):tr("Подключим после проверки оплаты. Табличка продолжает работать.","Пас аз санҷиши пардохт пайваст мешавад. Лавҳа фаъол аст.","Connected after payment review. Your sign stays live.")):o.delivered_at?tr("Заказ выдан. Спасибо!","Фармоиш супорида шуд. Ташаккур!","Order delivered. Thank you!"):o.status==="new"&&o.payment_status==="review"?tr("Чек получен. Ожидайте проверки оплаты.","Расид қабул шуд. Санҷиши пардохтро интизор шавед.","Receipt received. Awaiting payment review."):o.status==="new"&&o.price_tjs===null?tr("Ожидайте расчёта стоимости.","Ҳисоби нархро интизор шавед.","Awaiting price quote."):hint(o.status)}</p>
     {o.admin_note&&<p className="vpm-hint">{o.admin_note}</p>}
    </>}
    <ul className="vpm-item-summary">{orderItems(o).map(i=><li key={i.kind}><span className="vpm-item-name"><ShoppingBag size={14} aria-hidden="true"/>{kinds[i.kind]?tr(...kinds[i.kind]):i.kind}</span><b>{isPayAddon(i.kind)||i.kind==="custom"?tr("Услуга","Хизмат","Service"):`× ${i.quantity}`}</b></li>)}
     </ul>
    {o.addon_recipient&&<p className="vpm-hint break-all">{tr("Новые реквизиты","Реквизитҳои нав","New payment details")}: {o.addon_recipient}</p>}{o.addon_url&&<p className="vpm-hint break-all">{o.addon_url}</p>}
    {!off&&o.status==="new"&&o.price_tjs!==null&&["awaiting","rejected"].includes(o.payment_status)&&<form className="vpo-fields vpm-checkout vpm-compact-pay" onSubmit={e=>{e.preventDefault();void upload(o,e.currentTarget);}}>
     <h2 className="vpm-payment-title"><span><Wallet size={17} aria-hidden="true"/></span>{tr("Оплата заказа","Пардохти фармоиш","Order payment")}</h2>
     <div className="vpm-pay-methods">
      {dcRecipient?<a className="vpm-bank-action dc" href={dcNextPaymentUrl(dcRecipient)}><BankLogo code="dc" size={44}/><strong>DC Next</strong><span className="vpm-bank-cta">{tr("Оплатить","Пардохт","Pay")}<ArrowUpRight size={13} aria-hidden="true"/></span></a>:<button type="button" className="vpm-bank-action dc" disabled><BankLogo code="dc" size={44}/><strong>DC Next</strong><span className="vpm-bank-cta">{tr("Недоступно","Дастнорас","Unavailable")}</span></button>}
      <button type="button" className="vpm-bank-action alif" onClick={()=>void copyPayment(WALLETS.alif,ALIF_PAY_URL)}><BankLogo code="alif" size={44}/><strong>Alif Bank</strong><span className="vpm-bank-cta"><span>{tr("Скопировать и","Нусха ва","Copy and")}<br/>{tr("открыть Alif","кушодани Alif","open Alif")}</span><ArrowUpRight size={13} aria-hidden="true"/></span></button>
     </div>
     <small className="vpm-pay-hint"><Info size={14} aria-hidden="true"/><span>{tr("Alif: вставьте скопированный номер для оплаты. Проверьте получателя и сумму.","Alif: рақами нусхашударо барои пардохт гузоред. Қабулкунанда ва маблағро санҷед.","Alif: paste the copied number to pay. Verify the recipient and amount.")}</span></small>
     {copyMessage&&<small role="status">{copyMessage}</small>}
     <label className="vpo-field"><span className="vpm-field-label"><UserRound size={15} aria-hidden="true"/>{tr("Имя плательщика","Номи пардохткунанда","Payer name")}</span><input name="payer" required minLength={2} maxLength={100} autoComplete="name" placeholder={tr("Введите имя","Номро ворид кунед","Enter name")}/></label>
     <label className="vpo-field vpm-receipt-field"><span className="vpm-field-label"><Upload size={15} aria-hidden="true"/>{tr("Чек оплаты","Расид","Receipt")} <small>JPG/PNG/PDF</small></span><input name="receipt" type="file" accept="image/jpeg,image/png,application/pdf" required/></label>
     {receiptError&&receiptErrorId===o.id&&<p role="alert" className="vpo-err">{receiptError}</p>}<button className="vpo-send" disabled={!!receiptBusy}><Send size={16} aria-hidden="true"/>{receiptBusy===o.id?tr("Отправляем…","Фиристода мешавад…","Sending…"):tr("Отправить чек","Фиристодани расид","Submit receipt")}</button>
    </form>}
    {live&&!off&&<Link to="/pay/dashboard" className="vpm-live"><Zap size={17}/>{tr("Оплата по табличке включена. Реквизиты и QR","Пардохт фаъол аст. Реквизитҳо ва QR","Payments are on. Details and QR")}</Link>}
   </div>}</article>;})}</div>
  {!selectedId&&pageCount>1&&<nav className="vpm-pagination" aria-label={tr("Страницы заявок","Саҳифаҳои дархостҳо","Order pages")}><button type="button" aria-label={tr("Назад","Бозгашт","Previous")} disabled={currentPage<=1||!!receiptBusy} onClick={()=>{setPage(currentPage-1);setCopyMessage("");}}><ChevronLeft size={19}/></button><span>{currentPage} / {pageCount}</span><button type="button" aria-label={tr("Далее","Баъдӣ","Next")} disabled={currentPage>=pageCount||!!receiptBusy} onClick={()=>{setPage(currentPage+1);setCopyMessage("");}}><ChevronRight size={19}/></button></nav>}
 </main>;
}


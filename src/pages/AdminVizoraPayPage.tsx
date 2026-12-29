import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Ban, Check, ChevronDown, Copy, Eye, Nfc, Pencil, QrCode, Store, Contact, Star, X, RefreshCw, Trash2, Zap } from "lucide-react";
import QRCode from "qrcode";
import AdminShell from "../components/admin/AdminShell";
import PayFunnelPanel from "../components/pay/PayFunnelPanel";
import ShopPayAnalytics from "../components/pay/ShopPayAnalytics";
import BankLogo from "../components/pay/BankLogo";
import VizoraPayBrand from "../components/VizoraPayBrand";
import { signalAdminCountsChanged } from "../lib/adminNotificationRepository";
import { PAY_BANKS, orderItems, isPayAddon, payAdminRepository as api, paymentUrl, registerUrl, type Merchant, type Register, type Wallet, type PayOrder, type PayEvent, type BankSetting, type PayOwnerProfile } from "../lib/payRepository";
import { DEFAULT_TARIFF, dcNextPaymentUrl, formatRecipient, matchesPayAdminOrderStatus, recipientReady, signOpens, signPrice, type PayTariff } from "../lib/vizoraPay";
import "../components/pay/pay.css";

type Tab="funnel"|"orders"|"registers"|"merchants"|"banks"|"prices"|"history";
const tabs:{id:Tab;title:string}[]=[{id:"orders",title:"Заявки"},{id:"registers",title:"Таблички"},{id:"merchants",title:"Торговые точки"},{id:"banks",title:"Банки"},{id:"prices",title:"Цены"},{id:"history",title:"История"},{id:"funnel",title:"Воронка"}];
const names:Record<string,string>={new:"Новая",pending:"На проверке",active:"Активно",blocked:"Заблокировано",processing:"Изготавливается",completed:"Готово",delivered:"Выдано",cancelled:"Отменена"};
const kinds:Record<string,string>={bank_edit:"Изменение реквизитов",service_card:"Электронная визитка",service_reviews:"Отзывы Google",bank:"Подключение банка",stand:"Настольная табличка",sticker:"NFC-наклейка",card:"NFC-карта",custom:"Свой дизайн"};
const actions:Record<string,string>={"pay_orders.insert":"Новая заявка","pay_orders.update":"Заявка изменена","pay_orders.review":"Статус или цена заявки","pay_merchants.insert":"Новый бизнес","pay_merchants.update":"Бизнес изменён","pay_registers.insert":"Новая касса","pay_registers.update":"Касса изменена","register.activated":"Касса включена","pay_wallets.insert":"Добавлен банк","pay_wallets.update":"Изменены реквизиты","pay_wallets.delete":"Удалён банк"};
const PAGE=10;
const when=(date:string)=>new Date(date).toLocaleString("ru-RU",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
const Tag=({value}:{value:string})=><span className={`apay-tag ${value}`}>{names[value]??value}</span>;
const bankName=(code:string)=>PAY_BANKS.find(b=>b.code===code)?.name??code;

export default function AdminVizoraPayPage(){
 const [tab,setTab]=useState<Tab>("orders");
 const [merchants,setMerchants]=useState<Merchant[]>([]),[registers,setRegisters]=useState<Register[]>([]),[wallets,setWallets]=useState<Wallet[]>([]);
 const [orders,setOrders]=useState<PayOrder[]>([]),[prices,setPrices]=useState<{kind:string;price_tjs:number|null}[]>([]),[events,setEvents]=useState<PayEvent[]>([]);
 const [checkoutDc,setCheckoutDc]=useState<string|null>(null);
 const [bankSettings,setBankSettings]=useState<BankSetting[]>([]),[owners,setOwners]=useState<PayOwnerProfile[]>([]);
 const [tariff,setTariff]=useState<PayTariff>(DEFAULT_TARIFF);
 const [shopId,setShopId]=useState(""),[signId,setSignId]=useState(""),[editing,setEditing]=useState(false),[shopLogo,setShopLogo]=useState<string|null>(null);
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[page,setPage]=useState(1);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [payDecision,setPayDecision]=useState<{id:string;accept:boolean}|null>(null),[rejectReason,setRejectReason]=useState("");
 const [orderFeedback,setOrderFeedback]=useState<{id:string;message:string;error:boolean}|null>(null);

 const load=useCallback(async()=>{
  // Each section loads independently: an error in one never hides the others.
  const part=async<T,>(name:string,request:Promise<T>,apply:(value:T)=>void)=>{try{apply(await request);return "";}catch(e){return `${name}: ${(e as {message?:string})?.message??String(e)}`;}};
  const failures=await Promise.all([part("Бизнесы",api.merchants(),setMerchants),part("Кассы",api.registers(),setRegisters),part("Реквизиты",api.wallets(),setWallets),part("Заявки",api.orders(),setOrders),part("Цены",api.prices(),setPrices),part("Тариф",api.tariff(),setTariff),part("История",api.events(),setEvents),part("Банки",api.bankSettings(),setBankSettings),part("Реквизит Vizora",api.checkoutDc(),setCheckoutDc),part("Владельцы",api.ownerProfiles(),setOwners)]);
  setError(failures.filter(Boolean).join("; "));setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{if(!message)return;const timer=window.setTimeout(()=>setMessage(""),3500);return()=>window.clearTimeout(timer);},[message]);
 const execute=async(work:()=>Promise<unknown>,success="Сохранено",orderId?:string)=>{
  if(busy)return false;
  setBusy(true);setError("");setMessage("");if(orderId)setOrderFeedback(null);
  try{await work();await load();signalAdminCountsChanged();setMessage(success);if(orderId)setOrderFeedback({id:orderId,message:success,error:false});return true;}
  catch(e){const error=(e as {message?:string})?.message??String(e);if(orderId)setOrderFeedback({id:orderId,message:error,error:true});else setError(error);return false;}
  finally{setBusy(false);}
 };
 const decidePayment=async(o:PayOrder,accept:boolean)=>{
  const success=await execute(()=>api.confirmPayment(o.id,accept,accept?"":rejectReason.trim()),accept?(isPayAddon(o.kind)?"Оплата подтверждена. Услуга подключена.":"Оплата подтверждена. Табличка активирована."):"Чек отклонён",o.id);
  if(success){setPayDecision(null);setRejectReason("");}
 };
 const open=(next:Tab)=>{setTab(next);setFilter("all");setQuery("");setPage(1);setPayDecision(null);};
 const review=(kind:"merchant"|"register"|"order",id:string,status:string)=>{
  if(status==="blocked"&&!window.confirm("Заблокировать? Табличка перестанет открывать оплату."))return;
  const note=status==="blocked"||status==="cancelled"?window.prompt("Причина (необязательно)"):"";
  if(note!==null)void execute(()=>api.review(kind,id,status,note),"Статус обновлён");
 };
 const remove=(kind:"order"|"register"|"merchant",id:string,text:string)=>{if(window.confirm(`${text} Вернуть будет нельзя.`))void execute(()=>api.remove(kind,id),"Удалено");};
 const copy=async(value:string,label="Ссылка скопирована")=>{try{await navigator.clipboard.writeText(value);setMessage(label);}catch{setError("Браузер не разрешил копирование");}};
 const saveQr=async(slug:string,name:string)=>{const a=document.createElement("a");a.href=await QRCode.toDataURL(registerUrl(slug),{width:1200,margin:2,errorCorrectionLevel:"H"});a.download=`vizora-pay-${name.replace(/[^\p{L}\p{N}]+/gu,"-")}.png`;a.click();};
 const merchantOf=(id:string|null)=>merchants.find(m=>m.id===id);
 const ownerLine=(id:string)=>{const o=owners.find(p=>p.id===id);return o?[o.full_name,o.phone,o.email].filter(Boolean).join(" · "):"";};
 const selectedShop=merchants.find(m=>m.id===shopId);
 const shopSigns=registers.filter(r=>r.merchant_id===shopId);
 const selectedSign=shopSigns.find(r=>r.id===signId)??shopSigns[0];
 const shopWallets=wallets.filter(w=>w.register_id===selectedSign?.id).sort((a,b)=>a.sort_order-b.sort_order);
 const enabled=(code:string)=>bankSettings.find(b=>b.code===code)?.enabled??false;
 const directDcWallet=selectedSign?.enable_payment&&!selectedSign.enable_card&&!selectedSign.enable_reviews&&shopWallets.length===1&&shopWallets[0].bank_code==="dc"&&enabled("dc")&&recipientReady("dc",shopWallets[0].recipient)?shopWallets[0]:undefined;
 const shopLive=selectedSign?.status==="active"&&selectedShop?.status==="active";
 const selectShop=(id:string,registerId="")=>{setShopId(id);setSignId(registerId);setEditing(false);setPage(1);if(id!==shopId)setShopLogo(null);};
 useEffect(()=>{let active=true;setShopLogo(null);if(shopId)void api.getMerchantLogo(shopId).then(value=>{if(active)setShopLogo(value);}).catch(()=>{});return()=>{active=false;};},[shopId]);
 const pending:Partial<Record<Tab,number>>={orders:orders.filter(o=>o.status==="new").length};

 const rows=useMemo(()=>{
  const matchesQuery=(...text:(string|null|undefined)[])=>text.join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const has=(status:string,...text:(string|null|undefined)[])=>(filter==="all"||status===filter)&&matchesQuery(...text);
  const own=(id:string)=>{const o=owners.find(p=>p.id===id);return [o?.full_name,o?.phone,o?.email].join(" ");};
  const shop=(id:string|null)=>merchants.find(m=>m.id===id)?.name;
  const numbers=(id:string|null)=>wallets.filter(w=>w.register_id===id).map(w=>w.recipient).join(" ");
  if(tab==="orders")return orders.filter(o=>(!shopId||o.merchant_id===shopId||registers.some(r=>r.id===o.register_id&&r.merchant_id===shopId))&&matchesPayAdminOrderStatus(o,filter)&&matchesQuery(o.id,o.notes,shop(o.merchant_id),numbers(o.register_id),own(o.owner_id),o.bank_codes.map(bankName).join(" "),kinds[o.kind]));
  if(tab==="registers")return registers.filter(r=>(!shopId||r.merchant_id===shopId)&&has(r.status,r.label,r.slug,shop(r.merchant_id),numbers(r.id)));
  if(tab==="merchants")return merchants.filter(m=>(!shopId||m.id===shopId)&&has(m.status,m.name,own(m.owner_id)));
  return tab==="history"?events:[];
 },[tab,orders,registers,merchants,wallets,owners,events,filter,query,shopId]);
 const pages=Math.max(1,Math.ceil(rows.length/PAGE)),current=Math.min(page,pages);
 const visible=rows.slice((current-1)*PAGE,current*PAGE);

 /** Everything needed to program a sign: the permanent page for the NFC chip, plus direct bank links. */
 const links=(reg:Register,name:string)=>{
  const own=wallets.filter(w=>w.register_id===reg.id).sort((a,b)=>a.sort_order-b.sort_order);
  const shown=reg.enable_payment?own.filter(w=>enabled(w.bank_code)):[];
  const services=[reg.enable_card&&reg.card_url?"визитка":"",reg.enable_reviews&&reg.reviews_url?"отзывы":""].filter(Boolean);
  const opens=signOpens(shown.length,services.length);
  const live=reg.status==="active"&&merchantOf(reg.merchant_id)?.status==="active";
  return <div className="apay-links">
   <div className="apay-shop"><header className="apay-nfc-head"><b><Nfc size={15}/>NFC и QR</b><span className={`apay-tag ${live?"active":"pending"}`}>{live?"Работает":"Не включена"}</span></header><code title={registerUrl(reg.slug)}>{registerUrl(reg.slug)}</code>
    <small>{opens==="empty"?"Банков и услуг пока нет.":opens==="bank"?(shown[0].bank_code==="dc"?"Сразу откроет оплату DC Next.":shown[0].bank_code==="alif"?"Одна кнопка: скопировать номер и открыть Alif.":"Покажет реквизиты банка."):`Откроет страницу с выбором: ${[...shown.map(w=>bankName(w.bank_code)),...services].join(", ")}.`}{!live&&" Заработает после подтверждения оплаты."}</small>
    <div className="apay-nfc-actions"><button type="button" className="main" aria-label="Скопировать NFC-ссылку" onClick={()=>void copy(registerUrl(reg.slug).replace(/^https:\/\//,""),"Ссылка магазина скопирована")}><Copy size={14}/>Копировать</button><button type="button" onClick={()=>void saveQr(reg.slug,name).catch(()=>setError("Не удалось создать QR"))}><QrCode size={16}/>QR</button>{live?<a href={`${registerUrl(reg.slug)}?view=1`} target="_blank" rel="noreferrer"><Eye size={16}/>Предпросмотр</a>:<a href="https://vizora.tj/pay/m/preview" target="_blank" rel="noreferrer"><Eye size={16}/>Пример</a>}</div></div>
   {own.length>0?<details><summary>Реквизиты банков ({own.length})</summary>{own.map(w=>{const url=paymentUrl(w.bank_code,w.recipient)??(w.bank_code==="alif"?`${registerUrl(reg.slug)}?bank=alif`:null);return <div className="apay-link" key={w.id}><BankLogo code={w.bank_code} size={28}/><span><b>{bankName(w.bank_code)}</b><small>{formatRecipient(w.bank_code,w.recipient)}</small></span><button type="button" title={url?"Копировать ссылку":"Копировать номер"} onClick={()=>void copy(url??w.recipient,url?"Ссылка банка скопирована":"Номер скопирован")}><Copy size={16}/></button>{url?<a href={url} target="_blank" rel="noreferrer" title="Проверить"><ArrowUpRight size={16}/></a>:<span/>}</div>;})}</details>:<small>Реквизиты не добавлены</small>}
  </div>;
 };

 return <AdminShell title="Vizora Pay" description="Чеки, заказы и готовые ссылки для NFC" compact actions={<button type="button" className="admin-toolbar-button" title="Обновить" disabled={busy||loading} onClick={()=>void execute(async()=>{},"Обновлено")}><RefreshCw size={16}/><span className="admin-btn-label">Обновить</span></button>}>
  <div className="apay apay-branded apay-compact-admin">
   <nav className="apay-tabs" aria-label="Разделы Vizora Pay">{tabs.map(t=><button type="button" key={t.id} aria-current={tab===t.id?"page":undefined} onClick={()=>open(t.id)}>{t.title}{(pending[t.id]??0)>0&&<em>{pending[t.id]}</em>}</button>)}</nav>
   {tab==="funnel"&&<PayFunnelPanel owners={owners}/>}
   {tab==="funnel"&&<section className="apay-funnel"><h2>Воронка оформленных заказов</h2><p>Все оформленные заявки, включая историю до запуска аналитики.</p><div className="apay-funnel-stages">{[{label:"Все заявки",n:orders.length},{label:"Ожидают оплаты",n:orders.filter(o=>o.status==="new"&&o.payment_status==="awaiting").length},{label:"Чек на проверке",n:orders.filter(o=>o.payment_status==="review").length},{label:"Оплачено",n:orders.filter(o=>o.payment_status==="paid").length},{label:"Выдано",n:orders.filter(o=>!!o.delivered_at).length}].map(x=><div key={x.label}><span>{x.label}</span><strong>{x.n}</strong></div>)}</div><h3>Незавершённая оплата</h3>{orders.filter(o=>o.status==="new"&&["awaiting","rejected"].includes(o.payment_status)).length===0?<p>Нет заявок.</p>:orders.filter(o=>o.status==="new"&&["awaiting","rejected"].includes(o.payment_status)).map(o=><article key={o.id}><strong>{merchantOf(o.merchant_id)?.name??"Заказ"}</strong><small>{ownerLine(o.owner_id)} · {when(o.created_at)}</small><span>{o.price_tjs==null?"Цена по запросу":o.price_tjs+" сомони"}</span>{owners.find(p=>p.id===o.owner_id)?.email&&<a href={"mailto:"+encodeURIComponent(owners.find(p=>p.id===o.owner_id)!.email!)}>Написать клиенту</a>}</article>)}</section>}
   <section className="apay-preview-banner apay-shop-picker"><div className="apay-preview-title"><div className="apay-brand-business"><VizoraPayBrand className="h-6"/>{selectedShop&&<div className="apay-header-merchant"><div className="apay-selected-logo">{shopLogo?<img src={shopLogo} alt=""/>:<Store size={19}/>}</div><div className="apay-header-merchant-text"><strong title={selectedShop.name}>{selectedShop.name}</strong><small className={`apay-preview-status ${shopLive?"is-live":"is-inactive"}`}><i aria-hidden="true"/>{shopLive?"Активна":"Не активирована"}</small></div></div>}</div><h2>Окно покупателя</h2></div>
    <label className="apay-picker-label">Торговая точка<select value={selectedShop?.id??""} disabled={busy||loading} onChange={e=>selectShop(e.target.value)}><option value="">{loading?"Загрузка…":merchants.length?"Выберите магазин":"Пока нет магазинов"}</option>{merchants.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    {selectedShop?<>{shopSigns.length>1&&<div className="apay-selected-shop"><label className="apay-picker-label">Табличка<select value={selectedSign?.id??""} disabled={busy} onChange={e=>{setSignId(e.target.value);setEditing(false);}}>{shopSigns.map(r=><option key={r.id} value={r.id}>{r.label} · {names[r.status]}</option>)}</select></label></div>}
    {selectedSign?<><div className="apay-preview-icons">{selectedSign.enable_payment&&shopWallets.filter(w=>enabled(w.bank_code)).map(w=><span key={w.id}><BankLogo code={w.bank_code} size={22}/>{bankName(w.bank_code)}</span>)}{selectedSign.enable_card&&selectedSign.card_url&&<span><Contact size={17}/>Визитка</span>}{selectedSign.enable_reviews&&selectedSign.reviews_url&&<span><Star size={17}/>Отзывы</span>}</div><code className="apay-selected-url" title={registerUrl(selectedSign.slug)}>{registerUrl(selectedSign.slug)}</code></>:<p>У этой торговой точки пока нет таблички.</p>}
    {selectedSign&&orders.filter(o=>o.register_id===selectedSign.id&&o.kind==="bank"&&o.status==="new").map(o=><div className="apay-act" key={o.id}><small><b>{o.bank_codes.map(bankName).join(", ")}</b> · {o.payment_status==="review"?"Чек на проверке":o.payment_status==="rejected"?"Чек отклонён":"Ожидает оплаты"} · {o.price_tjs} с.</small><button type="button" onClick={()=>{setTab("orders");setQuery(o.id);setFilter("all");setPage(1);}}>Заявка</button></div>)}
     <div className="apay-preview-actions"><button type="button" onClick={()=>setEditing(v=>!v)} disabled={busy}>{editing?<X size={17}/>:<Pencil size={17}/>} {editing?"Закрыть":"Редактировать"}</button>{selectedSign&&<><button type="button" className="apay-copy-shop" title="Копировать NFC-адрес без https://" onClick={()=>void copy(registerUrl(selectedSign.slug).replace(/^https:\/\//,""),"Ссылка магазина скопирована")}><Copy size={16}/>Копировать</button>{shopLive&&<a href={registerUrl(selectedSign.slug)+"?view=1"} target="_blank" rel="noreferrer"><Eye size={16}/>Открыть</a>}<button type="button" onClick={()=>void saveQr(selectedSign.slug,selectedShop.name).catch(()=>setError("Не удалось создать QR"))}><QrCode size={16}/>QR</button></>}</div>{directDcWallet&&<div style={{display:"grid",gap:5}}><div className="apay-preview-actions"><button type="button" onClick={()=>void copy(dcNextPaymentUrl(directDcWallet.recipient),"Прямая ссылка DC Next скопирована")}><Nfc size={16}/>Копировать прямую ссылку DC Next</button></div><small style={{fontSize:11,lineHeight:1.4}}>NFC Tools: Запись → URL/URI (прямая ссылка) → добавить запись «Приложение» → DC Next → записать обе записи. Для нескольких банков, визитки или отзывов используйте обычную ссылку без записи приложения. При изменении реквизитов прямую метку нужно перезаписать. Прямой запуск проверен на Android, не на iPhone.</small></div>}</>:<><p>Выберите магазин, чтобы увидеть его банки, услуги и постоянную NFC-ссылку.</p><div className="apay-preview-actions"><a href="https://vizora.tj/pay/m/preview" target="_blank" rel="noreferrer"><Eye size={17}/>Посмотреть пример</a></div></>}
   </section>
   {selectedShop&&<ShopPayAnalytics key={selectedShop.id} merchantId={selectedShop.id} admin/>}
   {selectedShop&&editing&&<form key={selectedShop.id+":"+(selectedSign?.id??"")} className="apay-row apay-shop-editor" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),str=(key:string)=>String(f.get(key)??"").trim();const recipients:Record<string,string>={};for(const w of shopWallets){let value=str("wallet-"+w.id);if(w.bank_code==="dc"||w.bank_code==="alif")value=value.replace(/[\s()-]/g,"").replace(w.bank_code==="alif"?/^\+?992(?=\d{9}$)/:/$^/,"");if(!recipientReady(w.bank_code,value)){setError("Проверьте номер "+bankName(w.bank_code));return;}if(value!==w.recipient)recipients[w.id]=value;}if(Object.keys(recipients).length&&!window.confirm("Изменить банковские реквизиты этого магазина? Проверьте получателя. Активная табличка продолжит работать."))return;void execute(async()=>{await api.editShopPage({merchantId:selectedShop.id,registerId:selectedSign?.id??null,name:str("name"),label:str("label"),payment:f.has("payment"),card:f.has("card"),cardUrl:str("cardUrl"),reviews:f.has("reviews"),reviewsUrl:str("reviewsUrl"),recipients});setEditing(false);},"Страница магазина сохранена");}}>
    <h3>Редактирование · {selectedShop.name}</h3><label>Название магазина<input name="name" required minLength={2} maxLength={120} defaultValue={selectedShop.name}/></label>
    {selectedSign&&<><label>Название таблички<input name="label" required maxLength={100} defaultValue={selectedSign.label}/></label><label className="apay-edit-check"><input name="payment" type="checkbox" defaultChecked={selectedSign.enable_payment}/>Приём оплаты</label>{shopWallets.map(w=><label key={w.id}>{bankName(w.bank_code)}<input name={"wallet-"+w.id} defaultValue={w.recipient} required maxLength={80} inputMode={["dc","alif"].includes(w.bank_code)?"numeric":"text"}/></label>)}<label className="apay-edit-check"><input name="card" type="checkbox" defaultChecked={selectedSign.enable_card}/>Электронная визитка</label><label>Ссылка визитки<input name="cardUrl" type="url" maxLength={2000} defaultValue={selectedSign.card_url}/></label><label className="apay-edit-check"><input name="reviews" type="checkbox" defaultChecked={selectedSign.enable_reviews}/>Отзывы</label><label>Ссылка отзывов<input name="reviewsUrl" type="url" maxLength={2000} defaultValue={selectedSign.reviews_url}/></label><p>Постоянная NFC-ссылка не изменится. Изменения администратора применяются сразу.</p></>}
    <div className="apay-act"><button type="submit" className="main" disabled={busy}><Check size={16}/>Сохранить</button><button type="button" disabled={busy} onClick={()=>setEditing(false)}>Отмена</button></div>
   </form>}
   {error&&<p role="alert" className="apay-msg bad">{error}</p>}
   {message&&<p role="status" className="apay-msg">{message}</p>}
   {["orders","registers","merchants"].includes(tab)&&<div className="apay-find"><input value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder="Поиск" aria-label="Поиск"/><select aria-label="Статус" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}><option value="all">Все</option>{(tab==="orders"?["new","awaiting","review","rejected","quote","processing","completed","delivered","cancelled"]:["pending","active","blocked"]).map(s=><option value={s} key={s}>{({awaiting:"Ожидает оплаты",review:"Чек на проверке",rejected:"Чек отклонён",quote:"Нужна цена"} as Record<string,string>)[s]??names[s]}</option>)}</select></div>}
   {selectedShop&&["orders","registers","merchants"].includes(tab)&&<div className="apay-act"><small>Только: {selectedShop.name}</small><button type="button" onClick={()=>selectShop("")}>Все магазины</button></div>}
   {loading?<p className="apay-empty">Загружаем…</p>:!visible.length&&!["banks","prices"].includes(tab)&&<p className="apay-empty">Записей нет</p>}

   {tab==="orders"&&(visible as PayOrder[]).map(o=>{
    const reg=registers.find(r=>r.id===o.register_id),shop=merchantOf(o.merchant_id)?.name??"Без бизнеса",closed=o.status==="cancelled"||o.status==="completed";
    const ready=reg?.status==="active"&&merchantOf(reg.merchant_id)?.status==="active";
    const checking=o.status==="new"&&o.payment_status==="review";
    const decision=payDecision?.id===o.id?payDecision:null;
    const feedback=orderFeedback?.id===o.id?orderFeedback:null;
    const itemLabel=o.kind==="bank"?o.bank_codes.map(bankName).join(", "):orderItems(o).map(i=>i.kind==="custom"?"Индивидуальный дизайн":`${kinds[i.kind]??i.kind} × ${i.quantity}`).join(", ");
    const price=o.price_tjs===null?"Цена не указана":`${Number(o.price_tjs).toLocaleString("ru-RU")} с.`;
    return <details className="apay-row apay-order-row" key={o.id}>
     <summary className="apay-order-summary">
      <ChevronDown className="apay-order-chevron" size={15}/>
      <div className="apay-order-name"><strong>{shop}</strong><small>{itemLabel} · {price}</small></div>
      <div className="apay-order-meta">{o.status==="new"?<span className={`apay-tag ${o.payment_status==="rejected"?"cancelled":"new"}`}>{o.kind==="bank_edit"?"Реквизиты на проверке":checking?"Чек на проверке":o.payment_status==="rejected"?"Чек отклонён":o.price_tjs===null?"Нужна цена":"Ожидает оплаты"}</span>:<Tag value={o.delivered_at&&!isPayAddon(o.kind)?"delivered":o.status}/>}<time>{when(o.created_at)}</time></div>
     </summary>
     <div className="apay-order-body">
      {(o.receipt_path||checking||feedback)&&<section className={`apay-receipt-box ${checking?"is-review":""}`}>
       {o.receipt_path&&<div className="apay-receipt-head"><span><b>Чек оплаты</b>{o.payer_name&&<small>{o.payer_name}</small>}</span><button type="button" onClick={()=>void api.receiptUrl(o.receipt_path!).then(url=>{const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.click();}).catch(()=>setOrderFeedback({id:o.id,message:"Не удалось открыть чек",error:true}))}>Открыть чек <ArrowUpRight size={14}/></button></div>}
       {checking&&!decision&&<div className="apay-payment-actions"><button type="button" className="main" disabled={busy} onClick={()=>{setOrderFeedback(null);setPayDecision({id:o.id,accept:true});}}><Check size={15}/>Подтвердить оплату</button><button type="button" disabled={busy} onClick={()=>{setRejectReason("");setOrderFeedback(null);setPayDecision({id:o.id,accept:false});}}>Отклонить</button></div>}
       {checking&&decision&&<div className="apay-confirm-box"><b>{decision.accept?(o.price_tjs===null?"Поступление средств проверено?":`Поступление ${price} проверено?`):"Причина отклонения"}</b>{!decision.accept&&<textarea aria-label="Причина отклонения чека" maxLength={1000} rows={2} value={rejectReason} disabled={busy} onChange={e=>setRejectReason(e.target.value)}/>}<div className="apay-payment-actions"><button type="button" className={decision.accept?"main":"reject"} disabled={busy} onClick={()=>void decidePayment(o,decision.accept)}>{busy?"Сохранение…":decision.accept?"Да, подтвердить":"Отклонить чек"}</button><button type="button" disabled={busy} onClick={()=>setPayDecision(null)}>Назад</button></div></div>}
       {feedback&&<p className={`apay-order-feedback ${feedback.error?"bad":"ok"}`} role={feedback.error?"alert":"status"}>{feedback.message}</p>}
      </section>}
     {(o.kind==="bank"||o.kind==="bank_edit")&&<p className="break-all"><b>{o.kind==="bank_edit"?"Новые реквизиты":"Дополнительный банк"}: {o.bank_codes.map(bankName).join(", ")}</b> · {o.addon_previous_recipient&&<>{o.addon_previous_recipient} → </>}{o.addon_recipient}</p>}{o.addon_url&&<p className="break-all"><b>Ссылка услуги:</b> {o.addon_url}</p>}

      <details className="apay-order-extra"><summary>Контакты и детали <ChevronDown size={14}/></summary><p>{[ownerLine(o.owner_id),...o.notes.split(/\\n|\n/)].filter(Boolean).join(" · ")}</p></details>
      {reg?links(reg,shop):<p>Старая заявка без кассы: {o.bank_codes.map(bankName).join(", ")}</p>}
     {o.design_path&&<div className="apay-act"><span>Образец индивидуального дизайна</span><button type="button" onClick={()=>void api.receiptUrl(o.design_path!).then(url=>{const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.click();}).catch(()=>setError("Не удалось открыть образец"))}>Открыть файл <ArrowUpRight size={15}/></button></div>}
     {o.dc_qr_path&&<div className="apay-act"><span>QR-код клиента · DC Next</span><button type="button" onClick={()=>void api.receiptUrl(o.dc_qr_path!).then(url=>{const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.click();}).catch(()=>setError("Не удалось открыть QR-код"))}><QrCode size={16}/>Открыть QR <ArrowUpRight size={15}/></button></div>}

      <div className="apay-act apay-order-footer">
       {reg&&<button type="button" onClick={()=>{selectShop(reg.merchant_id,reg.id);window.scrollTo({top:0,behavior:"smooth"});}}><Eye size={15}/>Магазин</button>}
      {!isPayAddon(o.kind)&&o.status==="completed"&&!o.delivered_at&&<button type="button" className="main" disabled={busy} onClick={()=>void execute(()=>api.deliver(o.id),"Заказ выдан")}><Check size={15}/>Выдано</button>}
      {!isPayAddon(o.kind)&&closed&&!o.delivered_at&&(o.payment_status==="paid"||o.payment_status==="legacy")&&<button type="button" disabled={busy} onClick={()=>review("order",o.id,"processing")}>Вернуть в работу</button>}
      {!closed&&<>{!isPayAddon(o.kind)&&!["review","paid"].includes(o.payment_status)&&<button type="button" disabled={busy} onClick={()=>{const raw=window.prompt("Сумма заказа, сомони",String(o.price_tjs??""));if(raw===null)return;const sum=Number(raw.replace(",","."));if(!raw.trim()||!Number.isFinite(sum)||sum<0){setError("Введите сумму числом.");return;}void execute(()=>api.quoteOrder(o.id,sum),"Сумма сохранена");}}>Сумма</button>}
      {o.kind==="bank_edit"&&o.status==="new"&&<button type="button" className="main" disabled={busy} onClick={()=>{if(window.confirm("Новые реквизиты проверены? После одобрения они заменят старые."))void execute(()=>api.activateOrder(o.id),"Реквизиты одобрены");}}><Check size={15}/>Одобрить реквизиты</button>}{!isPayAddon(o.kind)&&(o.payment_status==="paid"||o.payment_status==="legacy")&&<button type="button" className={ready?"main":""} disabled={busy} onClick={()=>review("order",o.id,"completed")}><Check size={15}/>Готово</button>}
      <button type="button" disabled={busy} onClick={()=>review("order",o.id,"cancelled")}>{o.kind==="bank_edit"?"Отклонить":"Отменить"}</button></>}
      <button type="button" className="del" title="Удалить заявку" aria-label="Удалить заявку" disabled={busy} onClick={()=>remove("order",o.id,ready?"Удалить заявку? Включённая табличка продолжит работать.":"Удалить заявку?")}><Trash2 size={15}/></button>

      </div>
     </div>
    </details>;})}

   {tab==="registers"&&(visible as Register[]).map(r=>{const shop=merchantOf(r.merchant_id);return <details className="apay-row" key={r.id}>
    <summary style={{cursor:"pointer"}}><span style={{display:"inline-flex",alignItems:"center",gap:6,flexWrap:"wrap"}}><strong>{shop?.name??"—"} · {r.label}</strong><Tag value={r.status}/></span></summary>
    {r.status==="active"&&shop?.status!=="active"&&<p>Оплата не откроется: бизнес ещё не одобрен.</p>}
    <div className="apay-act"><button type="button" onClick={()=>{selectShop(r.merchant_id,r.id);window.scrollTo({top:0,behavior:"smooth"});}}><Eye size={16}/>Выбрать магазин</button></div>
    {links(r,`${shop?.name??""} ${r.label}`)}
    <div className="apay-act">
     {r.status!=="active"&&orders.some(o=>o.register_id===r.id&&["paid","legacy"].includes(o.payment_status))&&<button type="button" className="main" disabled={busy} onClick={()=>review("register",r.id,"active")}><Zap size={15}/>Включить</button>}
     {r.status!=="blocked"&&<button type="button" disabled={busy} onClick={()=>review("register",r.id,"blocked")}><Ban size={15}/>Блокировать</button>}
     <button type="button" className="del" title="Удалить кассу" aria-label="Удалить кассу" disabled={busy} onClick={()=>remove("register",r.id,"Удалить кассу? Таблички с её ссылкой перестанут работать.")}><Trash2 size={15}/></button>
    </div></details>;})}

   {tab==="merchants"&&(visible as Merchant[]).map(m=><details className="apay-row" key={m.id}>
    <summary style={{cursor:"pointer"}}><span style={{display:"inline-flex",alignItems:"center",gap:6,flexWrap:"wrap"}}><strong>{m.name}</strong>{m.status==="pending"?<span className="apay-tag new">Не активировано</span>:<Tag value={m.status}/>}</span></summary>
    <p>{[ownerLine(m.owner_id),`касс: ${registers.filter(r=>r.merchant_id===m.id).length}`,m.review_note].filter(Boolean).join(" · ")}</p>
    <div className="apay-act">
     <button type="button" onClick={()=>{selectShop(m.id);window.scrollTo({top:0,behavior:"smooth"});}}><Eye size={16}/>Выбрать магазин</button>
     {m.status!=="blocked"&&<button type="button" disabled={busy} onClick={()=>review("merchant",m.id,"blocked")}><Ban size={15}/>Блокировать</button>}
     {m.status==="pending"&&<button type="button" className="del" disabled={busy} onClick={()=>{if(window.confirm(`Удалить «${m.name}» и неоплаченные заявки без чека?`))void execute(()=>api.deleteUnusedMerchant(m.id),"Торговая точка удалена");}}><Trash2 size={15}/>Удалить</button>}
    </div></details>)}

   {tab==="banks"&&<><section className="apay-row"><header><strong>Оплата заказов в Vizora</strong></header><p>DC Next: {checkoutDc?`•••• ${checkoutDc.slice(-4)}`:"Прямая ссылка не настроена"}. Alif: 92 921 35 37.</p><div className="apay-act"><button type="button" className="main" disabled={busy||loading} onClick={()=>{const raw=window.prompt("Ваш 16-значный номер под DC QR-кодом (не номер обычной карты)",checkoutDc??"");if(raw===null)return;const number=raw.replace(/\s/g,"");if(!/^\d{16}$/.test(number)){setError("Введите 16 цифр DC QR.");return;}if(window.confirm(`Использовать номер •••• ${number.slice(-4)} для оплаты заказов Vizora?`))void execute(()=>api.setCheckoutDc(number),"Прямая оплата DC настроена");}}>{checkoutDc?"Изменить DC QR":"Настроить DC QR"}</button></div></section><p className="apay-empty" style={{padding:"2px 0",textAlign:"left"}}>Включённые банки горят на сайте. Выключенные показаны серым с текстом «скоро».</p><div className="apay-banks">{PAY_BANKS.map(b=>{const on=enabled(b.code);return <div className="apay-bank" key={b.code}><BankLogo code={b.code} size={34}/>{b.name}<button type="button" className={`apay-btn ${on?"on":""}`} aria-pressed={on} disabled={busy||loading} onClick={()=>{if(on?window.confirm(`Выключить ${b.name}? Он пропадёт и с работающих табличек.`):b.verified||window.confirm(`Для ${b.name} нет готовой ссылки: покупатель будет копировать номер вручную. Включить?`))void execute(()=>api.setBankEnabled(b.code,!on),`${b.name}: ${on?"выключен":"включён"}`);}}>{on?"Вкл.":"Выкл."}</button></div>;})}</div></>}

   {tab==="prices"&&!loading&&<><form className="apay-row apay-tariff" onSubmit={event=>{event.preventDefault();const f=new FormData(event.currentTarget);const read=(name:string)=>String(f.get(name)??"").trim()===""?NaN:Number(f.get(name));const next={first_bank:read("first_bank"),second_bank:read("second_bank"),next_bank:read("next_bank")};if(Object.values(next).some(v=>!Number.isFinite(v)||v<0)){setError("Заполните все три цены.");return;}void execute(()=>api.setTariff(next),"Тариф сохранён");}}>
    {([["first_bank","Табличка с 1 банком"],["second_bank","Второй банк, +"],["next_bank","Каждый следующий, +"]] as const).map(([name,label])=><label key={name}>{label}<input name={name} type="number" min={0} step=".01" required defaultValue={Number(tariff[name])}/></label>)}
    <button type="submit" className="apay-btn" disabled={busy}>Сохранить</button>
    <p>Сейчас за одну табличку: {[1,2,3,4].map(n=>`${n} банк. — ${signPrice(n,tariff)}`).join(", ")} сомони.</p>
   </form><p className="apay-empty" style={{padding:"2px 0",textAlign:"left"}}>Доплата за вид: 0 — входит в цену, пусто — «цена по запросу».</p></>}
   {tab==="prices"&&<div className="apay-prices">{[...prices].sort((a,b)=>Object.keys(kinds).indexOf(a.kind)-Object.keys(kinds).indexOf(b.kind)).map(p=><form key={p.kind} onSubmit={event=>{event.preventDefault();const raw=String(new FormData(event.currentTarget).get("price")??"").trim();const sum=raw===""?null:Number(raw);if(sum!==null&&(!Number.isFinite(sum)||sum<0)){setError("Введите цену числом.");return;}void execute(()=>api.setPrice(p.kind,sum),"Цена сохранена");}}><label htmlFor={`price-${p.kind}`}>{kinds[p.kind]??p.kind}</label><input id={`price-${p.kind}`} name="price" type="number" min={0} step=".01" defaultValue={p.price_tjs??""} placeholder="сомони"/><button type="submit" className="apay-btn" disabled={busy}>ОК</button></form>)}</div>}

   {tab==="history"&&(visible as PayEvent[]).map(e=><article className="apay-row" key={e.id}><header><strong>{actions[e.action]??e.action}</strong>{merchantOf(e.merchant_id)&&<span className="apay-tag">{merchantOf(e.merchant_id)?.name}</span>}<time>{when(e.created_at)}</time></header></article>)}

   {pages>1&&!["banks","prices"].includes(tab)&&<div className="apay-pages"><button type="button" className="apay-btn" disabled={current<=1} onClick={()=>setPage(current-1)}>Назад</button><b>{current} / {pages}</b><button type="button" className="apay-btn" disabled={current>=pages} onClick={()=>setPage(current+1)}>Далее</button></div>}
  </div>
 </AdminShell>;
}


import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Check, CreditCard, Minus, Palette, Plus, QrCode, Sticker, Tag, UserRound, Wallet, ShoppingBag, ShieldCheck, Upload, X, Store, Phone, MapPin, SlidersHorizontal, ChevronDown } from "lucide-react";
import VizoraPayBrand from "../components/VizoraPayBrand";
import BankPicker from "../components/pay/BankPicker";
import DcRecipientGuide from "../components/pay/DcRecipientGuide";
import MerchantLogoPicker from "../components/pay/MerchantLogoPicker";
import { PAY_BANKS, orderItems, isPayAddon, payRepository as api, type Merchant, type PayKind } from "../lib/payRepository";
import { DEFAULT_TARIFF, formatRecipient, normalizeRecipient, recipientReady, signPrice } from "../lib/vizoraPay";
import { useApp } from "../context/AppContext";
import { paySessionId,restorePaySession,clearPaySession,trackPayStep,getPayDraft,savePayDraft,completePayDraft } from "../lib/payFunnel";
import SocialAuthButtons from "../components/SocialAuthButtons";
import "./UserAuthPage.css";
import { useAuth } from "../context/AuthContext";
import "../components/pay/pay.css";
import "../components/pay/pay-order.css";
import "../components/pay/pay-checkout.css";

const types:{code:PayKind;icon:typeof CreditCard;ru:string;tj:string;en:string}[]=[
 {code:"stand",icon:QrCode,ru:"Настольная табличка",tj:"Лавҳаи рӯимизӣ",en:"Desk stand"},
 {code:"sticker",icon:Sticker,ru:"NFC-наклейка",tj:"Часпаки NFC",en:"NFC sticker"},
 {code:"card",icon:CreditCard,ru:"NFC-карта",tj:"Корти NFC",en:"NFC card"},
 {code:"custom",icon:Palette,ru:"Свой дизайн",tj:"Тарҳи шахсӣ",en:"Custom design"}
];
const MAX=1000;
const DRAFT="vizora.pay.draft",CONSENT="vizora.pay.reminders",OWNER="vizora.pay.draft.owner";
type Draft={business:string;merchantId:string;items:Record<PayKind,number>;banks:string[];wallets:Record<string,string>;contact:string;address:string;notes:string};
const empty:Draft={business:"",merchantId:"",items:{stand:0,sticker:0,card:0,custom:0},banks:[],wallets:{},contact:"",address:"",notes:""};
/** The draft survives the trip to the sign-in page. */
const readDraft=():Draft=>{try{const saved=JSON.parse(sessionStorage.getItem(DRAFT)??"null") as Draft|null;return saved?{...empty,...saved,items:{...empty.items,...saved.items,custom:saved.items?.custom>0?1:0}}:empty;}catch{return empty;}};

export default function VizoraPayOrderPage(){
 const {language}=useApp();
 const {user,profile,loading:authLoading}=useAuth();
 const navigate=useNavigate();
 const [params]=useSearchParams();const editId=params.get("edit");
 const [editReady,setEditReady]=useState(!editId),[existingDesign,setExistingDesign]=useState(false),[existingQr,setExistingQr]=useState(false),[design,setDesign]=useState<File|null>(null),[logoChanged,setLogoChanged]=useState(false);
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const [form,setForm]=useState<Draft>(()=>editId?empty:readDraft());
 const [reminders,setReminders]=useState(()=>{try{return sessionStorage.getItem(CONSENT)==="yes";}catch{return false;}});
 const [draftReady,setDraftReady]=useState(false),[draftWarning,setDraftWarning]=useState(false);
 const sessionRef=useRef(paySessionId());
 useEffect(()=>{try{sessionStorage.setItem(CONSENT,reminders?"yes":"no");}catch{/* private mode */}},[reminders]);
 useEffect(()=>{let alive=true;if(editId){setDraftReady(true);return;}if(authLoading)return;if(!user?.id){try{if(sessionStorage.getItem(OWNER)){sessionStorage.removeItem(DRAFT);sessionStorage.removeItem(CONSENT);sessionStorage.removeItem(OWNER);clearPaySession();sessionRef.current=paySessionId();setForm(empty);setReminders(false);}}catch{/* private mode */}setDraftReady(true);return;}
  setDraftReady(false);
  let mismatch=false;try{const old=sessionStorage.getItem(OWNER);mismatch=!!old&&old!==user.id;if(mismatch){sessionStorage.removeItem(DRAFT);sessionStorage.removeItem(CONSENT);clearPaySession();sessionRef.current=paySessionId();setForm(empty);setReminders(false);}sessionStorage.setItem(OWNER,user.id);}catch{/* private mode */}
  void getPayDraft<Draft>().then(d=>{if(!alive||!d)return;const local=readDraft();if(mismatch||params.get("resume")==="1"||(!local.business&&!Object.values(local.items).some(Boolean))){sessionRef.current=d.id;restorePaySession(d.id);setForm({...empty,...d.payload,items:{...empty.items,...d.payload.items}});setReminders(d.consent);}}).catch(()=>{if(alive)setDraftWarning(true);}).finally(()=>{if(alive)setDraftReady(true);});
  return()=>{alive=false;};
 },[user?.id,editId,authLoading]);
 const [merchants,setMerchants]=useState<Merchant[]>([]);
 const [prices,setPrices]=useState<Record<string,number|null>>({});
 const pricesRef=useRef<HTMLDialogElement>(null);
 const summaryRef=useRef<HTMLElement>(null);
 const orderRef=useRef<HTMLElement>(null);
 useEffect(()=>{const bar=summaryRef.current,root=orderRef.current;if(!bar||!root)return;const fit=()=>root.style.setProperty("--order-bar-height",`${Math.ceil(bar.getBoundingClientRect().height)}px`);fit();const observer=new ResizeObserver(fit);observer.observe(bar);return()=>observer.disconnect();},[]);
 const [tariff,setTariff]=useState(DEFAULT_TARIFF);
 const [live,setLive]=useState<string[]>(["dc","alif"]);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [logo,setLogo]=useState<string|null>(null);
 const [dcQr,setDcQr]=useState<File|null>(null),[qrError,setQrError]=useState("");
 const set=(changes:Partial<Draft>)=>setForm(old=>({...old,...changes}));
 useEffect(()=>{try{if(!editId)sessionStorage.setItem(DRAFT,JSON.stringify(form));}catch{/* private mode */}},[form,editId]);
 useEffect(()=>{
  void api.prices().then(rows=>setPrices(Object.fromEntries(rows.map(r=>[r.kind,r.price_tjs])))).catch(()=>{});
  void api.tariff().then(setTariff).catch(()=>{});
  void api.bankSettings().then(rows=>setLive(rows.filter(r=>r.enabled).map(r=>r.code))).catch(()=>{});
 },[]);
 useEffect(()=>{if(user)void api.merchants().then(rows=>setMerchants(rows.filter(m=>m.owner_id===user.id&&m.status!=="blocked"))).catch(()=>{});},[user]);
 useEffect(()=>{if(profile?.phone)setForm(old=>old.contact?old:{...old,contact:profile.phone??""});},[profile?.phone]);

 useEffect(()=>{if(!editId||!user?.id)return;let active=true;setEditReady(false);setError("");Promise.all([api.orders(),api.merchants(),api.wallets()]).then(async ([orders,shops,wallets])=>{const o=orders.find(x=>!isPayAddon(x.kind)&&x.id===editId&&x.owner_id===user.id&&x.status==="new"&&x.payment_status==="awaiting"&&!x.receipt_path);if(!o||!o.merchant_id)throw new Error("Заявка уже недоступна для изменения");const shop=shops.find(x=>x.id===o.merchant_id);if(!shop)throw new Error("Торговая точка недоступна");const logo=await api.getMerchantLogo(shop.id);if(!active)return;const lines=o.notes.split(/\\n|\n/);const val=(prefix:string)=>lines.find(l=>l.startsWith(prefix))?.slice(prefix.length)??"";setMerchants(shops.filter(m=>m.owner_id===user.id&&m.status!=="blocked"));setForm({...empty,merchantId:shop.id,business:shop.name,items:{...empty.items,...Object.fromEntries(orderItems(o).map(i=>[i.kind,i.kind==="custom"?1:i.quantity]))},banks:o.bank_codes,wallets:Object.fromEntries(wallets.filter(w=>w.register_id===o.register_id).map(w=>[w.bank_code,w.recipient])),contact:val("Контакт: "),address:val("Доставка: "),notes:val("Пожелания: ")});setLogo(logo);setExistingDesign(!!o.design_path);setExistingQr(!!o.dc_qr_path);setEditReady(true);}).catch(e=>{if(active)setError(e.message??String(e));});return()=>{active=false;};},[editId,user?.id]);
 const total=types.reduce((sum,t)=>sum+(t.code==="custom"?0:form.items[t.code]),0);
 const chosen=types.filter(t=>form.items[t.code]>0);
 const banks=form.banks.filter(code=>live.includes(code));
 const sign=signPrice(Math.max(1,banks.length),tariff);
 const priced=total>0&&chosen.every(t=>prices[t.code]!=null);
 const cost=priced?chosen.reduce((sum,t)=>sum+(t.code==="custom"?Number(prices.custom):(sign+Number(prices[t.code]))*form.items[t.code]),0):null;
 const merchantId=merchants.some(m=>m.id===form.merchantId)?form.merchantId:"";
 const bankName=(code:string)=>PAY_BANKS.find(b=>b.code===code)?.name??code;
 const setCount=(code:PayKind,value:number)=>setForm(old=>{
  if(code==="custom")return {...old,items:{...old.items,custom:value>0?1:0}};
  const others=types.reduce((sum,t)=>sum+(t.code===code||t.code==="custom"?0:old.items[t.code]),0);
  return {...old,items:{...old.items,[code]:Math.max(0,Math.min(MAX-others,Math.floor(value)||0))}};
 });
 const missing=[
  !editReady&&tr("загрузка заявки","боркунии дархост","loading order"),
  form.items.custom>0&&!form.notes.trim()&&!design&&!existingDesign&&tr("описание или образец дизайна","тавсиф ё намунаи тарҳ","design description or reference"),
  !total&&tr("количество табличек","миқдори лавҳаҳо","how many signs"),
  !merchantId&&form.business.trim().length<2&&tr("название бизнеса","номи тиҷорат","business name"),
  !banks.length&&tr("банк","бонк","a bank"),
  ...banks.filter(code=>!recipientReady(code,form.wallets[code]??"")).map(code=>code==="dc"?tr("16 цифр DC Next","16 рақами DC Next","16 DC Next digits"):code==="alif"?tr("номер телефона Alif","рақами телефони Alif","Alif phone number"):tr(`номер ${bankName(code)}`,`рақами ${bankName(code)}`,`${bankName(code)} number`)),
  !/^[-+() \d]{7,25}$/.test(form.contact.trim())&&tr("телефон для связи","телефон барои тамос","contact phone")
 ].filter(Boolean) as string[];

 const contactReady=!!(merchantId||form.business.trim().length>=2)&&/^[-+() \d]{7,25}$/.test(form.contact.trim());
 const bankReady=banks.length>0&&banks.every(b=>recipientReady(b,form.wallets[b]??""));
 useEffect(()=>{if(editId||!draftReady)return;const id=sessionRef.current;void trackPayStep("started",undefined,id);if(total>0)void trackPayStep("product",undefined,id);if(total>0&&bankReady)void trackPayStep("banks",undefined,id);if(total>0&&bankReady&&contactReady){void trackPayStep("contact",undefined,id);if(user)void trackPayStep("account",undefined,id);}},[total,bankReady,contactReady,user?.id,editId,draftReady]);
 useEffect(()=>{if(editId||!user||!draftReady||busy)return;const id=sessionRef.current;const timer=window.setTimeout(()=>{void savePayDraft(id,form,reminders&&total>0&&bankReady&&contactReady,language).then(()=>setDraftWarning(false)).catch(()=>setDraftWarning(true));},650);return()=>window.clearTimeout(timer);},[form,reminders,language,user?.id,editId,draftReady,busy,total,bankReady,contactReady]);
 const send=async()=>{
  if(!user||busy||missing.length||!draftReady)return;
  setBusy(true);setError("");
  try{
   const result=await api.submitOrder({merchantId:merchantId||null,business:form.business.trim(),items:Object.fromEntries(chosen.map(t=>[t.code,form.items[t.code]])),wallets:Object.fromEntries(banks.map(code=>[code,form.wallets[code]])),contact:form.contact.trim(),address:form.address.trim(),notes:form.notes.trim(),dcQr:banks.includes("dc")?dcQr:null,logo,logoChanged,orderId:editId,design:form.items.custom?design:null});
   if(!editId){await Promise.allSettled([trackPayStep("pay",result.id,sessionRef.current),completePayDraft(sessionRef.current,result.id,reminders,language)]);clearPaySession();}
   try{sessionStorage.removeItem(DRAFT);sessionStorage.removeItem(CONSENT);sessionStorage.removeItem(OWNER);}catch{/* private mode */}
   navigate("/pay/orders?order="+encodeURIComponent(result.id),{replace:!!editId,state:{sent:result.id}});
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };


 const renderRecipient=(code:string)=>{const value=form.wallets[code]??"",ok=recipientReady(code,value);return <div className="vpo-recipient" data-recipient={code}><label className="vpo-field">
      {code==="dc"?tr("Номер DC QR","Рақами DC QR","DC QR number"):code==="alif"?tr("Телефон Alif","Телефони Alif","Alif phone"):tr(`Номер получателя, ${bankName(code)}`,`Рақами қабулкунанда, ${bankName(code)}`,`Recipient number, ${bankName(code)}`)}
      <input className={ok?"ok":""} inputMode={code==="dc"||code==="alif"?"numeric":"text"} autoComplete="off" maxLength={code==="dc"?23:code==="alif"?20:80} value={formatRecipient(code,value)} placeholder={code==="dc"?"0000 0000 0000 0000":code==="alif"?"900 00 00 00":""} onChange={e=>set({wallets:{...form.wallets,[code]:normalizeRecipient(code,e.target.value)}})}/>
      {code==="dc"?<em><span>{tr("Номер под QR, не номер карты.","Рақами зери DC QR-рамзи худро ворид кунед, на рақами корти бонкӣ.","Enter the number below your DC QR code, not your bank card number.")}</span><b className={ok?"ok":""}>{value.length}/16</b></em>
       :code==="alif"?<em><span>{tr("9 цифр без +992.","9 рақам бе +992. Харидор тугмаро пахш мекунад: рақам нусха мешавад ва Alif кушода мешавад.","9 digits without +992. The customer taps a button: the number is copied and Alif opens.")}</span><b className={ok?"ok":""}>{value.length}/9</b></em>:null}
     </label>{code==="dc"&&<><DcRecipientGuide/><div className="vpo-qr-upload"><div className="vpo-qr-title"><QrCode size={21}/><div><strong>{tr("QR-код DC Next","QR-рамзи DC Next","DC Next QR code")}</strong><small>{tr("По желанию: приложите сохранённый QR без суммы.","Ихтиёрӣ: QR-рамзи бе маблағро замима кунед.","Optional: attach the saved QR without an amount.")}</small></div></div>{user?<><label className="vpo-qr-pick"><Upload size={17}/><span>{dcQr?dcQr.name:existingQr?tr("QR прикреплён · заменить","QR замима шуд","QR attached · replace"):tr("Прикрепить QR-код","Замимаи QR-рамз","Attach QR code")}</span><input type="file" accept="image/jpeg,image/png" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(!["image/jpeg","image/png"].includes(file.type)||!file.size||file.size>5*1024*1024){setQrError(tr("Только JPG или PNG до 5 МБ","Танҳо JPG ё PNG то 5 МБ","JPG or PNG up to 5 MB"));e.target.value="";return;}setQrError("");setDcQr(file);}}/></label>{dcQr&&<button type="button" className="vpo-qr-remove" onClick={()=>{setDcQr(null);setQrError("");}}><X size={14}/>{tr("Удалить файл","Нест кардани файл","Remove file")}</button>}{qrError&&<small role="alert">{qrError}</small>}</>:<Link to="/login" state={{from:"/pay/order"}} className="vpo-qr-login">{tr("Войдите, чтобы прикрепить QR","Барои замимаи QR ворид шавед","Sign in to attach QR")}</Link>}<small>JPG / PNG · 5 MB</small></div></>}</div>;};

 return <main ref={orderRef} className="vpo vpo-order">
  <header className="vpo-head vpo-order-hero"><div className="vpo-hero-top"><Link to="/pay" className="vp-home-brand" aria-label="Vizora Pay"><VizoraPayBrand/></Link><Link to="/pay"><ArrowLeft size={16}/>{tr("Назад","Бозгашт","Back")}</Link></div><h1>{tr("Заказать NFC-таблички","Фармоиши лавҳаҳои NFC","Order NFC signs")}</h1><div className="vpo-order-progress">{[{label:tr("Таблички","Лавҳаҳо","Signs"),done:total>0},{label:tr("Банки","Бонкҳо","Banks"),done:banks.length>0&&banks.every(b=>recipientReady(b,form.wallets[b]??""))},{label:tr("Контакты","Тамос","Contact"),done:!!(merchantId||form.business.trim().length>=2)&&/^[-+() \d]{7,25}$/.test(form.contact.trim())},{label:tr("Аккаунт","Ҳисоб","Account"),done:!!user}].map((s,i)=><span key={i} className={s.done?"done":""}><i>{s.done?<Check size={13}/>:i+1}</i>{s.label}</span>)}</div></header>
  <div className="vpo-grid">
   <div className="vpo-main">
    <section className="vpo-card vpo-product"><div className="vpo-section-head"><span className="vpo-section-icon"><ShoppingBag size={21}/></span><div><h2>{tr("Таблички и количество","Лавҳаҳо ва миқдор","Signs and quantity")}</h2><p>{tr("Выберите формат и нужное количество.","Навъ ва миқдорро интихоб кунед.","Choose a format and quantity.")}</p></div><button type="button" className="vpo-price-link" onClick={()=>pricesRef.current?.showModal()} aria-label={tr("Все цены","Ҳамаи нархҳо","All prices")}><Tag size={14} aria-hidden="true"/>{tr("Цены","Нархҳо","Prices")}</button></div>
     <div className="vpo-types">{types.map(t=>{const Icon=t.icon,count=form.items[t.code],price=prices[t.code];return <div key={t.code} className={`vpo-type ${count?"on":""}`}><button type="button" className="vpo-type-pick" aria-pressed={count>0} disabled={t.code!=="custom"&&!count&&total>=MAX} onClick={()=>setCount(t.code,count?0:1)}><span className="vpo-type-visual"><Icon size={25}/></span><b>{t[language]}</b><small>{t.code==="custom"?`${Number(price??50).toLocaleString("ru-RU")} ${tr("сомони за заказ","сомонӣ барои фармоиш","TJS per order")}`:price!=null?`${(sign+Number(price)).toLocaleString("ru-RU")} ${tr("сомони за шт.","сомонӣ барои 1 дона","TJS each")}`:tr("Цена по запросу","Нарх бо дархост","Price on request")}</small>{count>0&&<i className="vpo-type-check"><Check size={12} strokeWidth={3}/></i>}</button>
      {t.code==="custom"?<button type="button" className="vpo-design-toggle" aria-pressed={count>0} onClick={()=>setCount("custom",count?0:1)}>{count>0?<Check size={16}/>:<Plus size={16}/>} {count>0?tr("Добавлено","Илова шуд","Added"):tr("Добавить","Илова кардан","Add")}</button>:<div className="vpo-step"><button type="button" disabled={!count} aria-label={`${t[language]} −1`} onClick={()=>setCount(t.code,count-1)}><Minus size={17}/></button><input type="number" inputMode="numeric" min={0} max={MAX} aria-label={t[language]} value={count||""} placeholder="0" onChange={e=>setCount(t.code,Number(e.target.value))}/><button type="button" disabled={total>=MAX} aria-label={`${t[language]} +1`} onClick={()=>setCount(t.code,count+1)}><Plus size={17}/></button></div>}</div>;})}</div>
     {form.items.custom>0&&<div className="vpo-custom"><strong>{tr("Индивидуальный дизайн","Тарҳи шахсӣ","Custom design")} · +{Number(prices.custom??50)} {tr("сомони","сомонӣ","TJS")}</strong><textarea rows={2} maxLength={500} value={form.notes} onChange={e=>set({notes:e.target.value})} placeholder={tr("Что хотите видеть на табличке?","Дар лавҳа чӣ мехоҳед?","Describe your design")}/><label className="vpo-inline-upload"><Upload size={17}/><span>{design?.name??(existingDesign?tr("Образец прикреплён · заменить","Намуна замима шуд","Reference attached · replace"):tr("Прикрепить образец или логотип","Намуна ё логотип","Attach reference or logo"))}</span><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(!["image/jpeg","image/png","application/pdf"].includes(file.type)||file.size>5*1024*1024||!file.size){setError("JPG / PNG / PDF · max 5 MB");return;}setDesign(file);setError("");}}/></label><small>JPG · PNG · PDF / 5 MB</small></div>}
    </section>

    <section className="vpo-card vpo-banks"><div className="vpo-section-head"><span className="vpo-section-icon"><Wallet size={21}/></span><div><h2>{tr("Банки и реквизиты","Бонкҳо ва реквизитҳо","Banks and payment details")}</h2><p>{tr("Выберите банки, через которые вам будут платить.","Бонкҳоро барои қабули пардохт интихоб кунед.","Choose the banks that receive your payments.")}</p></div><small>02</small></div>
     <BankPicker strip live={live} selected={banks} renderRecipient={renderRecipient} onToggle={code=>set({banks:form.banks.includes(code)?form.banks.filter(c=>c!==code):[...form.banks,code]})}
      soonLabel={tr("Скоро","Ба наздикӣ","Coming soon")} soonText={tr("сможете добавить в ближайшее время. Сейчас доступны","ба наздикӣ илова карда метавонед. Ҳоло дастрас","can be added soon. Available now")}/>

    </section>

    <section className="vpo-card vpo-owner"><div className="vpo-section-head"><span className="vpo-section-icon"><UserRound size={21}/></span><div><h2>{tr("Данные заказчика","Маълумоти фармоишгар","Customer details")}</h2><p>{tr("Для оформления заказа и связи с вами.","Барои фармоиш ва тамос бо шумо.","For your order and contacting you.")}</p></div><small>03</small></div>
     <div className="vpo-two">
      {merchants.length>0&&<label className="vpo-owner-field">{tr("Бизнес","Тиҷорат","Business")}<span className="vpo-input-shell"><Store size={16} aria-hidden="true"/><select value={merchantId} disabled={!!editId} onChange={e=>{setLogo(null);setLogoChanged(false);set({merchantId:e.target.value});}}><option value="">{tr("Новый бизнес","Тиҷорати нав","New business")}</option>{merchants.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></span></label>}
      {!merchantId&&<label className="vpo-owner-field">{tr("Название, его увидит покупатель","Ном, харидор онро мебинад","Name shown to customers")}<span className="vpo-input-shell"><Store size={16} aria-hidden="true"/><input maxLength={100} value={form.business} onChange={e=>set({business:e.target.value})} placeholder={tr("Например: Кафе Сомон","Масалан: Қаҳвахонаи Сомон","For example: Cafe Somon")}/></span></label>}
      <label className="vpo-owner-field">{tr("Телефон для связи","Телефон барои тамос","Contact phone")}<span className="vpo-input-shell"><Phone size={16} aria-hidden="true"/><input type="tel" autoComplete="tel" maxLength={25} value={form.contact} onChange={e=>set({contact:e.target.value})} placeholder="+992 900 00 00 00"/></span></label>
     </div>
     <details className="vpo-extra"><summary><SlidersHorizontal size={16} aria-hidden="true"/><span>{tr("Дополнительно: адрес, дизайн, логотип","Иловагӣ: суроға, тарҳ, логотип","Optional: address, design, logo")}</span><ChevronDown size={16} className="vpo-extra-chevron" aria-hidden="true"/></summary><div className="vpo-two">
      <label className="vpo-owner-field">{tr("Адрес доставки (по желанию)","Суроғаи расонидан (ихтиёрӣ)","Delivery address (optional)")}<span className="vpo-input-shell"><MapPin size={16} aria-hidden="true"/><input maxLength={180} value={form.address} onChange={e=>set({address:e.target.value})}/></span></label>
      {!form.items.custom&&<label className="vpo-owner-field">{tr("Пожелания по дизайну (по желанию)","Хоҳишҳо оид ба тарҳ (ихтиёрӣ)","Design wishes (optional)")}<span className="vpo-input-shell"><Palette size={16} aria-hidden="true"/><input maxLength={500} value={form.notes} onChange={e=>set({notes:e.target.value})}/></span></label>}
     </div>
     <div className="mt-3">{user?<MerchantLogoPicker value={logo} onChange={v=>{setLogo(v);setLogoChanged(true);}} disabled={busy||!editReady}/>:<Link to="/login" state={{from:"/pay/order"}} className="text-sm text-blue-600">{tr("Войдите, чтобы добавить логотип магазина (необязательно)","Барои иловаи логотип ворид шавед (ихтиёрӣ)","Sign in to add a store logo (optional)")}</Link>}</div>
     </details>
    </section>
    {!editId&&<section className="vpo-card vpo-reminders"><label><input type="checkbox" checked={reminders} onChange={e=>setReminders(e.target.checked)}/><span>{tr("Напомнить, если я не завершу заказ (почта или Telegram).","Агар фармоишро анҷом надиҳам, ба ман ёдрас кунед (почта ё Telegram).","Remind me if I do not finish my order (email or Telegram).")}</span></label><small>{tr("До трёх напоминаний. Можно отключить в «Мои заявки».","То се ёдрасӣ. Дар «Дархостҳои ман» хомӯш кардан мумкин аст.","Up to three reminders. Turn them off in My orders.")}</small>{draftWarning&&<p role="status">{tr("Черновик сохранён в этом браузере. Синхронизация пока недоступна.","Нусха дар ин браузер ҳифз шуд. Ҳамоҳангсозӣ ҳоло дастнорас аст.","Draft saved in this browser. Sync is unavailable.")}</p>}</section>}
    <section id="pay-account" className="vpo-card vpo-account"><div className="vpo-section-head"><span className="vpo-section-icon"><ShieldCheck size={21}/></span><div><h2>{tr("Аккаунт Vizora","Ҳисоби Vizora","Vizora account")}</h2><p>{tr("Управляйте магазинами и табличками.","Мағозаҳо ва лавҳаҳоро идора кунед.","Manage shops and signs.")}</p></div><small>04</small></div>{user?<p className="vpo-account-ok"><Check size={17}/>{tr("Вы вошли в аккаунт","Шумо ворид шудед","Signed in")}</p>:<><p>{tr("Войдите или зарегистрируйтесь. Данные заказа сохранятся.","Ворид ё сабт шавед. Маълумоти фармоиш ҳифз мешавад.","Sign in or register. Your order details are saved.")}</p>{(missing.length===0||params.get("resume")==="1")?<><SocialAuthButtons language={language} next={editId?"/pay/order?edit="+encodeURIComponent(editId):params.get("resume")==="1"?"/pay/order?resume=1":"/pay/order"} only={["google","telegram"]}/><div className="vpo-account-links"><Link to="/register" state={{from:params.get("resume")==="1"?"/pay/order?resume=1":"/pay/order"}}>{tr("Регистрация по почте","Сабт бо почта","Register by email")}</Link><Link to="/login" state={{from:params.get("resume")==="1"?"/pay/order?resume=1":"/pay/order"}}>{tr("Уже есть аккаунт","Ҳисоб дорам","Already have an account")}</Link></div></>:<small>{tr("Сначала заполните данные выше.","Аввал маълумоти болоро пур кунед.","Complete the details above first.")}</small>}</>}</section>
    {missing.length>0&&<p className="vpo-need" id="vpo-missing">{tr("Осталось заполнить","Бояд пур кунед","Still needed")}: {missing.join(", ")}.</p>}
    <p className="vpo-summary-note vpo-order-note"><ShieldCheck size={15}/>{tr("После оплаты отправьте чек.","Пас аз пардохт расидро фиристед.","Send the receipt after payment.")}</p>
   </div>
   <aside ref={summaryRef} className="vpo-card vpo-side vpo-summary">
    {error&&<p role="alert" className="vpo-err">{error}</p>}
    <div className="vpo-summary-bar">
     <div className="vpo-total" aria-live="polite"><span>{tr("Итого","Ҳамагӣ","Total")} · {total} {tr("шт.","дона","pcs")}</span><strong>{!total?"0 "+tr("с.","с.","TJS"):cost===null?tr("По запросу","Бо дархост","On request"):`${cost.toLocaleString("ru-RU")} ${tr("сомони","сомонӣ","TJS")}`}</strong></div>
    {user||missing.length>0?<button type="button" className="vpo-send" disabled={busy||missing.length>0||!draftReady} aria-describedby={missing.length?"vpo-missing":undefined} onClick={()=>void send()}>{busy?tr("Отправляем…","Фиристода мешавад…","Sending…"):total>0&&cost===null?tr("Запросить цену","Нархро пурсидан","Request a quote"):tr("К оплате","Ба пардохт","Pay")}<ArrowRight size={18}/></button>
     :<button type="button" className="vpo-send" onClick={()=>document.getElementById("pay-account")?.scrollIntoView({block:"center",behavior:"smooth"})}>{tr("К аккаунту","Ба ҳисоб","Account")}<ArrowRight size={18}/></button>}</div>
   </aside>
  </div>
  <dialog ref={pricesRef} className="vpo-dialog" aria-labelledby="pay-prices-title" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}><div>
   <header><h2 id="pay-prices-title">{tr("Цена одной таблички","Нархи як лавҳа","Price per sign")}</h2><button type="button" aria-label={tr("Закрыть","Пӯшидан","Close")} onClick={()=>pricesRef.current?.close()}><X size={20}/></button></header>
   <ul>{[1,2,3,4].map(n=><li key={n} className={banks.length===n?"now":""}><span>{language==="en"?`${n} ${n===1?"bank":"banks"}`:language==="tj"?`${n} бонк`:`${n} ${n===1?"банк":"банка"}`}</span><b>{signPrice(n,tariff)} {tr("сомони","сомонӣ","TJS")}</b></li>)}</ul>
   <p>{tr(`Каждый следующий банк +${Number(tariff.next_bank)} сомони. Сама табличка входит в цену. Индивидуальный дизайн +50 сомони за весь заказ.`,`Ҳар бонки дигар +${Number(tariff.next_bank)} сомонӣ. Худи лавҳа ба нарх дохил аст. Тарҳи шахсӣ +50 сомонӣ барои тамоми фармоиш.`,`Each further bank adds ${Number(tariff.next_bank)} TJS. The sign is included. Custom design adds 50 TJS per order.`)}</p>
   <button type="button" className="vpo-send" onClick={()=>pricesRef.current?.close()}>{tr("Понятно","Фаҳмо","Got it")}</button>
  </div></dialog>
 </main>;
}


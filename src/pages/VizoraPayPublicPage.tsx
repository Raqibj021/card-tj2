import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowUpRight, BadgeCheck, Contact, Copy, Check, Instagram, SearchX, Star, ShieldCheck, WifiOff, Send, Nfc, Store } from "lucide-react";
import BankLogo from "../components/pay/BankLogo";
import WhatsAppIcon from "../components/icons/WhatsAppIcon";
import { PAY_BANKS, paymentUrl as pageUrl, type PublicPayRegister } from "../lib/payRepository";
import { openPayShop, trackShopBank } from "../lib/payShopAnalytics";
import { ALIF_PAY_URL, formatRecipient, normalizeRecipient, recipientReady } from "../lib/vizoraPay";
import VizoraPayBrand from "../components/VizoraPayBrand";
import { useApp } from "../context/AppContext";
import "../components/pay/pay.css";

/** DC opens in the app on Android; other banks keep their usual link. */
const paymentUrl=(bank:string,recipient:string)=>{const page=pageUrl(bank,recipient);return page&&bank==="dc"&&/Android/i.test(navigator.userAgent)?page.replace(/^https:\/\//,"intent://")+"#Intent;scheme=https;package=tj.dc.next1;end":page;};

/** Opens when a buyer touches an NFC sign or scans its QR. Stands alone: no site menu, one job — pay. */
export default function VizoraPayPublicPage(){
 const {slug=""}=useParams();
 const demo=slug==="preview";
 const [searchParams]=useSearchParams();const requestedBank=searchParams.get("bank");
 const preview=demo||searchParams.get("view")==="1";
 const visit=useRef<{slug:string;id:string|null}>({slug:"",id:null});
 if(visit.current.slug!==slug){let id:string|null=null;try{id=crypto.randomUUID();}catch{/* payment continues without tracking */}visit.current={slug,id};}
 const trackBank=(bank:string)=>{if(!preview)trackShopBank(slug,visit.current.id,bank);};
 const {language,setLanguage}=useApp();
 const [data,setData]=useState<PublicPayRegister|null>(null);
 const [loadedSlug,setLoadedSlug]=useState("");
 const [busy,setBusy]=useState(true),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const [selected,setSelected]=useState(""),[copied,setCopied]=useState(false),[copyFailed,setCopyFailed]=useState(false);
 const tr=(r:string,t:string,e:string)=>language==="ru"?r:language==="tj"?t:e;
 useEffect(()=>{
  let active=true;setBusy(true);setFailed(false);setSelected("");setCopied(false);setCopyFailed(false);setData(null);
  if(demo){setLoadedSlug(slug);setData({id:"preview",label:"",business:"Somon",branch:"",payment:true,card:"demo",reviews:"demo",wallets:[{bank:"dc",recipient:""},{bank:"alif",recipient:""}]});setBusy(false);return()=>{active=false;};}
  void openPayShop(slug,preview?null:visit.current.id).then(d=>{if(!active)return;setLoadedSlug(slug);setData(d);setSelected(d?.wallets.some(w=>w.bank===requestedBank)?requestedBank!:d?.wallets.length===1?d.wallets[0].bank:"");setBusy(false);}).catch(()=>{if(active){setFailed(true);setBusy(false);}});
  return()=>{active=false;};
 },[slug,attempt,requestedBank,demo,preview]);
 useEffect(()=>{if(data)document.title=`${data.business} — Vizora Pay`;},[data]);

 // One bank and nothing else to choose: go straight to the transfer, no page and no advert in between.
 const solo=Boolean(!preview&&data?.payment&&(data.wallets.length===1||data.wallets.some(w=>w.bank===requestedBank))&&!data.card&&!data.reviews);
 useEffect(()=>{
  if(busy||failed||loadedSlug!==slug||!solo||!data)return;
  // DC opens with the number filled in. Alif needs one tap: browsers copy a number only after a touch.
  const target=data.wallets.find(w=>w.bank===requestedBank)??data.wallets[0];
  const url=paymentUrl(target.bank,target.recipient);
  if(url){const timer=window.setTimeout(()=>{trackShopBank(slug,visit.current.id,target.bank);window.location.href=url;},250);return()=>window.clearTimeout(timer);}
 },[solo,data,requestedBank,busy,failed,slug,loadedSlug]);

 const chooser=Boolean(data&&!solo&&((data.payment&&data.wallets.length>0)||data.card||data.reviews));
 const [demoNotice,setDemoNotice]=useState(false);
 const count=(data?.payment?data.wallets.length:0)+Number(!!data?.card)+Number(!!data?.reviews);
 const wallet=data?.wallets.find(w=>w.bank===selected);
 const direct=wallet?paymentUrl(wallet.bank,wallet.recipient):null;
 const bankName=PAY_BANKS.find(b=>b.code===selected)?.name??selected;
 const copy=async(value:string)=>{
  setCopyFailed(false);
  try{await navigator.clipboard.writeText(value);setCopied(true);return true;}catch{setCopied(false);setCopyFailed(true);return false;}
 };
 const payAlif=async(value:string)=>{
  const phone=normalizeRecipient("alif",value);
  if(!recipientReady("alif",phone)){setCopyFailed(true);return;}
  if(await copy(phone)){trackBank("alif");window.location.assign(ALIF_PAY_URL);}
 };
 const copyWallet=async(bank:string,value:string)=>{if(await copy(value))trackBank(bank);};
 const shell=(content:React.ReactNode,advert=true)=><main className={`vpt vpt-polished${chooser?" vpt-choose":""}`}><div className="vpt-in">
  <div className="vpt-top"><Link to="/pay" className="vp-home-brand" aria-label="Vizora Pay"><VizoraPayBrand tone="dark" className="h-[30px]"/></Link><div className="vpt-lang" role="group" aria-label="Language">{([["ru","RU"],["tj","TJ"],["en","EN"]] as const).map(([code,label])=><button type="button" key={code} aria-pressed={language===code} onClick={()=>setLanguage(code)}>{label}</button>)}</div></div>
  {content}
  {advert&&<aside className="vpt-ad vpt-footer">
   <div className="vpt-footer-brand"><Link to="/pay" className="vp-home-brand" aria-label="Vizora Pay"><VizoraPayBrand tone="dark" className="h-5"/></Link><span>{tr("Для вашего бизнеса","Барои тиҷорати шумо","For your business")}</span></div>
   <Link className="vpt-order-link" to="/pay/order"><Nfc size={19}/>{tr("Заказать NFC-табличку","Фармоиши лавҳаи NFC","Order an NFC sign")}<ArrowUpRight size={16}/></Link>
   <div className="vpt-ad-soc"><a href="https://wa.me/992177445511" target="_blank" rel="noreferrer" aria-label="WhatsApp"><WhatsAppIcon size={20}/></a><a href="https://instagram.com/vizora.tj" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={20}/></a><a href="https://t.me/Mert_mert" target="_blank" rel="noreferrer" aria-label="Telegram"><Send size={20}/></a></div>
  </aside>}
 </div></main>;

 if(busy||loadedSlug!==slug&&!failed)return shell(<div className="vpt-state" aria-busy="true"><span className="vpt-wait"/><p style={{marginTop:24}}>{tr("Открываем оплату…","Пардохт кушода мешавад…","Opening payment…")}</p></div>,false);
 if(failed)return shell(<div className="vpt-state"><WifiOff size={40}/><h1>{tr("Нет связи","Алоқа нест","No connection")}</h1><p>{tr("Проверьте интернет и попробуйте ещё раз.","Интернетро санҷед ва аз нав кӯшиш кунед.","Check your internet and try again.")}</p><button type="button" className="vpt-go" onClick={()=>setAttempt(n=>n+1)}>{tr("Повторить","Аз нав","Try again")}</button></div>);
 if(!data)return shell(<div className="vpt-state"><SearchX size={40}/><h1>{tr("Табличка ещё не включена","Лавҳа ҳанӯз фаъол нест","This sign is not active yet")}</h1><p>{tr("Спросите у продавца другой способ оплаты.","Аз фурӯшанда роҳи дигари пардохтро пурсед.","Ask the seller for another way to pay.")}</p></div>);
 return shell(<>
  <header className="vpt-shop"><div className="vpt-shop-logo">{data.logo?<img src={data.logo} alt="" onError={e=>{e.currentTarget.hidden=true;e.currentTarget.nextElementSibling?.removeAttribute("hidden");}}/>:null}<span hidden={!!data.logo}><Store size={30}/></span></div><h1>{data.business}</h1><p>{preview?tr("Предпросмотр · без перевода денег","Намуна · бе пардохт","Demo · no money transferred"):<><BadgeCheck size={17}/>{tr("Активная страница Vizora","Саҳифаи фаъоли Vizora","Active Vizora page")}{[data.branch,data.label].filter(Boolean).length>0&&" · "+[data.branch,data.label].filter(Boolean).join(" · ")}</>}</p></header>
  {(data.payment||data.card||data.reviews)&&<section className="vpt-box">
   <h2>{solo?tr(`Оплата через ${bankName}`,`Пардохт тавассути ${bankName}`,`Pay with ${bankName}`):tr("Выберите действие","Амалро интихоб кунед","Choose an option")}</h2>
   {chooser&&<><p className="vpt-choice-caption">{tr("Нажмите на нужный банк или услугу","Бонк ё хизмати лозимро пахш кунед","Tap a bank or service")}</p><div className="vpt-choice-grid" data-count={count} data-many={count>=5?"yes":"no"}>
    {data.payment&&data.wallets.map(w=>{const name=PAY_BANKS.find(b=>b.code===w.bank)?.name??w.bank,url=preview?null:paymentUrl(w.bank,w.recipient);const content=<><BankLogo code={w.bank} size={54}/><b>{name}</b></>;return url&&w.bank!=="alif"?<a key={w.bank} className={`vpt-choice-tile ${w.bank}`} href={url} onClick={()=>trackBank(w.bank)}>{content}</a>:<button key={w.bank} type="button" className={`vpt-choice-tile ${w.bank}`} onClick={()=>{if(preview){setDemoNotice(true);return;}setSelected(w.bank);setCopied(false);setCopyFailed(false);if(w.bank==="alif")void payAlif(w.recipient);}}>{content}</button>;})}
    {data.card&&(preview?<button type="button" className="vpt-choice-tile service" onClick={()=>setDemoNotice(true)}><span className="vpt-service-icon"><Contact size={29}/></span><b>{tr("Визитка","Визитка","Contact card")}</b></button>:<a className="vpt-choice-tile service" href={data.card} target="_blank" rel="noopener noreferrer"><span className="vpt-service-icon"><Contact size={29}/></span><b>{tr("Визитка","Визитка","Contact card")}</b></a>)}
    {data.reviews&&(preview?<button type="button" className="vpt-choice-tile service reviews" onClick={()=>setDemoNotice(true)}><span className="vpt-service-icon"><Star size={29}/></span><b>{tr("Отзывы","Шарҳҳо","Reviews")}</b></button>:<a className="vpt-choice-tile service reviews" href={data.reviews} target="_blank" rel="noopener noreferrer"><span className="vpt-service-icon"><Star size={29}/></span><b>{tr("Отзывы","Шарҳҳо","Reviews")}</b></a>)}
   </div></>}
   {preview&&demoNotice&&<p role="status" className="vpt-hint">{tr("Это пример. Банковское приложение не открывается.","Ин намуна аст. Барномаи бонк кушода намешавад.","This is a demo. No banking app opens.")}</p>}
   {data.payment&&data.wallets.length>0?<>
    {!preview&&wallet&&(!chooser||(!direct&&wallet.bank!=="alif")||(wallet.bank==="alif"&&copyFailed))&&<div className="vpt-pay" key={wallet.bank}>
     {solo&&wallet.bank==="dc"&&direct?<><div className="vpt-choice-grid" data-count={1}><a className="vpt-choice-tile dc" href={direct} onClick={()=>trackBank(wallet.bank)}><BankLogo code="dc" size={64}/><b>{bankName}</b></a></div>{/Android/i.test(navigator.userAgent)&&<a className="vpt-hint" href={pageUrl(wallet.bank,wallet.recipient)??undefined} onClick={()=>trackBank(wallet.bank)}>{tr("Другой способ: открыть страницу банка","Роҳи дигар: саҳифаи бонкро кушоед","Alternative: open bank website")}</a>}</>:<>
     <button type="button" className="vpt-num" onClick={()=>void copyWallet(wallet.bank,wallet.recipient)}><span><small>{copied?tr("Скопировано","Нусха гирифта шуд","Copied"):tr("Номер получателя","Рақами қабулкунанда","Recipient number")}</small><strong>{formatRecipient(wallet.bank,wallet.recipient)}</strong></span>{copied?<Check size={20}/>:<Copy size={20}/>}</button>
     {wallet.bank==="alif"?<button type="button" className="vpt-go" onClick={()=>void payAlif(wallet.recipient)}>{tr("Скопировать и открыть Alif","Нусха гирифтан ва кушодани Alif","Copy and open Alif")}<ArrowUpRight size={20}/></button>
      :direct?<a className="vpt-go" href={direct} onClick={()=>trackBank(wallet.bank)}>{tr(`Оплатить в ${bankName}`,`Пардохт дар ${bankName}`,`Pay in ${bankName}`)}<ArrowUpRight size={20}/></a>
      :<button type="button" className="vpt-go" onClick={()=>void copyWallet(wallet.bank,wallet.recipient)}>{tr("Скопировать номер","Нусхаи рақам","Copy the number")}<Copy size={18}/></button>}
     {wallet.bank==="dc"&&/Android/i.test(navigator.userAgent)&&pageUrl(wallet.bank,wallet.recipient)&&<a className="vpt-hint" href={pageUrl(wallet.bank,wallet.recipient)??undefined}>{tr("Другой способ: открыть страницу банка","Роҳи дигар: саҳифаи бонкро кушоед","Alternative: open bank website")}</a>}
     </>}
     {copyFailed&&<p role="alert" className="vpt-warn">{tr("Не удалось скопировать. Нажмите на номер и удерживайте его.","Нусха гирифта нашуд. Рақамро пахш карда нигоҳ доред.","Could not copy. Press and hold the number.")}</p>}
     <p className="vpt-hint">{wallet.bank==="alif"?tr("Номер скопируется, откроется Alif. Вставьте номер, проверьте имя получателя и введите сумму.","Рақам нусха мешавад ва Alif кушода мешавад. Рақамро гузоред, номи қабулкунандаро санҷед ва маблағро нависед.","The number is copied and Alif opens. Paste it, check the name and enter the amount.")
      :direct?tr("Номер уже заполнен. Проверьте получателя и введите сумму.","Рақам аллакай пур шудааст. Қабулкунандаро санҷед ва маблағро нависед.","The number is filled in. Check the recipient and enter the amount.")
      :tr("Откройте приложение банка, вставьте номер и введите сумму.","Барномаи бонкро кушоед, рақамро гузоред ва маблағро нависед.","Open your bank app, paste the number and enter the amount.")}</p>
    </div>}
   </>:data.payment&&!chooser?<p className="vpt-hint">{tr("Продавец ещё не добавил номер для оплаты.","Фурӯшанда ҳанӯз рақами пардохтро илова накардааст.","The seller has not added a payment number yet.")}</p>:null}
  </section>}
  {data.payment&&<p className="vpt-note"><ShieldCheck size={16}/>{tr("Деньги идут напрямую продавцу через ваш банк.","Маблағ бевосита ба фурӯшанда тавассути бонки шумо меравад.","The money goes straight to the seller through your bank.")}</p>}
 </>,true);
}

import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowUpRight, BadgeCheck, ChevronRight, Contact, Copy, Check, Instagram, SearchX, Star, ShieldCheck, WifiOff } from "lucide-react";
import BankLogo from "../components/pay/BankLogo";
import WhatsAppIcon from "../components/icons/WhatsAppIcon";
import { PAY_BANKS, payRepository, paymentUrl, type PublicPayRegister } from "../lib/payRepository";
import { ALIF_PAY_URL, formatRecipient, normalizeRecipient, recipientReady } from "../lib/vizoraPay";
import VizoraPayBrand from "../components/VizoraPayBrand";
import { useApp } from "../context/AppContext";
import "../components/pay/pay.css";

/** Opens when a buyer touches an NFC sign or scans its QR. Stands alone: no site menu, one job — pay. */
export default function VizoraPayPublicPage(){
 const {slug=""}=useParams();
 const [searchParams]=useSearchParams();const requestedBank=searchParams.get("bank");
 const {language,setLanguage}=useApp();
 const [data,setData]=useState<PublicPayRegister|null>(null);
 const [busy,setBusy]=useState(true),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const [selected,setSelected]=useState(""),[copied,setCopied]=useState(false),[copyFailed,setCopyFailed]=useState(false);
 const tr=(r:string,t:string,e:string)=>language==="ru"?r:language==="tj"?t:e;
 useEffect(()=>{
  let active=true;setBusy(true);setFailed(false);
  void payRepository.publicRegister(slug).then(d=>{if(!active)return;setData(d);setSelected(d?.wallets.some(w=>w.bank===requestedBank)?requestedBank!:d?.wallets.length===1?d.wallets[0].bank:"");setBusy(false);}).catch(()=>{if(active){setFailed(true);setBusy(false);}});
  return()=>{active=false;};
 },[slug,attempt,requestedBank]);
 useEffect(()=>{if(data)document.title=`${data.business} — Vizora Pay`;},[data]);

 // One bank and nothing else to choose: go straight to the transfer, no page and no advert in between.
 const solo=Boolean(data?.payment&&(data.wallets.length===1||data.wallets.some(w=>w.bank===requestedBank))&&!data.card&&!data.reviews);
 useEffect(()=>{
  if(!solo||!data)return;
  // DC opens with the number filled in. Alif needs one tap: browsers copy a number only after a touch.
  const target=data.wallets.find(w=>w.bank===requestedBank)??data.wallets[0];
  const url=paymentUrl(target.bank,target.recipient);
  if(url)window.location.replace(url);
 },[solo,data,requestedBank]);

 const chooser=Boolean(data?.payment&&!solo&&data.wallets.length>0);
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
  if(await copy(phone))window.location.assign(ALIF_PAY_URL);
 };
 const shell=(content:React.ReactNode,advert=true)=><main className={`vpt${chooser?" vpt-choose":""}`}><div className="vpt-in">
  <div className="vpt-top"><VizoraPayBrand tone="dark" className="h-[30px]"/><div className="vpt-lang" role="group" aria-label="Language">{([["ru","RU"],["tj","TJ"],["en","EN"]] as const).map(([code,label])=><button type="button" key={code} aria-pressed={language===code} onClick={()=>setLanguage(code)}>{label}</button>)}</div></div>
  {content}
  {advert&&<aside className="vpt-ad">
   <img src="/brand/vizora-logo-white.png" alt="Vizora"/>
   <h2>{tr("Такая же табличка для вашего бизнеса","Чунин лавҳа барои тиҷорати шумо","The same sign for your business")}</h2>
   <p>{tr("Клиент прикладывает телефон и сразу платит. Делаем и настраиваем мы.","Мизоҷ телефонро мегузорад ва дарҳол пардохт мекунад. Мо месозем ва танзим мекунем.","Customers tap their phone and pay. We make it and set it up.")}</p>
   <div className="vpt-ad-btns"><Link to="/pay/order">{tr("Заказать","Фармоиш додан","Order")}</Link><Link to="/start">{tr("Электронная визитка","Визиткаи электронӣ","Digital card")}</Link></div>
   <div className="vpt-ad-soc"><a href="https://instagram.com/vizora.tj" target="_blank" rel="noreferrer"><Instagram size={16}/>vizora.tj</a><a href="https://wa.me/992177445511" target="_blank" rel="noreferrer"><WhatsAppIcon size={16}/>177 44 55 11</a></div>
  </aside>}
 </div></main>;

 if(busy)return shell(<div className="vpt-state" aria-busy="true"><span className="vpt-wait"/><p style={{marginTop:24}}>{tr("Открываем оплату…","Пардохт кушода мешавад…","Opening payment…")}</p></div>,false);
 if(failed)return shell(<div className="vpt-state"><WifiOff size={40}/><h1>{tr("Нет связи","Алоқа нест","No connection")}</h1><p>{tr("Проверьте интернет и попробуйте ещё раз.","Интернетро санҷед ва аз нав кӯшиш кунед.","Check your internet and try again.")}</p><button type="button" className="vpt-go" onClick={()=>setAttempt(n=>n+1)}>{tr("Повторить","Аз нав","Try again")}</button></div>);
 if(!data)return shell(<div className="vpt-state"><SearchX size={40}/><h1>{tr("Табличка ещё не включена","Лавҳа ҳанӯз фаъол нест","This sign is not active yet")}</h1><p>{tr("Спросите у продавца другой способ оплаты.","Аз фурӯшанда роҳи дигари пардохтро пурсед.","Ask the seller for another way to pay.")}</p></div>);
 return shell(<>
  <header className="vpt-shop">{data.logo&&<div className="mx-auto mb-3 flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-2xl border border-white/30 bg-white p-2 shadow-sm"><img src={data.logo} alt="" className="h-full w-full object-contain" onError={e=>{e.currentTarget.parentElement?.setAttribute("hidden","");e.currentTarget.parentElement?.style.setProperty("display","none");}}/></div>}<h1>{data.business}</h1><p><BadgeCheck size={17}/>{tr("Проверено Vizora","Аз ҷониби Vizora санҷида шуд","Checked by Vizora")} · {[data.branch,data.label].filter(Boolean).join(" · ")}</p></header>
  {data.payment&&<section className="vpt-box">
   <h2>{solo?tr(`Оплата через ${bankName}`,`Пардохт тавассути ${bankName}`,`Pay with ${bankName}`):tr("Чем оплатите?","Бо кадом бонк пардохт мекунед?","How would you like to pay?")}</h2>
   {data.wallets.length>0?<>
    {chooser&&<><p className="vpt-choice-caption">{tr("Выберите удобный банк для оплаты.","Бонки мувофиқро барои пардохт интихоб кунед.","Choose your bank to pay.")}</p><div className="vpt-bank-actions">{data.wallets.map(w=>{const name=PAY_BANKS.find(b=>b.code===w.bank)?.name??w.bank,url=paymentUrl(w.bank,w.recipient);const content=<><BankLogo code={w.bank} size={50}/><span><b>{name}</b><small>{w.bank==="alif"?tr("Скопировать номер и открыть приложение","Рақамро нусха гиред ва барномаро кушоед","Copy number and open app"):url?tr("Открыть оплату","Кушодани пардохт","Open payment"):tr("Показать реквизиты","Намоиши реквизитҳо","View recipient details")}</small></span><ArrowUpRight size={19}/></>;return url&&w.bank!=="alif"?<a key={w.bank} className={`vpt-bank-action ${w.bank}`} href={url}>{content}</a>:<button key={w.bank} type="button" className={`vpt-bank-action ${w.bank}`} onClick={()=>{setSelected(w.bank);setCopied(false);setCopyFailed(false);if(w.bank==="alif")void payAlif(w.recipient);}}>{content}</button>;})}</div></>}
    {wallet&&(!chooser||(!direct&&wallet.bank!=="alif")||(wallet.bank==="alif"&&copyFailed))&&<div className="vpt-pay" key={wallet.bank}>
     <button type="button" className="vpt-num" onClick={()=>void copy(wallet.recipient)}><span><small>{copied?tr("Скопировано","Нусха гирифта шуд","Copied"):tr("Номер получателя","Рақами қабулкунанда","Recipient number")}</small><strong>{formatRecipient(wallet.bank,wallet.recipient)}</strong></span>{copied?<Check size={20}/>:<Copy size={20}/>}</button>
     {wallet.bank==="alif"?<button type="button" className="vpt-go" onClick={()=>void payAlif(wallet.recipient)}>{tr("Скопировать и открыть Alif","Нусха гирифтан ва кушодани Alif","Copy and open Alif")}<ArrowUpRight size={20}/></button>
      :direct?<a className="vpt-go" href={direct}>{tr(`Оплатить в ${bankName}`,`Пардохт дар ${bankName}`,`Pay in ${bankName}`)}<ArrowUpRight size={20}/></a>
      :<button type="button" className="vpt-go" onClick={()=>void copy(wallet.recipient)}>{tr("Скопировать номер","Нусхаи рақам","Copy the number")}<Copy size={18}/></button>}
     {copyFailed&&<p role="alert" className="vpt-warn">{tr("Не удалось скопировать. Нажмите на номер и удерживайте его.","Нусха гирифта нашуд. Рақамро пахш карда нигоҳ доред.","Could not copy. Press and hold the number.")}</p>}
     <p className="vpt-hint">{wallet.bank==="alif"?tr("Номер скопируется, откроется Alif. Вставьте номер, проверьте имя получателя и введите сумму.","Рақам нусха мешавад ва Alif кушода мешавад. Рақамро гузоред, номи қабулкунандаро санҷед ва маблағро нависед.","The number is copied and Alif opens. Paste it, check the name and enter the amount.")
      :direct?tr("Номер уже заполнен. Проверьте получателя и введите сумму.","Рақам аллакай пур шудааст. Қабулкунандаро санҷед ва маблағро нависед.","The number is filled in. Check the recipient and enter the amount.")
      :tr("Откройте приложение банка, вставьте номер и введите сумму.","Барномаи бонкро кушоед, рақамро гузоред ва маблағро нависед.","Open your bank app, paste the number and enter the amount.")}</p>
    </div>}
   </>:<p className="vpt-hint">{tr("Продавец ещё не добавил номер для оплаты.","Фурӯшанда ҳанӯз рақами пардохтро илова накардааст.","The seller has not added a payment number yet.")}</p>}
  </section>}
  {(data.card||data.reviews)&&<nav className="vpt-links" aria-label={tr("Услуги","Хизматҳо","Services")}>
   {data.card&&<a href={data.card} target="_blank" rel="noopener noreferrer"><Contact size={21}/>{tr("Контакты и визитка","Тамос ва визитка","Contacts and card")}<ChevronRight size={18}/></a>}
   {data.reviews&&<a href={data.reviews} target="_blank" rel="noopener noreferrer"><Star size={21}/>{tr("Оставить отзыв","Шарҳ гузоштан","Leave a review")}<ChevronRight size={18}/></a>}
  </nav>}
  {data.payment&&<p className="vpt-note"><ShieldCheck size={16}/>{tr("Деньги идут напрямую продавцу через ваш банк.","Маблағ бевосита ба фурӯшанда тавассути бонки шумо меравад.","The money goes straight to the seller through your bank.")}</p>}
 </>,!solo);
}

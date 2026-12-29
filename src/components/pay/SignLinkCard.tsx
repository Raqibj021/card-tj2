import { useState } from "react";
import { Check, Copy, Download, ExternalLink, Eye, Nfc } from "lucide-react";
import BankLogo from "./BankLogo";
import { PAY_BANKS } from "../../lib/payRepository";
import { signOpens } from "../../lib/vizoraPay";
import { useApp } from "../../context/AppContext";
import "./pay.css";

type Props={url:string;qr:string;fileName:string;banks:string[];payment:boolean;services:string[];live:boolean;compact?:boolean};

/** The one permanent link of a shop: goes on the NFC chip and into the QR, whatever number of banks it has. */
export default function SignLinkCard({url,qr,fileName,banks,payment,services,live,compact=false}:Props){
 const {language}=useApp();
 const [copied,setCopied]=useState<"yes"|"no"|"">("");
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const shown=payment?banks:[],name=PAY_BANKS.find(b=>b.code===shown[0])?.name??"";
 const opens=signOpens(shown.length,services.length);
 const text=opens==="empty"?tr("Пока пусто: добавьте банк ниже.","Ҳоло холӣ: дар поён бонк илова кунед.","Nothing yet: add a bank below.")
  :opens==="bank"?shown[0]==="dc"?tr(`Сразу откроется оплата в ${name}.`,`Дарҳол пардохт дар ${name} кушода мешавад.`,`Opens payment in ${name} at once.`):shown[0]==="alif"?tr("Одна кнопка: скопировать номер и открыть Alif.","Як тугма: нусхаи рақам ва кушодани Alif.","One button: copy number and open Alif."):tr("Покупатель увидит реквизиты для оплаты.","Харидор реквизитҳоро мебинад.","Buyer sees payment details.")
  :tr("Откроется страница магазина, где покупатель выбирает:","Саҳифаи мағоза кушода мешавад, харидор интихоб мекунад:","Opens the shop page, where the customer chooses:");
 const copy=async()=>{try{await navigator.clipboard.writeText(url.replace(/^https:\/\//,""));setCopied("yes");window.setTimeout(()=>setCopied(""),2500);}catch{setCopied("no");}};
 return <section className={compact?"vps vps-compact":"vps"} aria-labelledby="sign-link-title">
  <div className="vps-main">
   <h3 id="sign-link-title"><Nfc size={21}/>{compact?tr("NFC и QR","NFC ва QR","NFC & QR"):tr("Ссылка магазина для NFC и QR","Пайванди мағоза барои NFC ва QR","Shop link for NFC and QR")}<em className={live?"on":""}>{live?tr("Работает","Фаъол","Live"):tr("Ещё не включена","Ҳанӯз фаъол нест","Not live yet")}</em></h3>
   <p className="vps-url">{url.replace("https://","")}</p>
   <p>{text}</p>
   {opens==="page"&&<div className="vps-what">{shown.map(code=><BankLogo key={code} code={code} size={34}/>)}{services.map(s=><span key={s}>{s}</span>)}</div>}
   <div className="vps-act">
    <button type="button" className="main" onClick={()=>void copy()}>{copied==="yes"?<Check size={18}/>:<Copy size={18}/>}{copied==="yes"?tr("Скопировано","Нусха шуд","Copied"):(compact?tr("Копировать","Нусха","Copy"):tr("Скопировать ссылку","Нусхаи пайванд","Copy link"))}</button>
    {live&&<><a href={url} target="_blank" rel="noreferrer"><ExternalLink size={17}/>{tr("Открыть","Кушодан","Open")}</a><a href={`${url}?view=1`} target="_blank" rel="noreferrer"><Eye size={17}/>{tr("Предпросмотр","Пешнамоиш","Preview")}</a></>}
    {qr&&<a href={qr} download={`${fileName.replace(/[^\p{L}\p{N}]+/gu,"-")}.png`}><Download size={17}/>QR</a>}
   </div>
   {copied==="no"&&<p role="alert">{tr("Не удалось скопировать. Выделите ссылку вручную.","Нусха нашуд. Пайвандро дастӣ интихоб кунед.","Could not copy. Select the link by hand.")}</p>}
   <small>{compact?(live?tr("QR и ссылка постоянные. Реквизиты меняются сразу.","QR ва пайванд доимӣ. Реквизитҳо фавран тағйир меёбанд.","Permanent QR and link. Details update immediately."):tr("Заработает после подтверждения оплаты.","Пас аз тасдиқи пардохт фаъол мешавад.","Live after payment approval.")):live?tr("Постоянная ссылка и QR не меняются. Новые реквизиты действующего банка применяются сразу; новые банки и услуги — после оплаты и проверки чека.","Пайванд ва QR доимӣ мебошанд. Реквизитҳои бонки фаъол фавран тағйир меёбанд; бонкҳо ва хизматҳои нав пас аз пардохт ва санҷиши расид фаъол мешаванд.","The permanent link and QR stay the same. Existing bank details update immediately; new banks and services require payment and receipt approval."):tr("Ссылка уже постоянная, её можно записать на NFC. Заработает после подтверждения оплаты заказа.","Пайванд аллакай доимӣ аст. Пас аз тасдиқи пардохти фармоиш кор мекунад.","The link is already permanent. It goes live once your order payment is confirmed.")}</small>
  </div>
  {qr&&<img className="vps-qr" src={qr} alt={tr("QR-код магазина","QR-рамзи мағоза","Shop QR code")}/>}
 </section>;
}

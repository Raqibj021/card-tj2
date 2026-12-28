import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Check, ClipboardList, CreditCard, Download, Nfc, Store, Wallet } from "lucide-react";
import VizoraPayBrand from "../components/VizoraPayBrand";
import VizoraPayPlaque from "../components/pay/VizoraPayPlaque";
import { trackPayStep } from "../lib/payFunnel";
import { useApp } from "../context/AppContext";
import "../components/pay/pay.css";

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
const installWindow = window as Window & { __vizoraPayInstall?: InstallEvent };
/** Main payment page, with its own installable web app identity. */
export default function VizoraPayPage(){
 const {language}=useApp();
 useEffect(()=>{void trackPayStep("visit");},[]);
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const [installed,setInstalled]=useState(()=>window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
 const [instructions,setInstructions]=useState(false);
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 useEffect(()=>{
  const links=[["manifest","/pay/manifest.webmanifest"],["apple-touch-icon","/pay/icons/pay-192.png"],["icon","/pay/icons/pay-192.png"]] as const;
  const previous=links.map(([rel,href])=>{const el=document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);const old=el?.getAttribute("href");if(el)el.href=href;return {el,old};});
  const capture=(event:Event)=>{event.preventDefault();installWindow.__vizoraPayInstall=event as InstallEvent;};
  const done=()=>{setInstalled(true);setInstructions(false);delete installWindow.__vizoraPayInstall;};
  window.addEventListener("beforeinstallprompt",capture);window.addEventListener("appinstalled",done);
  if("serviceWorker" in navigator)void navigator.serviceWorker.register("/pay/sw.js",{scope:"/pay/"}).catch(()=>{});
  return()=>{window.removeEventListener("beforeinstallprompt",capture);window.removeEventListener("appinstalled",done);delete installWindow.__vizoraPayInstall;for(const {el,old} of previous)if(el&&old)el.setAttribute("href",old);};
 },[]);
 const install=async()=>{
  const event=installWindow.__vizoraPayInstall;
  if(!event){setInstructions(true);return;}
  try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==="accepted")setInstructions(false);}
  catch{setInstructions(true);}
  finally{delete installWindow.__vizoraPayInstall;}
 };
 // The sign keeps its own design and is only scaled to the height that is left on the screen.
 const slot=useRef<HTMLDivElement>(null),sign=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const box=slot.current,item=sign.current;
  if(!box||!item)return;
  const fit=()=>{if(item.offsetHeight)item.style.transform=`translate(-50%,-50%) scale(${Math.min(1.1,box.clientHeight/item.offsetHeight,box.clientWidth/item.offsetWidth)})`;};
  const watch=new ResizeObserver(fit);watch.observe(box);watch.observe(item);fit();
  return()=>watch.disconnect();
 },[]);
 const steps=[
  {icon:Nfc,title:tr("Приложить телефон","Телефонро гузоштан","Tap the phone")},
  {icon:Wallet,title:tr("Выбрать банк","Интихоби бонк","Choose a bank")},
  {icon:Check,title:tr("Оплатить","Пардохт кардан","Pay")}
 ];
 return <main className="vpl"><section className="vpl-hero">
  <div className="vpl-text">
   <div className="vpl-brand-row"><Link to="/pay" className="vp-home-brand" aria-label="Vizora Pay"><VizoraPayBrand/></Link><Link to="/" className="vpl-back"><ArrowLeft size={16}/>{tr("На Vizora.tj","Ба Vizora.tj","To Vizora.tj")}</Link></div>
   <h1>{tr("Приложи. Оплати. Готово!","Телефонро гузор. Пардохт кун. Тайёр!","Tap. Pay. Done!")}</h1>
   <p>{tr("NFC-таблички для оплаты по NFC и QR-коду в Душанбе и Таджикистане. Для магазинов, кафе и услуг: перевод на ваш счёт через DC Next или Alif Bank.","Лавҳаҳои NFC барои пардохт тавассути NFC ва QR-рамз дар Душанбе ва Тоҷикистон. Барои мағозаҳо, қаҳвахонаҳо ва хизматрасонӣ: интиқол ба ҳисоби шумо тавассути DC Next ё Alif Bank.","NFC and QR payment signs for shops, cafes and services in Dushanbe, Tajikistan. Receive transfers to your account via DC Next or Alif Bank.")}</p>
  </div>
  <div className="vpl-sign" ref={slot}><div ref={sign}><VizoraPayPlaque/></div></div>
  <ol className="vpl-steps">{steps.map(({icon:Icon,title})=><li key={title}><span><Icon size={20}/></span><b>{title}</b></li>)}</ol>
  <nav className="vpl-act">
   <Link to="/pay/order" className="main"><CreditCard size={20}/>{tr("Заказать NFC-табличку","Фармоиши лавҳаи NFC","Order an NFC sign")}<ArrowRight size={18}/></Link>
   <Link to="/pay/orders"><ClipboardList size={18}/>{tr("Мои заявки","Дархостҳои ман","My orders")}</Link>
   <Link to="/pay/dashboard"><Store size={18}/>{tr("Мои таблички","Лавҳаҳои ман","My signs")}</Link>
   {!installed&&<button type="button" onClick={()=>void install()} style={{gridColumn:"1/-1",display:"flex",alignItems:"center",justifyContent:"center",gap:6,minHeight:32,border:"1px solid #ffffff45",borderRadius:10,color:"#fff",background:"transparent",fontSize:12,fontWeight:700}}><Download size={16}/>{tr("Установить Vizora Pay","Насб кардани Vizora Pay","Install Vizora Pay")}</button>}
  </nav>
 </section>{instructions&&<div role="dialog" aria-modal="true" aria-label="Vizora Pay" onClick={()=>setInstructions(false)} style={{position:"fixed",inset:0,zIndex:1000,background:"#071e42cc",display:"grid",placeItems:"center",padding:20}}><div onClick={e=>e.stopPropagation()} style={{maxWidth:360,width:"100%",background:"#fff",color:"#102b4d",borderRadius:18,padding:20}}><img src="/pay/icons/pay-192.png" alt="" width={56} height={56}/><h2 style={{fontWeight:800,margin:"8px 0"}}>{tr("Установить Vizora Pay","Насб кардани Vizora Pay","Install Vizora Pay")}</h2><p>{ios?tr("Откройте страницу в Safari, нажмите «Поделиться» → «На экран Домой» → «Добавить».","Дар Safari «Мубодила» → «Ба экрани асосӣ» → «Илова» -ро интихоб кунед.","Open in Safari, tap Share → Add to Home Screen → Add."):tr("Откройте меню браузера ⋮ и выберите «Установить приложение» или «Добавить на главный экран».","Дар менюи браузер ⋮ «Насб кардани барнома» ё «Илова ба экрани асосӣ»-ро интихоб кунед.","Open the browser menu ⋮ and select Install app or Add to Home screen.")}</p><button type="button" onClick={()=>setInstructions(false)} style={{marginTop:16,width:"100%",padding:10,background:"#1265d0",color:"#fff",borderRadius:10}}>{tr("Закрыть","Пӯшидан","Close")}</button></div></div>}</main>;
}

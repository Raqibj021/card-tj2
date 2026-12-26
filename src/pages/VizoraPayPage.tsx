import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Check, ClipboardList, CreditCard, Nfc, Store, Wallet } from "lucide-react";
import VizoraPayBrand from "../components/VizoraPayBrand";
import VizoraPayPlaque from "../components/pay/VizoraPayPlaque";
import { useApp } from "../context/AppContext";
import "../components/pay/pay.css";

/** One screen, no scrolling: what it is, how it works, three actions. */
export default function VizoraPayPage(){
 const {language}=useApp();
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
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
  </nav>
 </section></main>;
}

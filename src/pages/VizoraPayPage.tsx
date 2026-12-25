import { Link } from "react-router";
import { ArrowRight, Check, ClipboardList, CreditCard, Nfc, QrCode, Smartphone, Store, Wallet } from "lucide-react";
import VizoraPayBrand from "../components/VizoraPayBrand";
import { useApp } from "../context/AppContext";
import "../components/pay/pay.css";

/** One screen, no scrolling: what it is, how it works, three actions. */
export default function VizoraPayPage(){
 const {language}=useApp();
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const steps=[
  {icon:Nfc,title:tr("Приложить телефон","Телефонро гузоштан","Tap the phone")},
  {icon:Wallet,title:tr("Выбрать банк","Интихоби бонк","Choose a bank")},
  {icon:Check,title:tr("Оплатить","Пардохт кардан","Pay")}
 ];
 return <main className="vpl"><section className="vpl-hero">
  <div className="vpl-text">
   <VizoraPayBrand/>
   <h1>{tr("Приложи. Оплати. Готово!","Телефонро гузор. Пардохт кун. Тайёр!","Tap. Pay. Done!")}</h1>
   <p>{tr("NFC-таблички для магазинов, кафе и услуг. Деньги приходят сразу на ваш счёт.","Лавҳаҳои NFC барои мағоза, қаҳвахона ва хизматрасонӣ. Пул дарҳол ба ҳисоби шумо меояд.","NFC signs for shops, cafes and services. Money goes straight to your account.")}</p>
  </div>
  <div className="vpl-sign" aria-hidden="true"><b>VIZORA <i>PAY</i></b><span><Smartphone/></span><QrCode/></div>
  <ol className="vpl-steps">{steps.map(({icon:Icon,title})=><li key={title}><span><Icon size={20}/></span><b>{title}</b></li>)}</ol>
  <nav className="vpl-act">
   <Link to="/pay/order" className="main"><CreditCard size={20}/>{tr("Заказать NFC-табличку","Фармоиши лавҳаи NFC","Order an NFC sign")}<ArrowRight size={18}/></Link>
   <Link to="/pay/orders"><ClipboardList size={18}/>{tr("Мои заявки","Дархостҳои ман","My orders")}</Link>
   <Link to="/pay/dashboard"><Store size={18}/>{tr("Уже есть табличка","Аллакай лавҳа дорам","I have a sign")}</Link>
  </nav>
 </section></main>;
}

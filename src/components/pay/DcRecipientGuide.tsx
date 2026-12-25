import { CircleHelp, ChevronDown } from "lucide-react";
import { dcGuideImages } from "./dcGuideImages";
import { useApp } from "../../context/AppContext";

/** Collapsed by default. Only shown below the DC recipient field. */
export default function DcRecipientGuide(){
 const {language}=useApp();
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const steps=[
  {title:tr("Откройте DC Next","DC Next-ро кушоед","Open DC Next"),text:tr("На главном экране нажмите значок QR справа от баланса.","Дар саҳифаи асосӣ нишонаи QR-ро дар тарафи рости бақия пахш кунед.","On the home screen, tap the QR icon to the right of your balance.")},
  {title:tr("Создайте DC QR-код","DC QR-рамз созед","Generate a DC QR code"),text:tr("Выберите «DC QR-код» (не СБП). Сумму оставьте пустой и нажмите «Генерировать QR».","«DC QR-код»-ро интихоб кунед (на СБП). Маблағро холӣ гузоред ва «Генерировать QR»-ро пахш кунед.","Select DC QR code (not SBP). Leave the amount blank and tap Generate QR.")},
  {title:tr("Найдите свой 16-значный номер","Рақами 16-рақамаи худро ёбед","Find your 16-digit number"),text:tr("Под QR-кодом указаны 16 цифр. Введите именно этот номер в поле выше. Не вводите номер обычной банковской карты.","Дар зери QR-рамз 16 рақам нишон дода мешавад. Ҳамин рақамро дар майдони боло ворид кунед. Рақами корти бонкии одиро ворид накунед.","The 16 digits are displayed below the QR code. Enter that number in the field above, not your ordinary bank card number.")}
 ];
 return <details className="vpo-dc-guide">
  <summary><CircleHelp size={17}/><span>{tr("Где найти 16-значный номер DC Next?","Рақами 16-рақамаи DC Next-ро аз куҷо ёбем?","Where is my 16-digit DC Next number?")}</span><ChevronDown size={17} className="vpo-dc-chevron"/></summary>
  <div className="vpo-dc-steps">
   {steps.map((step,i)=><section key={i} className="vpo-dc-step">
    <div className="vpo-dc-step-head"><span>{i+1}</span><strong>{step.title}</strong></div>
    <p>{step.text}</p>
    <img src={dcGuideImages[i]} alt={step.title} loading="lazy" decoding="async" width={i===0?280:i===1?240:300} height={i===0?89:i===1?196:56}/>
   </section>)}
   <p className="vpo-dc-note">{tr("На скриншотах показан пример. Используйте только свой номер DC QR.","Дар тасвирҳо намуна нишон дода шудааст. Танҳо рақами DC QR-и худро истифода баред.","Screenshots are examples. Use only your own DC QR number.")}</p>
  </div>
 </details>;
}

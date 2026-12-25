import { useState } from "react";
import { CircleHelp, ChevronDown, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { dcGuideImages } from "./dcGuideImages";
import { useApp } from "../../context/AppContext";

/** Collapsed by default. Only shown below the DC recipient field. */
export default function DcRecipientGuide(){
 const {language}=useApp();
 const [active,setActive]=useState(0);
 const [zoom,setZoom]=useState(false);
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const steps=[
  {title:tr("Откройте DC Next","DC Next-ро кушоед","Open DC Next"),text:tr("На главном экране нажмите значок QR справа от баланса.","Дар саҳифаи асосӣ нишонаи QR-ро дар тарафи рости бақия пахш кунед.","On the home screen, tap the QR icon to the right of your balance.")},
  {title:tr("Создайте DC QR-код","DC QR-рамз созед","Generate a DC QR code"),text:tr("Выберите «DC QR-код» (не СБП). Сумму оставьте пустой и нажмите «Генерировать QR».","«DC QR-код»-ро интихоб кунед (на СБП). Маблағро холӣ гузоред ва «Генерировать QR»-ро пахш кунед.","Select DC QR code (not SBP). Leave the amount blank and tap Generate QR.")},
  {title:tr("Найдите свой 16-значный номер","Рақами 16-рақамаи худро ёбед","Find your 16-digit number"),text:tr("Под QR-кодом указаны 16 цифр. Введите именно этот номер в поле выше. Не вводите номер обычной банковской карты.","Дар зери QR-рамз 16 рақам нишон дода мешавад. Ҳамин рақамро дар майдони боло ворид кунед. Рақами корти бонкии одиро ворид накунед.","The 16 digits are displayed below the QR code. Enter that number in the field above, not your ordinary bank card number.")}
 ];
 return <details className="vpo-dc-guide">
  <summary><CircleHelp size={17}/><span>{tr("Где найти 16-значный номер DC Next?","Рақами 16-рақамаи DC Next-ро аз куҷо ёбем?","Where is my 16-digit DC Next number?")}</span><ChevronDown size={17} className="vpo-dc-chevron"/></summary>
  <div className="vpo-dc-steps">
   {steps.filter((_,i)=>i===active).map(step=><section key={active} className="vpo-dc-step" style={{animation:"vp-rise .2s ease-out"}}>
    <div className="vpo-dc-step-head"><span>{active+1}</span><strong>{step.title}</strong></div>
    <p>{step.text}</p>
    <button type="button" onClick={()=>setZoom(true)} aria-label={tr("Увеличить","Калон кардан","Zoom")} style={{position:"relative",display:"block",width:"100%",padding:0,border:0,background:"transparent",cursor:"zoom-in"}}>{(active===0?[[9,24]]:active===1?[[15,51],[90,99]]:[[24,71]]).map(([top,bottom],i)=><div key={i} style={{position:"relative",overflow:"hidden",width:"100%",aspectRatio:`1159 / ${2576*(bottom-top)/100}`,background:"#fff"}}><img src={dcGuideImages[active]} alt={i===0?step.title:tr("Генерировать QR","Сохтани QR","Generate QR")} loading="lazy" decoding="async" style={{position:"absolute",width:"100%",maxWidth:"none",height:"auto",maxHeight:"none",left:0,top:`-${top*100/(bottom-top)}%`,border:0,borderRadius:0}}/></div>)}<ZoomIn size={18} style={{position:"absolute",right:8,bottom:8,background:"white",borderRadius:4}}/></button>
   </section>)}
   <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"6px 0"}}><button type="button" disabled={active===0} onClick={()=>setActive(v=>v-1)} style={{display:"flex",alignItems:"center",padding:8,border:"1px solid #cfe0f6",borderRadius:9,background:"#fff",color:"#1765ba",opacity:active===0?.4:1}}><ChevronLeft size={16}/>{tr("Назад","Қафо","Back")}</button><span aria-live="polite" style={{fontSize:12,color:"#1765ba",fontWeight:700}}>{active+1} / 3</span><button type="button" disabled={active===2} onClick={()=>setActive(v=>v+1)} style={{display:"flex",alignItems:"center",padding:8,border:0,borderRadius:9,background:"#1765ba",color:"#fff",opacity:active===2?.4:1}}>{tr("Далее","Баъдӣ","Next")}<ChevronRight size={16}/></button></div>
   {zoom&&<div role="dialog" aria-modal="true" aria-label={steps[active].title} onClick={()=>setZoom(false)} style={{position:"fixed",inset:0,zIndex:9999,background:"#071a32e8",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:16}}><button type="button" autoFocus onKeyDown={e=>{if(e.key==="Escape")setZoom(false)}} onClick={()=>setZoom(false)} style={{color:"white",background:"#1765ba",padding:10,border:0,borderRadius:8,marginBottom:12}}>{tr("Закрыть","Пӯшидан","Close")}</button><img src={dcGuideImages[active]} alt={steps[active].title} style={{maxWidth:"100%",maxHeight:"75vh",objectFit:"contain"}}/></div>}
   <p className="vpo-dc-note">{tr("На скриншотах показан пример. Используйте только свой номер DC QR.","Дар тасвирҳо намуна нишон дода шудааст. Танҳо рақами DC QR-и худро истифода баред.","Screenshots are examples. Use only your own DC QR number.")}</p>
  </div>
 </details>;
}

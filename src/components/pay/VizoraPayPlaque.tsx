import { useEffect, useState } from "react";
import { Link } from "react-router";
import QRCode from "qrcode";
import { Nfc, QrCode, Smartphone, ScanLine } from "lucide-react";
import { useApp } from "../../context/AppContext";

/**
 * A self-contained transparent product mockup — never a flattened illustration
 * with a baked-in room/background. Brand marks are loaded from actual local assets.
 * The on-card QR is an explicitly illustrative QR for /pay, not a cashier's QR.
 */
export default function VizoraPayPlaque(){
 const {language}=useApp();
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const [qr,setQr]=useState("");
 useEffect(()=>{
  let active=true;
  void QRCode.toDataURL("https://vizora.tj/pay",{
   width:256, margin:1, errorCorrectionLevel:"M",
   color:{dark:"#062432",light:"#FFFFFF"}
  }).then(value=>{if(active)setQr(value);}).catch(()=>{});
  return()=>{active=false;};
 },[]);
 return <Link
  to="/pay/order"
  className="group relative mx-auto block w-[192px] shrink-0 select-none outline-offset-4 transition-transform duration-500 ease-out hover:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-emerald-300 sm:w-[226px] md:w-[254px]"
  aria-label={tr("Посмотреть табличку Vizora Pay и оформить заказ","Лавҳаи Vizora Pay ва фармоиш","View the Vizora Pay sign and order")}
  title={tr("Заказать такую NFC-табличку","Фармоиши чунин лавҳаи NFC","Order this NFC sign")}
 >
  <div className="relative isolate overflow-hidden rounded-[23px] border border-white/65 bg-[linear-gradient(152deg,#04283c_1%,#042e40_44%,#03473c_75%,#043e4a_100%)] px-3 pb-4 pt-4 text-white shadow-[0_24px_36px_rgba(0,0,0,.35),inset_0_1px_2px_rgba(255,255,255,.6)] ring-2 ring-cyan-200/20 sm:rounded-[26px] sm:px-4 sm:pt-5">
   <div className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full bg-emerald-300/35 blur-3xl"/>
   <div className="pointer-events-none absolute -bottom-10 -left-24 h-32 w-48 rounded-full bg-emerald-300/25 blur-2xl"/>
   <div className="pointer-events-none absolute inset-[3px] rounded-[19px] border border-white/15 sm:rounded-[22px]"/>
   <div className="relative flex items-center justify-center gap-1.5">
    <img src="/brand/vizora-mark-white.png" alt="" className="h-6 w-6 object-contain sm:h-7 sm:w-7"/>
    <strong className="text-[13px] font-black tracking-tight sm:text-[16px]">VIZORA</strong>
    <span className="rounded-[7px] bg-emerald-400 px-1.5 py-[2px] text-[9px] font-black italic text-[#05352e] sm:text-[11px]">PAY</span>
   </div>
   <h2 className="relative mt-3 text-center text-[18px] font-black leading-[1.08] tracking-[-.03em] sm:mt-4 sm:text-[22px]">
    {tr("Оплачивайте","Пардохт кунед","Pay with")}<br/>
    <span className="text-[#56efc1]">{tr("легко и удобно","осону қулай","ease and comfort")}</span>
   </h2>
   <div className="relative mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:mt-4 sm:gap-2">
    <div className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-emerald-400/45 bg-[#052e39]/80 px-1.5 py-2.5 text-center sm:gap-2 sm:py-3">
     {qr?<img src={qr} className="aspect-square w-[64px] rounded-lg border-2 border-white bg-white p-[3px] sm:w-[82px]" alt={tr("Демонстрационный QR-код Vizora Pay","QR-и намунавии Vizora Pay","Sample Vizora Pay QR")}/>:<QrCode size={56} className="text-white"/>}
     <span className="text-[9px] font-bold leading-tight sm:text-[10px]">{tr("Сканируйте QR","QR-ро скан кунед","Scan QR")}</span>
    </div>
    <span className="rounded-full bg-emerald-300 px-1.5 py-1 text-[9px] font-black text-[#063a30]">{tr("ИЛИ","Ё","OR")}</span>
    <div className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-emerald-400/45 bg-[#052e39]/80 px-1.5 py-2.5 text-center sm:gap-2 sm:py-3">
     <div className="relative flex h-[64px] items-center justify-center sm:h-[82px]"><Smartphone size={46} strokeWidth={1.7} className="text-white sm:!h-14 sm:!w-14"/><Nfc size={23} strokeWidth={2.4} className="absolute -right-2 -top-1 text-emerald-300"/></div>
     <span className="text-[9px] font-bold leading-tight sm:text-[10px]">{tr("Приложите телефон","Телефонро гузоред","Tap your phone")}</span>
    </div>
   </div>
   <div className="relative mt-3 grid grid-cols-2 gap-2 sm:mt-4">
    <div className="flex h-[43px] items-center justify-center overflow-hidden rounded-xl bg-white px-2 shadow-[0_4px_12px_rgba(0,0,0,.15)] sm:h-[51px]"><img className="h-full max-h-[38px] w-full object-contain" src="/banks/dc-bank.svg" alt="DC City Dushanbe"/></div>
    <div className="flex h-[43px] items-center justify-center overflow-hidden rounded-xl bg-white px-2 shadow-[0_4px_12px_rgba(0,0,0,.15)] sm:h-[51px]"><img className="h-full max-h-[38px] w-full object-contain" src="/banks/alif.svg" alt="Alif"/></div>
   </div>
   <div className="relative mt-3 border-t border-emerald-300/40 pt-2.5 text-center">
    <span className="block text-[11px] font-bold leading-tight sm:text-[12px]">{tr("Работает на Vizora Pay","Бо Vizora Pay кор мекунад","Powered by Vizora Pay")}</span>
    <span className="mt-1 flex items-center justify-center gap-1 text-[8px] text-emerald-100/90 sm:text-[9px]"><ScanLine size={12}/>{tr("NFC и цифровые решения для бизнеса","NFC ва роҳҳалҳои рақамӣ","NFC and digital business solutions")}</span>
   </div>
  </div>
  <div className="mx-auto -mt-[1px] h-3 w-[96%] rounded-b-xl border border-t-0 border-white/45 bg-gradient-to-b from-white/45 to-white/5 shadow-[0_10px_20px_rgba(0,0,0,.22)] sm:h-3.5" aria-hidden="true"/>
  <span className="sr-only">{tr("Изображение таблички демонстрационное; QR ведёт на страницу Vizora Pay, не на оплату","QR-и намунавӣ ба саҳифаи Vizora Pay меравад","Demonstration sign; QR opens Vizora Pay, not a payment")}</span>
 </Link>;
}

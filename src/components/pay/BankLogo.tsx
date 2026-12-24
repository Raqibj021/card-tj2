import { useState } from "react";
import { Landmark } from "lucide-react";
import { PAY_BANKS } from "../../lib/payRepository";

/** Bank brand assets: local files first, authentic external assets only as a fallback.
 * Never substitute a generic site favicon or a synthetic lookalike logo.
 */
const images: Record<string,string[]> = {
 dc:["/banks/dc-bank.svg"],
 alif:["/banks/alif.svg"],
 humo:["/banks/humo.png","https://banki.tj/Content/logo/humo.PNG"],
 eskhata:["/banks/eskhata.png","https://banki.tj/Content/logo/eskhatabank.png"],
 amonat:["/banks/amonat.png","https://banki.tj/Content/logo/amonatbank.png"],
 orien:["/banks/orien.png","https://banki.tj/Content/logo/orienbank.png"],
 spitamen:["/banks/spitamen.svg","https://www.spitamenbank.tj/local/templates/sb-main-template/files/brand/logos/horizontal/svg/logo-horizontal-tj.svg"],
 arvand:["/banks/arvand.png","https://banki.tj/Content/logo/arvand.png"],
 ibt:["/banks/ibt.png","https://banki.tj/Content/logo/ibt.png"],
 ssb:["/banks/ssb.png","https://banki.tj/Content/logo/ssb.png"],
 tawhid:["/banks/tawhid.png","https://banki.tj/Content/logo/tawhid.png"],
 commerce:["/banks/commerce.png","https://banki.tj/Content/logo/komersbank.PNG"],
 icb:["/banks/icb.png","https://banki.tj/Content/logo/icb.png"],
 development:["/banks/development.png","https://banki.tj/Content/logo/bank_razvitiya_tj.png"],
 active:["/banks/active.png","https://banki.tj/Content/logo/activbank.png"],
 tejarat:["/banks/tejarat.png"],
 freedom:["/banks/freedom.jpg","/banks/freedom.png"],
 vasl:["/banks/vasl.jpg","/banks/vasl.png"]
};
const labels:Record<string,string>={
 dc:"DC Next",alif:"Alif",humo:"Humo",eskhata:"Эсхата",amonat:"Амонатбанк",orien:"Ориёнбанк",
 spitamen:"Спитамен",arvand:"Арванд",ibt:"IBT",ssb:"Саноатсодиротбонк",tawhid:"Тавхидбанк",
 commerce:"Коммерцбанк",icb:"ICB",development:"Банк развития",active:"Актив Банк",tejarat:"Тиджорат",
 freedom:"Freedom Bank",vasl:"Васл"
};

export default function BankLogo({code,size=40,className=""}:{code:string;size?:number;className?:string}){
 const [attempt,setAttempt]=useState(0);
 const options=images[code]??[];
 const bankName=PAY_BANKS.find(x=>x.code===code)?.name??labels[code]??code;
 const source=options[attempt];
 return <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1 ${className}`} style={{width:size,height:size}} title={bankName}>
  {source?
   <img key={source} src={source} alt={bankName} width={size-8} height={size-8} loading="lazy" decoding="async"
    className="h-full w-full object-contain" onError={()=>setAttempt(i=>i+1)}/>:
   <span className="flex h-full w-full items-center justify-center text-slate-500" aria-label={bankName}><Landmark size={Math.max(14,size*.46)} strokeWidth={1.7}/></span>}
 </span>;
}

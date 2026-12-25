import { useState } from "react";
import { Check } from "lucide-react";
import BankLogo from "./BankLogo";
import { PAY_BANKS } from "../../lib/payRepository";
import "./pay.css";

type Props={live:string[];hidden?:string[];selected?:string[];onToggle?:(code:string)=>void;soonLabel:string;soonText:string;strip?:boolean};

/** Bank tiles. Working banks are lit; the rest are dimmed and answer a tap with a short "coming soon" line. */
export default function BankPicker({live,hidden=[],selected=[],onToggle,soonLabel,soonText,strip=false}:Props){
 const [tapped,setTapped]=useState<{code:string;n:number}|null>(null);
 const lit=PAY_BANKS.filter(b=>live.includes(b.code));
 const dim=PAY_BANKS.filter(b=>!live.includes(b.code)&&!hidden.includes(b.code));
 const soon=tapped?dim.find(b=>b.code===tapped.code):null;
 const tap=(code:string)=>{setTapped(t=>({code,n:(t?.n??0)+1}));if(live.includes(code))onToggle?.(code);};
 const logo=(code:string,on:boolean)=><span key={tapped?.code===code?tapped.n:0} className={`vp-tile-logo ${tapped?.code===code?(on?"vp-flash":"vp-nudge"):""}`}><BankLogo code={code} size={on?52:40}/></span>;
 return <div className="vp-picker">
  <div className="vp-live">{lit.map(b=>{const picked=selected.includes(b.code);return <button type="button" key={b.code} aria-pressed={onToggle?picked:undefined} onClick={()=>tap(b.code)} className={`vp-tile is-live ${picked?"is-picked":""}`}>
   {logo(b.code,true)}<b>{b.name}</b>{picked&&<i aria-hidden="true"><Check size={13} strokeWidth={3}/></i>}
  </button>;})}</div>
  {dim.length>0&&<><p className="vp-soon-label">{soonLabel}</p>
  <div className={strip?"vp-dim vp-strip":"vp-dim"}>{dim.map(b=><button type="button" key={b.code} aria-label={`${b.name}. ${soonLabel}`} onClick={()=>tap(b.code)} className="vp-tile is-soon">{logo(b.code,false)}<b>{b.name}</b></button>)}</div>
  <p role="status" className="vp-soon">{soon&&<span key={tapped!.n}><b>{soon.name}</b> {soonText}{lit.length>0&&`: ${lit.map(b=>b.name).join(", ")}`}.</span>}</p></>}
 </div>;
}

import { useCallback, useEffect, useState } from "react";
import { BarChart3, ChevronDown, RefreshCw } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { PAY_BANKS } from "../../lib/payRepository";
import { getShopStats, saveShopConfirmedCount, type ShopStats } from "../../lib/payShopAnalytics";
import "./shop-pay-analytics.css";

export default function ShopPayAnalytics({merchantId,admin=false}:{merchantId:string;admin?:boolean}){
 const {language}=useApp();
 const tr=(ru:string,tj:string,en:string)=>language==="ru"?ru:language==="tj"?tj:en;
 const [period,setPeriod]=useState(1);
 const [data,setData]=useState<ShopStats|null>(null);
 const [error,setError]=useState(false),[refresh,setRefresh]=useState(0);
 const [day,setDay]=useState(""),[draft,setDraft]=useState<string|null>(null);
 const [saving,setSaving]=useState(false),[saveError,setSaveError]=useState(false);
 const reload=useCallback(()=>setRefresh(n=>n+1),[]);
 useEffect(()=>{
  let active=true,sequence=0;
  setData(null);setError(false);setDraft(null);setDay("");setSaveError(false);
  async function load(){
   const request=++sequence;
   try{const result=await getShopStats(merchantId,period,admin);if(active&&request===sequence){setData(result);setError(false);}}
   catch{if(active&&request===sequence)setError(true);}
  }
  void load();
  const timer=window.setInterval(()=>{if(!document.hidden)void load();},30000);
  return()=>{active=false;window.clearInterval(timer);};
 },[merchantId,period,admin,refresh]);
 const rows=data?.days??[];
 const visits=rows.reduce((n,r)=>n+r.visits,0),intents=rows.reduce((n,r)=>n+r.intents,0);
 const reconciled=rows.filter(r=>r.confirmed!==null),confirmed=reconciled.reduce((n,r)=>n+(r.confirmed??0),0);
 const conversion=visits?Math.round(100*intents/visits):null;
 const selected=rows.find(r=>r.day===day)??rows[0];
 const value=draft??(selected?.confirmed==null?"":String(selected.confirmed));
 const max=Math.max(1,...rows.map(r=>r.visits));
 const formatDay=(s:string)=>s.slice(8,10)+"."+s.slice(5,7);
 async function save(clear=false){
  if(!selected||saving)return;
  const n=clear?null:Number(value);
  if(!clear&&(!/^\d+$/.test(value)||n===null||n>100000)){setSaveError(true);return;}
  setSaving(true);setSaveError(false);
  try{await saveShopConfirmedCount(merchantId,selected.day,n);setDraft(null);reload();}
  catch{setSaveError(true);}finally{setSaving(false);}
 }
 return <section className="shop-pay-analytics">
  <div className="spa-header"><h2><BarChart3 size={17}/>{tr("Воронка оплат","Омори пардохтҳо","Payment funnel")}</h2><button type="button" onClick={reload} aria-label={tr("Обновить статистику","Навсозӣ","Refresh statistics")}><RefreshCw size={15}/></button></div>
  <div className="spa-period" role="group" aria-label={tr("Период","Давра","Period")}>{[[1,tr("Сегодня","Имрӯз","Today")],[7,tr("7 дней","7 рӯз","7 days")],[30,tr("30 дней","30 рӯз","30 days")]].map(([n,label])=><button type="button" key={n} aria-pressed={period===n} onClick={()=>setPeriod(Number(n))}>{label}</button>)}</div>
  {error&&<p role="alert" className="spa-note">{tr("Не удалось обновить статистику. Попробуйте ещё раз.","Омор нав нашуд. Аз нав кӯшиш кунед.","Could not refresh statistics. Try again.")}</p>}
  {!data&&!error&&<p className="spa-note" role="status">{tr("Загрузка статистики…","Боркунии омор…","Loading statistics…")}</p>}
  {data&&<>
   <div className="spa-metrics">
    <div><span>{tr("Открытия","Кушоданҳо","Visits")}</span><strong>{visits}</strong></div>
    <div><span>{tr("К оплате","Ба пардохт","Bank actions")}</span><div className="spa-value"><strong>{intents}</strong>{conversion!==null&&<small>{conversion}%</small>}</div></div>
    <div><span>{tr("Сверено","Санҷида","Verified")}</span><div className="spa-value"><strong>{reconciled.length?confirmed:"—"}</strong>{reconciled.length>0&&reconciled.length<rows.length&&<small>{reconciled.length}/{rows.length} {tr("дн.","рӯз","days")}</small>}</div></div>
   </div>
   <p className="spa-short-note">{tr("Переход в банк — не оплата. Сверка вручную.","Гузариш ба бонк — на пардохт. Санҷиш дастӣ.","Bank action ≠ payment. Manual verification.")}</p>
   <details className="spa-details"><summary><span>{tr("По дням и банкам","Аз рӯи рӯз ва бонк","By day and bank")}</span><ChevronDown size={15}/></summary>
   <div className="spa-table-wrap"><table><thead><tr><th>{tr("День","Рӯз","Day")}</th><th>{tr("Открытия","Кушодан","Visits")}</th><th>{tr("К оплате","Ба пардохт","Actions")}</th><th>{tr("Сверено","Санҷиш","Verified")}</th></tr></thead><tbody>{rows.map(r=><tr key={r.day}><td>{formatDay(r.day)}{r.day===data.today&&<span className="spa-current" aria-label={tr("Сегодня","Имрӯз","Today")}/>}</td><td><span className="spa-count">{r.visits}</span><span className="spa-bar" aria-hidden="true"><i style={{width:100*r.visits/max+"%"}}/></span></td><td>{r.intents}</td><td>{r.confirmed??"—"}</td></tr>)}</tbody></table></div>
   {data.banks.length>0&&<div className="spa-banks">{data.banks.map(b=><div key={b.bank}><span>{PAY_BANKS.find(bank=>bank.code===b.bank)?.name??b.bank}</span><b>{b.n}</b></div>)}</div>}
   <p className="spa-note">{tr("Переходы и копирования реквизитов учитываются с 29.12.2026 (время Душанбе). Банки не подтверждают оплату. «—» — не сверено.","Гузаришҳо ва нусхабардорӣ аз 29.12.2026 (вақти Душанбе). Бонкҳо пардохтро тасдиқ намекунанд. «—» — санҷида нашудааст.","Bank redirects and copied details tracked since 29 Dec 2026 (Dushanbe time). Banks do not confirm payments. “—” means not reconciled.")}</p>
   {!admin&&selected&&<details className="spa-reconcile"><summary>{tr("Сверить оплаты по выписке банка","Санҷиши пардохтҳо аз рӯи ҳисоботи бонк","Reconcile payments against bank statement")}</summary><p className="spa-note">{tr("Укажите только число фактических оплат через Vizora Pay, которые вы смогли проверить за выбранный день.","Танҳо шумораи пардохтҳои воқеии тавассути Vizora Pay-ро, ки санҷидед, ворид кунед.","Enter only completed Vizora Pay transfers you verified for the selected day.")}</p><div className="spa-form"><label>{tr("Дата","Сана","Date")}<select value={selected.day} onChange={e=>{setDay(e.target.value);setDraft(null);setSaveError(false);}} disabled={saving}>{rows.map(r=><option key={r.day} value={r.day}>{formatDay(r.day)}</option>)}</select></label><label>{tr("Количество","Шумора","Count")}<input type="number" inputMode="numeric" min={0} max={100000} step={1} value={value} onChange={e=>setDraft(e.target.value)} disabled={saving} placeholder="—"/></label><button type="button" disabled={saving||!value} onClick={()=>void save()}>{tr("Сохранить","Сабт","Save")}</button></div>{selected.confirmed!==null&&<button type="button" className="spa-clear" disabled={saving} onClick={()=>void save(true)}>{tr("Снять отметку","Бекор кардани санҷиш","Clear reconciliation")}</button>}{saveError&&<p role="alert" className="spa-note">{tr("Не удалось сохранить. Укажите целое число от 0 до 100 000.","Сабт нашуд. Адади бутун аз 0 то 100 000 ворид кунед.","Could not save. Enter a whole number from 0 to 100,000.")}</p>}</details>}
   </details>
  </>}
 </section>;
}

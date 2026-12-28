import { useEffect,useState } from "react";
import { adminPayFunnel,adminPayLeads,type PayLead } from "../../lib/payFunnel";
import type { PayOwnerProfile } from "../../lib/payRepository";
const stages=[["visit","Посетили Vizora Pay"],["started","Открыли заказ"],["product","Выбрали табличку"],["banks","Заполнили реквизиты"],["contact","Заполнили контакты"],["account","Вошли в аккаунт"],["pay","Создали заявку"],["receipt","Отправили чек"],["active","Оплата подтверждена"]] as const;
export default function PayFunnelPanel({owners}:{owners:PayOwnerProfile[]}){
 const [days,setDays]=useState(7),[data,setData]=useState<Awaited<ReturnType<typeof adminPayFunnel>>|null>(null),[leads,setLeads]=useState<PayLead[]>([]),[error,setError]=useState(false);
 useEffect(()=>{let active=true;setError(false);void Promise.all([adminPayFunnel(days),adminPayLeads()]).then(([d,l])=>{if(active){setData(d);setLeads(l);}}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[days]);
 const base=Math.max(1,data?.counts.visit??0);
 return <section className="apay-funnel"><header className="apay-funnel-head"><div><h2>Воронка Vizora Pay</h2><p>Уникальные сессии с момента запуска аналитики. Чеки и оплаты сверяются с заявками.</p></div><div>{[7,30].map(d=><button key={d} type="button" aria-pressed={days===d} onClick={()=>setDays(d)}>{d} дн.</button>)}</div></header>
 {error?<p role="alert">Не удалось загрузить аналитику.</p>:!data?<p aria-busy="true">Загрузка…</p>:<><ol className="apay-funnel-bars">{stages.map(([id,label],i)=>{const n=data.counts[id]??0,prev=i?data.counts[stages[i-1][0]]??0:0;return <li key={id}><span>{label}</span><div><i style={{width:Math.min(100,n/base*100)+"%"}}/></div><strong>{n}</strong><small>{i&&prev?Math.round(n/prev*100)+"%":"—"}</small></li>;})}</ol>{data.sources.length>0&&<p>Источники: {data.sources.map(s=>s.source+" · "+s.n).join(" / ")}</p>}</>}
 <h3>Сохранённые черновики и неоплаченные заявки</h3><p>Только авторизованные клиенты. Напоминания отправляются при согласии, через 1, 24 и 72 часа; после чека прекращаются.</p>
 {leads.length===0?<p>Нет незавершённых заказов с сохранённым черновиком.</p>:leads.map(l=>{const owner=owners.find(o=>o.id===l.owner_id);return <article key={l.id}><strong>{l.business||owner?.full_name||"Клиент"}</strong><small>{owner?.full_name} · {new Date(l.updated_at).toLocaleString("ru-RU")}</small><span>{l.order_id?"Не оплачено":"Черновик"} · {l.consent?"Напоминания: "+l.reminders_sent+"/3":"Без напоминаний"}</span></article>;})}
 </section>;
}

import BankLogo from "../components/pay/BankLogo";
import SignLinkCard from "../components/pay/SignLinkCard";
import MerchantLogoPicker from "../components/pay/MerchantLogoPicker";
import VizoraPayBrand from "../components/VizoraPayBrand";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import QRCode from "qrcode";
import { useApp } from "../context/AppContext";
import { payRepository as api, PAY_BANKS, registerUrl, type Merchant, type Branch, type Register, type Wallet, type PayOrder, type PayEvent } from "../lib/payRepository";
import { ArrowLeft, Building2, WalletCards, Plus, Store, ShieldCheck, History, ShoppingBag, RefreshCw, Trash2, ChevronDown, ExternalLink } from "lucide-react";

import "../components/pay/pay-dashboard.css";

const field="vpd-field w-full rounded-xl border border-slate-400/30 p-3 outline-none focus:border-emerald-500";
const action="rounded-xl bg-emerald-600 px-4 py-2.5 text-white disabled:opacity-50";
const statusNames:Record<string,[string,string,string]>={new:["Новый","Нав","New"],pending:["Не активировано","Ҳанӯз фаъол нест","Not active"],active:["Работает","Фаъол","Active"],blocked:["Заблокировано","Баста шуд","Blocked"],processing:["В работе","Дар кор","In progress"],completed:["Выполнен","Иҷро шуд","Completed"],cancelled:["Отменён","Бекор шуд","Cancelled"]};
const secondary="rounded-xl border border-slate-400/30 px-3 py-2.5";
export default function VizoraPayDashboard(){
 const {language}=useApp();
 const navigate=useNavigate();
 const [merchants,setMerchants]=useState<Merchant[]>([]),[branches,setBranches]=useState<Branch[]>([]);
 const [registers,setRegisters]=useState<Register[]>([]),[wallets,setWallets]=useState<Wallet[]>([]);
 const [orders,setOrders]=useState<PayOrder[]>([]),[events,setEvents]=useState<PayEvent[]>([]);
 const [merchantLogo,setMerchantLogo]=useState<string|null>(null),[logoLoading,setLogoLoading]=useState(false);
 const [merchantId,setMerchantId]=useState(""),[registerId,setRegisterId]=useState("");
 const [branchName,setBranchName]=useState(""),[branchAddress,setBranchAddress]=useState("");
 const [bank,setBank]=useState("dc"),[recipient,setRecipient]=useState(""),[qr,setQr]=useState("");
 const [enabledBankCodes,setEnabledBankCodes]=useState<string[]|null>(null);
 const [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [activeTab,setActiveTab]=useState<"registers"|"branches"|"orders"|"history">("registers");
 const ru=language==="ru",tj=language==="tj";
 const tr=(r:string,t:string,e:string)=>ru?r:tj?t:e;
 const named=(map:Record<string,[string,string,string]>,key:string)=>map[key]?tr(...map[key]):key;
 const load=useCallback(async()=>{
  const [m,b,r,w,o,h,settings]=await Promise.all([api.merchants(),api.branches(),api.registers(),api.wallets(),api.orders(),api.events(),api.bankSettings()]);
  const enabled=settings.filter(item=>item.enabled).map(item=>item.code);
  setEnabledBankCodes(enabled);
  setBank(old=>enabled.includes(old)?old:enabled[0]??"");
  setMerchants(m);setBranches(b);setRegisters(r);setWallets(w);setOrders(o);setEvents(h);
  setMerchantId(old=>m.some(x=>x.id===old)?old:m[0]?.id??"");
  setRegisterId(old=>r.some(x=>x.id===old)?old:r[0]?.id??"");
 },[]);
 useEffect(()=>{void load().catch(e=>setMessage(String(e.message??e)));},[load]);
 const run=async(work:()=>Promise<unknown>,success:string)=>{
  setBusy(true);setMessage("");
  try{await work();await load();setMessage(success);}catch(e){setMessage((e as {message?:string})?.message??String(e));}finally{setBusy(false);}
 };
 const merchant=merchants.find(x=>x.id===merchantId);
 useEffect(()=>{let active=true;setMerchantLogo(null);setLogoLoading(!!merchantId);if(merchantId)void api.getMerchantLogo(merchantId).then(v=>{if(active)setMerchantLogo(v);}).catch(()=>{}).finally(()=>{if(active)setLogoLoading(false);});return()=>{active=false;};},[merchantId]);
 const merchantBranches=branches.filter(x=>x.merchant_id===merchantId);
 const merchantRegisters=registers.filter(x=>x.merchant_id===merchantId);
 const selectedRegister=merchantRegisters.find(x=>x.id===registerId)??merchantRegisters[0];
 const canDeleteShop=merchant?.status==="pending"&&merchantRegisters.every(r=>r.status==="pending")&&orders.filter(o=>o.merchant_id===merchantId).every(o=>["new","cancelled"].includes(o.status)&&["awaiting","rejected"].includes(o.payment_status)&&!o.receipt_path);
 const enabledBanks=PAY_BANKS.filter(b=>enabledBankCodes?.includes(b.code));
 const currentWallets=wallets.filter(x=>x.register_id===selectedRegister?.id).sort((a,b)=>a.sort_order-b.sort_order);
 const pendingBanks=orders.filter(o=>o.register_id===selectedRegister?.id&&o.kind==="bank"&&o.status==="new");
 const publicUrl=selectedRegister?registerUrl(selectedRegister.slug):"";
 useEffect(()=>{let alive=true;setQr("");if(!publicUrl){return;}void QRCode.toDataURL(publicUrl,{width:1200,margin:2,errorCorrectionLevel:"H"}).then(v=>{if(alive)setQr(v);}).catch(()=>setQr(""));return()=>{alive=false;};},[publicUrl]);
 const switchRegister=(id:string)=>{setRegisterId(id);};
 const saveSettings=async()=>{
  if(!selectedRegister)return;
  const card=document.querySelector<HTMLInputElement>("#pay-card-url")?.value.trim()??"";
  const reviews=document.querySelector<HTMLInputElement>("#pay-reviews-url")?.value.trim()??"";
  const enabledCard=document.querySelector<HTMLInputElement>("#pay-card-toggle")?.checked??false;
  const enabledReviews=document.querySelector<HTMLInputElement>("#pay-reviews-toggle")?.checked??false;
  const payment=document.querySelector<HTMLInputElement>("#pay-payment-toggle")?.checked??false;
  if(enabledCard&&!/^https:\/\//.test(card))throw new Error("Укажите безопасную HTTPS-ссылку визитки");
  if(enabledReviews&&!/^https:\/\//.test(reviews))throw new Error("Укажите безопасную HTTPS-ссылку отзывов");
  await api.updateRegister(selectedRegister.id,{enable_payment:payment,enable_card:enabledCard,enable_reviews:enabledReviews,card_url:card,reviews_url:reviews});
 };
 return <main className="vpd mx-auto max-w-6xl space-y-3">
  <section className="vpd-hero rounded-[24px] p-4 text-white sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><div className="vpd-brand-row"><Link to="/pay" className="vp-home-brand" aria-label="Vizora Pay"><VizoraPayBrand/></Link><Link to="/pay" className="vpd-back"><ArrowLeft size={16}/>{tr("Назад","Бозгашт","Back")}</Link></div><h1 className="mt-1 text-2xl font-bold">{tr("Мои таблички","Лавҳаҳои ман","My signs")}</h1><p className="mt-1 text-xs text-slate-300 sm:text-sm">{tr("Реквизиты и QR-коды ваших табличек","Реквизитҳо ва QR-рамзҳои лавҳаҳо","Your sign details and QR codes")}</p></div><div className="flex gap-2"><button onClick={()=>void load().catch(e=>setMessage(String(e)))} className="rounded-xl bg-white/10 p-3" aria-label="Обновить"><RefreshCw size={19}/></button><Link to="/pay/order" className="vpd-primary rounded-xl px-3 py-2.5 text-sm font-semibold">{tr("Заказать табличку","Фармоиши лавҳа","Order a sign")}</Link></div></div>
  </section>
  <nav aria-label={tr("Разделы Vizora Pay","Бахшҳои Vizora Pay","Vizora Pay sections")} className="vpd-tabs grid grid-cols-4 gap-1.5 rounded-2xl p-1.5 sm:gap-3 sm:p-2">{([{id:"registers",icon:WalletCards,ru:"Таблички",tj:"Лавҳаҳо",en:"Signs",count:merchantRegisters.length},{id:"branches",icon:Store,ru:"Филиалы",tj:"Филиалҳо",en:"Branches",count:merchantBranches.length},{id:"orders",icon:ShoppingBag,ru:"Заявки",tj:"Дархостҳо",en:"Orders",count:orders.length},{id:"history",icon:History,ru:"История",tj:"Таърих",en:"History",count:0}] as const).map(tab=>{const Icon=tab.icon;return <button type="button" key={tab.id} aria-current={activeTab===tab.id?"page":undefined} onClick={()=>tab.id==="orders"?navigate("/pay/orders"):setActiveTab(tab.id)} className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${activeTab===tab.id?"vpd-tab-active text-white shadow-md":"opacity-70 hover:bg-slate-500/10 hover:opacity-100"}`}><Icon size={17}/><span>{tab[language]}</span>{tab.count>0&&<small className={activeTab===tab.id?"text-white/80":"opacity-60"}>{tab.count}</small>}</button>})}</nav>
  {merchants.length===0&&<section className="rounded-xl border border-emerald-500/25 p-4 text-sm"><b>{tr("У вас пока нет табличек","Шумо ҳоло лавҳа надоред","You have no signs yet")}</b><p className="mt-1">{tr("Закажите табличку: все данные будут созданы автоматически после оформления.","Лавҳа фармоиш диҳед: маълумот худкор эҷод мешавад.","Order a sign: all details will be created automatically.")}</p><Link to="/pay/order" className="mt-3 inline-block text-emerald-500 font-semibold">{tr("Заказать табличку","Фармоиши лавҳа","Order a sign")}</Link></section>}
  {merchant?.status==="pending"&&<section className="vpd-notice rounded-xl p-3 text-sm">{tr("Для активации таблички оплатите заказ и отправьте чек.","Барои фаъолсозии лавҳа фармоишро пардохт кунед ва расидро фиристед.","Pay for your order and send the receipt to activate the sign.")} <Link to="/pay/orders" className="underline">{tr("Мои заявки","Дархостҳои ман","My orders")}</Link></section>}
  {message&&<p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">{message}</p>}
  {merchants.length>0&&(activeTab==="registers"||activeTab==="branches")&&<section className={`grid gap-3 ${activeTab==="branches"?"md:grid-cols-2":"md:grid-cols-1"}`}>
   <article className="vpd-panel vpd-shop-panel rounded-2xl p-4 space-y-2"><h2 className="flex items-center gap-2 text-sm font-semibold"><Building2 size={18}/> {tr("Торговая точка","Нуқтаи савдо","Merchant")}</h2>
    <div className="vpd-shop-select"><select aria-label={tr("Торговая точка","Нуқтаи савдо","Merchant")} className={field} disabled={busy} value={merchantId} onChange={e=>{setMerchantId(e.target.value);setRegisterId(registers.find(x=>x.merchant_id===e.target.value)?.id??"");}}><option value="">{tr("Выберите торговую точку","Нуқтаи савдоро интихоб кунед","Choose a shop")}</option>{merchants.map(m=><option key={m.id} value={m.id}>{m.name} · {named(statusNames,m.status)}</option>)}</select>{canDeleteShop&&merchant&&<button type="button" className="vpd-trash" aria-label={tr("Удалить торговую точку","Нест кардани нуқтаи савдо","Delete shop")} disabled={busy} onClick={()=>{if(window.confirm(tr(`Удалить «${merchant.name}» и неоплаченные заявки без чека?`,`«${merchant.name}» ва дархостҳои бепардохту берасидро нест мекунед?`,`Delete “${merchant.name}” and unpaid orders without receipts?`)))void run(()=>api.deleteUnusedMerchant(merchant.id),tr("Торговая точка удалена","Нуқтаи савдо нест шуд","Shop removed"));}}><Trash2 size={19}/></button>}</div>
    {merchant&&activeTab==="registers"&&<MerchantLogoPicker key={merchant.id} value={merchantLogo} disabled={busy||logoLoading||merchant.status==="blocked"} onChange={async logo=>{setBusy(true);try{await api.setMerchantLogo(merchant.id,logo);setMerchantLogo(logo);setMessage(tr("Логотип сохранён","Логотип ҳифз шуд","Logo saved"));}finally{setBusy(false);}}}/>}
   </article>
   {activeTab==="branches"&&<article className="vpd-panel rounded-2xl p-4 space-y-3"><h2 className="flex gap-2 font-semibold"><Store size={18}/> {tr("Филиалы","Филиалҳо","Branches")}</h2>
    <div className="flex flex-col gap-2"><input value={branchName} onChange={e=>setBranchName(e.target.value)} maxLength={100} className={field} placeholder={tr("Название филиала","Номи филиал","Branch name")}/><input value={branchAddress} onChange={e=>setBranchAddress(e.target.value)} maxLength={200} className={field} placeholder={tr("Адрес (необязательно)","Суроға","Address (optional)")}/><button className={action} disabled={busy||!merchant||!branchName.trim()} onClick={()=>void run(async()=>{await api.createBranch(merchantId,branchName.trim(),branchAddress.trim());setBranchName("");setBranchAddress("");},tr("Филиал добавлен","Филиал илова шуд","Branch added"))}>{tr("Добавить филиал","Иловаи филиал","Add branch")}</button></div>
    {merchantBranches.map(b=><div className="flex items-center justify-between gap-3 text-sm" key={b.id}><span>{b.name} {b.address&&"· "+b.address}</span><span className="flex gap-3"><button className="text-blue-500" onClick={()=>{const value=window.prompt(tr("Название филиала","Номи филиал","Branch name"),b.name);if(value!==null&&value.trim())void run(()=>api.updateBranch(b.id,value.trim(),b.address),tr("Сохранено","Ҳифз шуд","Saved"));}}>{tr("Изменить","Тағйир","Edit")}</button><button onClick={()=>{if(window.confirm(tr("Удалить филиал? Его кассы останутся без филиала.","Филиалро нест мекунед? Хазинаҳо мемонанд.","Delete the branch? Its registers will stay.")))void run(()=>api.deleteBranch(b.id),"Удалено");}} className="text-rose-500">{tr("Удалить","Нест кардан","Delete")}</button></span></div>)}
   </article>}
  </section>}
  {activeTab==="registers"&&merchant&&<section className="vpd-panel vpd-register-panel rounded-2xl p-4 space-y-3 sm:p-5">
    <h2 className="flex items-center gap-2 text-lg font-bold"><WalletCards size={20}/> {tr("Ваши таблички","Лавҳаҳои шумо","Your signs")}</h2>
    {!merchantRegisters.length&&<Link to="/pay/order" className="text-emerald-600 font-semibold">{tr("Заказать табличку","Фармоиши лавҳа","Order a sign")}</Link>}
    <div className="flex flex-wrap gap-2">{merchantRegisters.map(r=><button key={r.id} onClick={()=>switchRegister(r.id)} className={r.id===selectedRegister?.id?action:secondary}>{r.label} · {named(statusNames,r.status)}</button>)}</div>
    {selectedRegister&&<><div className="vpd-register-tools flex flex-wrap items-center gap-3"><span className="text-sm opacity-70">{tr("Касса","Хазина","Register")}: <b>{selectedRegister.label}</b></span><button className="text-sm text-blue-500 underline" onClick={()=>{const next=window.prompt(tr("Название кассы","Номи хазина","Register name"),selectedRegister.label);if(next!==null&&next.trim())void run(()=>api.updateRegister(selectedRegister.id,{label:next.trim()}),tr("Касса обновлена","Хазина тағйир ёфт","Register updated"));}}>{tr("Переименовать","Иваз кардан","Rename")}</button><button className="text-sm text-rose-500 underline" onClick={()=>{if(window.confirm(tr("Удалить кассу и её кошельки?","Хазинаро нест кунед?","Delete register and wallets?")))void run(()=>api.deleteRegister(selectedRegister.id),tr("Касса удалена","Нест шуд","Register deleted"));}}>{tr("Удалить кассу","Нест кардани хазина","Delete register")}</button></div><SignLinkCard key={publicUrl} url={publicUrl} qr={qr} fileName={`vizora-pay-${merchant.name}-${selectedRegister.label}`} banks={currentWallets.filter(w=>enabledBankCodes?.includes(w.bank_code)).map(w=>w.bank_code)} payment={selectedRegister.enable_payment} services={[selectedRegister.enable_card&&selectedRegister.card_url?tr("визитка","визитка","card"):"",selectedRegister.enable_reviews&&selectedRegister.reviews_url?tr("отзывы","шарҳҳо","reviews"):""].filter(Boolean)} live={selectedRegister.status==="active"&&merchant.status==="active"}/><div className="vpd-settings">
     <details key={selectedRegister.id} className="vpd-detail"><summary><WalletCards size={19}/><span>{tr("Банки и реквизиты","Бонкҳо ва реквизитҳо","Banks and payment details")}</span><span className="vpd-bank-mini">{currentWallets.map(w=><BankLogo key={w.id} code={w.bank_code} size={26}/>)}</span><ChevronDown size={17}/></summary><div className="vpd-detail-body space-y-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
       <select className={field} value={bank} onChange={e=>setBank(e.target.value)}>{enabledBanks.map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select>
       <input className={field} maxLength={80} inputMode={bank==="dc"||bank==="alif"?"numeric":"text"} placeholder={bank==="dc"?tr("16 цифр DC Next","16 рақами DC Next","16 DC Next digits"):bank==="alif"?tr("Телефон Alif, 9 цифр","Телефони Alif, 9 рақам","Alif phone, 9 digits"):tr("Номер получателя","Рақами қабулкунанда","Recipient")} value={recipient} onChange={e=>setRecipient(e.target.value)}/>
       <button disabled={busy||!recipient.trim()||!bank||!enabledBankCodes?.includes(bank)||currentWallets.some(w=>w.bank_code===bank)||pendingBanks.some(o=>o.bank_codes.includes(bank))||selectedRegister.status==="blocked"} className={action} onClick={()=>void run(async()=>{if(selectedRegister.status==="active"){const id=await api.requestBank(selectedRegister.id,bank,recipient.trim());setRecipient("");navigate("/pay/orders?order="+encodeURIComponent(id));}else{await api.saveWallet(selectedRegister.id,bank,recipient.trim(),currentWallets.length);setRecipient("");}},tr("Заявка сохранена","Дархост ҳифз шуд","Request saved"))}><Plus size={18}/>{selectedRegister.status==="active"?"30 "+tr("с.","с.","TJS"):tr("Добавить","Илова","Add")}</button>
      </div>
      {selectedRegister.status==="active"&&<p className="text-xs opacity-80">{tr("Дополнительный банк — 30 сомони. Подключим после оплаты и проверки чека. Действующие банки продолжат работать.","Бонки иловагӣ — 30 сомонӣ. Пас аз пардохт ва санҷиши расид фаъол мешавад. Бонкҳои фаъол кор мекунанд.","An additional bank costs 30 TJS. It is enabled after receipt approval. Existing banks remain live.")}</p>}
      {pendingBanks.map(o=><Link className="vpd-demo" key={o.id} to={"/pay/orders?order="+encodeURIComponent(o.id)}><BankLogo code={o.bank_codes[0]} size={25}/>{tr("Заявка на подключение","Дархости пайвастшавӣ","Connection request")} · 30 {tr("с.","с.","TJS")}</Link>)}
      <p className="text-xs opacity-70">{tr("Для банков без проверенной прямой ссылки номер копируется покупателем вручную.","Барои бонкҳои бе пайванди санҷидашуда рақам нусхабардорӣ мешавад.","For banks without a tested link, customers copy the recipient manually.")}</p>
      {currentWallets.map(w=><div key={w.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-400/20 p-3 text-sm">
       <span className="flex items-center gap-2"><BankLogo code={w.bank_code} size={33}/><span><b>{PAY_BANKS.find(b=>b.code===w.bank_code)?.name??w.bank_code}</b><small className="block font-mono opacity-70">{w.recipient}</small></span></span><div className="flex gap-2"><button className="text-blue-500" onClick={()=>{const value=window.prompt(selectedRegister.status==="active"?tr("Новый номер. После изменения табличка не будет работать, пока администратор не проверит номер.","Рақами нав. То санҷиши маъмур лавҳа кор намекунад.","New number. The sign stops working until an administrator checks it."):tr("Новый номер получателя","Рақами нави қабулкунанда","New recipient number"),w.recipient);if(value!==null&&value.trim()!==w.recipient)void run(()=>api.saveWallet(w.register_id,w.bank_code,value.trim(),w.sort_order,w.id),"Реквизиты обновлены. Нужна повторная проверка.");}}>{tr("Изменить","Тағйир","Edit")}</button><button className="text-rose-500" onClick={()=>{if(window.confirm("Удалить кошелёк?"))void run(()=>api.deleteWallet(w.id),"Удалено");}}>{tr("Удалить","Нест","Delete")}</button></div>
      </div>)}
     </div></details>
      <details className="vpd-detail vpd-preview"><summary className="cursor-pointer font-semibold">{tr("Предпросмотр реквизитов","Пешнамоиши реквизитҳо","Preview payment details")}</summary><div className="mt-3 space-y-2 text-sm"><strong>{merchant?.name} · {selectedRegister.label}</strong>{currentWallets.map(w=><p key={w.id} className="rounded-xl border border-slate-400/20 p-2">{PAY_BANKS.find(x=>x.code===w.bank_code)?.name??w.bank_code} · {w.recipient}</p>)}<p className="text-xs opacity-70">{tr("Режим проверки только показывает данные. Банковское приложение не открывается.","Пешнамоиш танҳо маълумотро нишон медиҳад.","Preview displays details only and does not open banking apps.")}</p></div></details>
      <details key={`services-${selectedRegister.id}`} className="vpd-detail vpd-services"><summary><Store size={19}/><span>{tr("Дополнительные услуги","Хизматҳои иловагӣ","Additional services")}</span><ChevronDown size={17}/></summary>
      <div key={`${selectedRegister.id}-${selectedRegister.enable_payment}-${selectedRegister.enable_card}-${selectedRegister.enable_reviews}-${selectedRegister.card_url}-${selectedRegister.reviews_url}`} className="vpd-detail-body space-y-3">
       <label className="flex gap-3"><input id="pay-payment-toggle" type="checkbox" defaultChecked={selectedRegister.enable_payment}/>{tr("Оплата","Пардохт","Payment")}</label>
       <label className="flex gap-3"><input id="pay-card-toggle" type="checkbox" defaultChecked={selectedRegister.enable_card}/>{tr("Электронная визитка","Визиткаи электронӣ","Digital business card")}</label>
       <input id="pay-card-url" className={field} type="url" defaultValue={selectedRegister.card_url} placeholder="https://vizora.tj/..."/>
       <label className="flex gap-3"><input id="pay-reviews-toggle" type="checkbox" defaultChecked={selectedRegister.enable_reviews}/>{tr("Отзывы Google","Шарҳҳои Google","Google reviews")}</label>
       <input id="pay-reviews-url" className={field} type="url" defaultValue={selectedRegister.reviews_url} placeholder="https://search.google.com/local/writereview?placeid=..."/>
       <button className={action} disabled={busy} onClick={()=>{if(selectedRegister.status==="active"&&!window.confirm(tr("После сохранения табличка не будет работать, пока администратор не проверит изменения. Сохранить?","Баъди ҳифз то санҷиши маъмур лавҳа кор намекунад. Ҳифз кунем?","The sign stops working until an administrator checks the changes. Save?")))return;void run(saveSettings,tr("Настройки сохранены","Танзимот ҳифз шуд","Settings saved"));}}>{tr("Сохранить настройки","Ҳифз кардан","Save settings")}</button>
      </div></details>
     <Link className="vpd-demo" to={`/pay/m/${selectedRegister.slug}?view=1`} target="_blank" rel="noreferrer"><ExternalLink size={16}/>{tr("Страница покупателя","Саҳифаи харидор","Buyer page")}</Link>
    </div></>}
   </section>}
  {activeTab==="history"&&<section className="grid gap-3">
   {<article className="vpd-panel rounded-2xl p-4"><h2 className="font-bold flex gap-2 mb-3"><History/> {tr("История изменений","Таърихи тағйирот","Change history")}</h2>{events.filter(e=>!merchantId||e.merchant_id===merchantId).slice(0,20).map(e=><p key={e.id} className="border-b border-slate-400/20 py-2 text-xs">{new Date(e.created_at).toLocaleString()} · {e.action}</p>)}</article>}
  </section>}<div className="flex items-center gap-2 text-sm opacity-70"><ShieldCheck size={16}/>{tr("Платежи проходят непосредственно через банк. Vizora не хранит историю переводов.","Пардохт бевосита тавассути бонк аст.","Payments occur in banking apps, not on Vizora.")}</div>
 </main>;
}

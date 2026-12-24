import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import QRCode from "qrcode";
import { useApp } from "../context/AppContext";
import { payRepository as api, PAY_BANKS, type Merchant, type Branch, type Register, type Wallet, type PayOrder, type PayEvent } from "../lib/payRepository";
import { Building2, WalletCards, Plus, Store, QrCode, Copy, ShieldCheck, History, ShoppingBag, RefreshCw } from "lucide-react";

const field="w-full rounded-xl border border-slate-400/30 bg-transparent p-3 outline-none focus:border-emerald-500";
const action="rounded-xl bg-emerald-600 px-4 py-2.5 text-white disabled:opacity-50";
const secondary="rounded-xl border border-slate-400/30 px-3 py-2.5";
export default function VizoraPayDashboard(){
 const {language}=useApp();
 const [merchants,setMerchants]=useState<Merchant[]>([]),[branches,setBranches]=useState<Branch[]>([]);
 const [registers,setRegisters]=useState<Register[]>([]),[wallets,setWallets]=useState<Wallet[]>([]);
 const [orders,setOrders]=useState<PayOrder[]>([]),[events,setEvents]=useState<PayEvent[]>([]);
 const [merchantId,setMerchantId]=useState(""),[registerId,setRegisterId]=useState("");
 const [merchantName,setMerchantName]=useState(""),[branchName,setBranchName]=useState(""),[branchAddress,setBranchAddress]=useState("");
 const [registerName,setRegisterName]=useState("Касса 1"),[branchId,setBranchId]=useState("");
 const [bank,setBank]=useState("dc"),[recipient,setRecipient]=useState(""),[qr,setQr]=useState("");
 const [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const ru=language==="ru",tj=language==="tj";
 const tr=(r:string,t:string,e:string)=>ru?r:tj?t:e;
 const load=useCallback(async()=>{
  const [m,b,r,w,o,h]=await Promise.all([api.merchants(),api.branches(),api.registers(),api.wallets(),api.orders(),api.events()]);
  setMerchants(m);setBranches(b);setRegisters(r);setWallets(w);setOrders(o);setEvents(h);
  setMerchantId(old=>m.some(x=>x.id===old)?old:m[0]?.id??"");
  setRegisterId(old=>r.some(x=>x.id===old)?old:r[0]?.id??"");
 },[]);
 useEffect(()=>{void load().catch(e=>setMessage(String(e.message??e)));},[load]);
 const run=async(work:()=>Promise<unknown>,success:string)=>{
  setBusy(true);setMessage("");
  try{await work();await load();setMessage(success);}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 const merchant=merchants.find(x=>x.id===merchantId);
 const merchantBranches=branches.filter(x=>x.merchant_id===merchantId);
 const merchantRegisters=registers.filter(x=>x.merchant_id===merchantId);
 const selectedRegister=registers.find(x=>x.id===registerId&&x.merchant_id===merchantId);
 const currentWallets=wallets.filter(x=>x.register_id===selectedRegister?.id).sort((a,b)=>a.sort_order-b.sort_order);
 const publicUrl=selectedRegister?`${window.location.origin}/pay/m/${selectedRegister.slug}`:"";
 useEffect(()=>{let alive=true;if(!publicUrl){setQr("");return;}void QRCode.toDataURL(publicUrl,{width:420,margin:2,errorCorrectionLevel:"H"}).then(v=>{if(alive)setQr(v);}).catch(()=>setQr(""));return()=>{alive=false;};},[publicUrl]);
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
 return <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
  <section className="rounded-3xl bg-[#071b35] p-6 md:p-10 text-white">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><span className="text-sm font-bold tracking-[.22em] text-emerald-300">VIZORA PAY</span><h1 className="mt-2 text-3xl font-bold">{tr("Кабинет бизнеса","Ҳисоби тиҷоратӣ","Business dashboard")}</h1><p className="mt-2 text-slate-300">{tr("Управление филиалами, кассами и NFC","Идораи филиалҳо, хазинаҳо ва NFC","Manage branches, registers and NFC")}</p></div><div className="flex gap-2"><button onClick={()=>void load().catch(e=>setMessage(String(e)))} className="rounded-xl bg-white/10 p-3" aria-label="Обновить"><RefreshCw size={19}/></button><Link to="/pay" className="rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-900">{tr("Заказать табличку","Фармоиши лавҳа","Order a sign")}</Link></div></div>
  </section>
  {message&&<p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">{message}</p>}
  <section className="grid gap-4 md:grid-cols-2">
   <article className="rounded-2xl border border-slate-400/30 p-5 space-y-3"><h2 className="flex gap-2 font-semibold"><Building2/> {tr("Мой бизнес","Тиҷорати ман","My business")}</h2>
    <select className={field} value={merchantId} onChange={e=>{setMerchantId(e.target.value);setRegisterId(registers.find(x=>x.merchant_id===e.target.value)?.id??"");}}><option value="">{tr("Выберите бизнес","Тиҷоратро интихоб кунед","Choose business")}</option>{merchants.map(m=><option key={m.id} value={m.id}>{m.name} · {m.status}</option>)}</select>
    <div className="flex gap-2"><input className={field} maxLength={120} placeholder={tr("Название бизнеса","Номи тиҷорат","Business name")} value={merchantName} onChange={e=>setMerchantName(e.target.value)}/><button disabled={busy||merchantName.trim().length<2} className={action} onClick={()=>void run(async()=>{await api.createMerchant(merchantName.trim());setMerchantName("");},tr("Создано. Ожидает проверки","Эҷод шуд. Дар санҷиш","Created, pending approval"))}><Plus size={20}/></button></div>
    {merchant&&<div className="text-sm"><span className="inline-flex rounded-full bg-slate-500/10 px-3 py-1">{tr("Статус","Ҳолат","Status")}: {merchant.status}</span> <button className="text-blue-500 underline" onClick={()=>{const value=window.prompt(tr("Название бизнеса","Номи тиҷорат","Business name"),merchant.name);if(value!==null&&value.trim().length>=2)void run(()=>api.updateMerchant(merchant.id,value.trim(),merchant.description),tr("Название обновлено; может потребоваться повторная проверка","Ном тағйир ёфт","Business updated"));}}>{tr("Изменить","Тағйир","Edit")}</button>{merchant.review_note&&<p className="mt-2">{merchant.review_note}</p>}</div>}
   </article>
   <article className="rounded-2xl border border-slate-400/30 p-5 space-y-3"><h2 className="flex gap-2 font-semibold"><Store/> {tr("Филиалы","Филиалҳо","Branches")}</h2>
    <div className="flex flex-col gap-2"><input value={branchName} onChange={e=>setBranchName(e.target.value)} maxLength={100} className={field} placeholder={tr("Название филиала","Номи филиал","Branch name")}/><input value={branchAddress} onChange={e=>setBranchAddress(e.target.value)} maxLength={200} className={field} placeholder={tr("Адрес (необязательно)","Суроға","Address (optional)")}/><button className={action} disabled={busy||!merchant||!branchName.trim()} onClick={()=>void run(async()=>{await api.createBranch(merchantId,branchName.trim(),branchAddress.trim());setBranchName("");setBranchAddress("");},tr("Филиал добавлен","Филиал илова шуд","Branch added"))}>{tr("Добавить филиал","Иловаи филиал","Add branch")}</button></div>
    {merchantBranches.map(b=><div className="flex items-center justify-between gap-3 text-sm" key={b.id}><span>{b.name} {b.address&&"· "+b.address}</span><span className="flex gap-3"><button className="text-blue-500" onClick={()=>{const value=window.prompt(tr("Название филиала","Номи филиал","Branch name"),b.name);if(value!==null&&value.trim())void run(()=>api.updateBranch(b.id,value.trim(),b.address),tr("Сохранено","Ҳифз шуд","Saved"));}}>{tr("Изменить","Тағйир","Edit")}</button><button onClick={()=>{if(window.confirm("Удалить филиал? Кассы необходимо предварительно перенести."))void run(()=>api.deleteBranch(b.id),"Удалено");}} className="text-rose-500">{tr("Удалить","Нест кардан","Delete")}</button></span></div>)}
   </article>
  </section>
  {merchant&&<section className="rounded-2xl border border-slate-400/30 p-5 space-y-4">
    <h2 className="flex items-center gap-2 text-xl font-bold"><WalletCards/> {tr("Кассы и постоянные NFC-ссылки","Хазинаҳо ва пайвандҳои NFC","Registers and permanent NFC URLs")}</h2>
    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
     <input value={registerName} maxLength={100} className={field} onChange={e=>setRegisterName(e.target.value)} placeholder="Касса 1"/>
     <select className={field} value={branchId} onChange={e=>setBranchId(e.target.value)}><option value="">{tr("Без филиала","Бе филиал","No branch")}</option>{merchantBranches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>
     <button disabled={busy||!registerName.trim()} className={action} onClick={()=>void run(async()=>{await api.createRegister(merchantId,branchId||null,registerName.trim());setRegisterName("");},tr("Касса создана, ожидает активации","Хазина дар санҷиш","Register awaiting activation"))}><Plus size={18}/></button>
    </div>
    <div className="flex flex-wrap gap-2">{merchantRegisters.map(r=><button key={r.id} onClick={()=>switchRegister(r.id)} className={r.id===selectedRegister?.id?action:secondary}>{r.label} · {r.status}</button>)}</div>
    {selectedRegister&&<><div className="flex flex-wrap items-center gap-3"><span className="text-sm opacity-70">{tr("Касса","Хазина","Register")}: <b>{selectedRegister.label}</b></span><button className="text-sm text-blue-500 underline" onClick={()=>{const next=window.prompt(tr("Название кассы","Номи хазина","Register name"),selectedRegister.label);if(next!==null&&next.trim())void run(()=>api.updateRegister(selectedRegister.id,{label:next.trim()}),tr("Касса обновлена","Хазина тағйир ёфт","Register updated"));}}>{tr("Переименовать","Иваз кардан","Rename")}</button><button className="text-sm text-rose-500 underline" onClick={()=>{if(window.confirm(tr("Удалить кассу и её кошельки?","Хазинаро нест кунед?","Delete register and wallets?")))void run(()=>api.deleteRegister(selectedRegister.id),tr("Касса удалена","Нест шуд","Register deleted"));}}>{tr("Удалить кассу","Нест кардани хазина","Delete register")}</button></div><div className="grid gap-6 md:grid-cols-[1fr_260px]">
     <div className="space-y-4">
      <h3 className="font-semibold">{tr("Банки и кошельки","Бонкҳо ва ҳамёнҳо","Banks and wallets")}</h3>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
       <select className={field} value={bank} onChange={e=>setBank(e.target.value)}>{PAY_BANKS.map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select>
       <input className={field} maxLength={80} placeholder={tr("Номер получателя","Рақами қабулкунанда","Recipient")} value={recipient} onChange={e=>setRecipient(e.target.value)}/>
       <button disabled={busy||!recipient.trim()||currentWallets.some(w=>w.bank_code===bank)} className={action} onClick={()=>void run(async()=>{await api.saveWallet(selectedRegister.id,bank,recipient.trim(),currentWallets.length);setRecipient("");},tr("Кошелёк добавлен. Повторная проверка","Ҳамён илова шуд","Wallet added, pending review"))}><Plus size={18}/></button>
      </div>
      <p className="text-xs opacity-70">{tr("Для банков без проверенной прямой ссылки номер копируется покупателем вручную.","Барои бонкҳои бе пайванди санҷидашуда рақам нусхабардорӣ мешавад.","For banks without a tested link, customers copy the recipient manually.")}</p>
      {currentWallets.map(w=><div key={w.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-400/20 p-3 text-sm">
       <span><b>{PAY_BANKS.find(b=>b.code===w.bank_code)?.name??w.bank_code}</b> · {w.recipient}</span><div className="flex gap-2"><button className="text-blue-500" onClick={()=>{const value=window.prompt("Новый номер получателя",w.recipient);if(value!==null)void run(()=>api.saveWallet(w.register_id,w.bank_code,value.trim(),w.sort_order,w.id),"Реквизиты обновлены. Нужна повторная проверка.");}}>{tr("Изменить","Тағйир","Edit")}</button><button className="text-rose-500" onClick={()=>{if(window.confirm("Удалить кошелёк?"))void run(()=>api.deleteWallet(w.id),"Удалено");}}>{tr("Удалить","Нест","Delete")}</button></div>
      </div>)}
      <details className="rounded-2xl border border-emerald-500/30 p-4"><summary className="cursor-pointer font-semibold">{tr("Тестовый просмотр кассы (без перевода денег)","Пешнамоиши хазина (бе пардохт)","Preview register without transferring money")}</summary><div className="mt-3 space-y-2 text-sm"><strong>{merchant?.name} · {selectedRegister.label}</strong>{currentWallets.map(w=><p key={w.id} className="rounded-xl border border-slate-400/20 p-2">{PAY_BANKS.find(x=>x.code===w.bank_code)?.name??w.bank_code} · {w.recipient}</p>)}<p className="text-xs opacity-70">{tr("Режим проверки только показывает данные. Банковское приложение не открывается.","Пешнамоиш танҳо маълумотро нишон медиҳад.","Preview displays details only and does not open banking apps.")}</p></div></details>
      <h3 className="font-semibold">{tr("Что показывать покупателю","Ба харидор чӣ нишон дода шавад","Customer features")}</h3>
      <div key={selectedRegister.id} className="space-y-3">
       <label className="flex gap-3"><input id="pay-payment-toggle" type="checkbox" defaultChecked={selectedRegister.enable_payment}/>{tr("Оплата","Пардохт","Payment")}</label>
       <label className="flex gap-3"><input id="pay-card-toggle" type="checkbox" defaultChecked={selectedRegister.enable_card}/>{tr("Цифровая визитка","Варақаи рақамӣ","Digital business card")}</label>
       <input id="pay-card-url" className={field} type="url" defaultValue={selectedRegister.card_url} placeholder="https://vizora.tj/..."/>
       <label className="flex gap-3"><input id="pay-reviews-toggle" type="checkbox" defaultChecked={selectedRegister.enable_reviews}/>{tr("Отзывы Google","Шарҳҳои Google","Google reviews")}</label>
       <input id="pay-reviews-url" className={field} type="url" defaultValue={selectedRegister.reviews_url} placeholder="https://search.google.com/local/writereview?placeid=..."/>
       <button className={action} disabled={busy} onClick={()=>void run(saveSettings,tr("Настройки сохранены","Танзимот ҳифз шуд","Settings saved"))}>{tr("Сохранить настройки","Ҳифз кардан","Save settings")}</button>
      </div>
     </div>
     <aside className="space-y-3 text-center"><h3 className="font-bold"><QrCode className="inline mr-2"/>QR / NFC</h3><div className="rounded-2xl bg-white p-4">{qr&&<img src={qr} alt="QR code for permanent register URL" className="w-full"/>}</div><p className="break-all text-xs">{publicUrl}</p><div className="flex flex-wrap justify-center gap-2"><button className={secondary} onClick={()=>void navigator.clipboard.writeText(publicUrl)}><Copy size={16} className="inline"/> {tr("Копировать","Нусха","Copy")}</button>{qr&&<a href={qr} download={`vizora-pay-${selectedRegister.slug}.png`} className={secondary}>{tr("Скачать QR","QR-ро гиред","Download QR")}</a>}</div><p className="text-xs opacity-70">{tr("Записывайте на NFC только эту ссылку. После изменения реквизитов ссылка остаётся прежней.","Ба NFC танҳо ин пайвандро нависед.","Program this URL on NFC. It never changes.")}</p>{selectedRegister.status!=="active"&&<p className="text-sm text-amber-600">{tr("Касса ещё не активирована администратором","Хазина ҳанӯз фаъол нест","Register is awaiting activation")}</p>}</aside>
    </div></>}
   </section>}
  <section className="grid md:grid-cols-2 gap-4">
   <article className="rounded-2xl border border-slate-400/30 p-5"><h2 className="font-bold flex gap-2 mb-3"><ShoppingBag/> {tr("Мои заказы","Фармоишҳои ман","My orders")}</h2>{orders.length===0?<p className="opacity-60 text-sm">{tr("Пока заказов нет","Ҳоло фармоиш нест","No orders yet")}</p>:orders.slice(0,20).map(o=><div key={o.id} className="border-b border-slate-400/20 py-2 text-sm">{o.kind} × {o.quantity} · {o.status} · {o.price_tjs??"—"} TJS {o.admin_note&&<p>{o.admin_note}</p>}</div>)}</article>
   <article className="rounded-2xl border border-slate-400/30 p-5"><h2 className="font-bold flex gap-2 mb-3"><History/> {tr("История изменений","Таърихи тағйирот","Change history")}</h2>{events.filter(e=>!merchantId||e.merchant_id===merchantId).slice(0,20).map(e=><p key={e.id} className="border-b border-slate-400/20 py-2 text-xs">{new Date(e.created_at).toLocaleString()} · {e.action}</p>)}</article>
  </section><div className="flex items-center gap-2 text-sm opacity-70"><ShieldCheck size={16}/>{tr("Платежи проходят непосредственно через банк. Vizora не хранит историю переводов.","Пардохт бевосита тавассути бонк аст.","Payments occur in banking apps, not on Vizora.")}</div>
 </main>;
}

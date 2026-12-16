import { CheckCircle2, History, Mail, Megaphone, MessageSquareReply, RefreshCw, RotateCcw, Search, ChevronDown, Send, ShieldAlert, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import AdminShell from "../components/admin/AdminShell";
import { supportAdminRepository, type SupportTicketAdmin, type SupportWorkspace } from "../lib/supportAdminRepository";
import "./AdminSupportPage.css";
import RecordPagination, { useRecordPage } from "../components/admin/RecordPagination";
import "../components/admin/AdminRecords.css";
import "./AdminSupportWorkspace.css";

const initial: SupportWorkspace = {
  stats: { newTickets: 0, inProgress: 0, closedTickets: 0, urgentTickets: 0, unresolvedReports: 0, queuedEmails: 0, failedEmails: 0, sentToday: 0, marketingAudience: 0 },
  tickets: [], outbox: [], campaigns: [], history: []
};
const statusNames: Record<string,string> = { new:"Новое", open:"Открыто", in_progress:"В работе", resolved:"Решено", closed:"Закрыто", queued:"В очереди", sending:"Отправляется", sent:"Отправлено", failed:"Ошибка", cancelled:"Отменено" };
const newestFirst = <T extends { createdAt: string }>(items: T[]) => [...items].sort((a,b) => b.createdAt.localeCompare(a.createdAt));
const matches = (query: string, values: Array<string | undefined>) => !query.trim() || values.some(value => value?.toLocaleLowerCase("ru").includes(query.trim().toLocaleLowerCase("ru")));
const priorityNames: Record<string,string> = { low:"Низкий", normal:"Обычный", high:"Высокий", urgent:"Срочный" };

export default function AdminSupportPage() {
  const [data,setData]=useState(initial);
  const [tab,setTab]=useState<"tickets"|"outbox"|"campaigns"|"history">("tickets");
  const [ticketSearch, setTicketSearch] = useState("");
  const [emailSearch, setEmailSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const dialogRef = useRef<HTMLElement>(null);
  const [ticketFilter,setTicketFilter]=useState("active");
  const [emailFilter,setEmailFilter]=useState("all");
  const [selected,setSelected]=useState<SupportTicketAdmin|null>(null);
  const [reply,setReply]=useState(""); const [note,setNote]=useState(""); const [status,setStatus]=useState("in_progress"); const [priority,setPriority]=useState("normal");
  const [notice,setNotice]=useState(""); const [busy,setBusy]=useState("");
  const [campaign,setCampaign]=useState({title:"",subject:"",message:"",audience:"all",language:"all"});
  const refresh=async()=>{setLoading(true);try{setData(await supportAdminRepository.workspace());return true;}catch(e){setNotice(e instanceof Error?e.message:"Не удалось загрузить данные");return false;}finally{setLoading(false);}};
  useEffect(()=>{void refresh();},[]);
  useEffect(() => {
    if (!selected) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => { document.body.style.overflow = overflow; if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [selected]);
  const tickets = useMemo(() => newestFirst(data.tickets).filter(ticket =>
    (ticketFilter === "all" || (ticketFilter === "active" ? !["closed", "resolved"].includes(ticket.status) : ticket.status === ticketFilter)) &&
    (priorityFilter === "all" || ticket.priority === priorityFilter) &&
    matches(ticketSearch, [ticket.ticketNumber, ticket.subject, ticket.message, ticket.contact?.name, ticket.contact?.phone, ticket.contact?.email])
  ), [data.tickets, ticketFilter, priorityFilter, ticketSearch]);
  const emails = useMemo(() => newestFirst(data.outbox).filter(email =>
    (emailFilter === "all" || email.status === emailFilter) && matches(emailSearch, [email.recipient, email.subject, email.template, email.lastError])
  ), [data.outbox, emailFilter, emailSearch]);
  const ticketPage = useRecordPage(tickets, JSON.stringify([tab, ticketFilter, priorityFilter, ticketSearch]));
  const emailPage = useRecordPage(emails, JSON.stringify([tab, emailFilter, emailSearch]));
  const campaignPage = useRecordPage(newestFirst(data.campaigns), tab);
  const historyPage = useRecordPage(newestFirst(data.history), tab);
  const emailAction = async (id: string, action: "retry" | "cancel") => {
    if (busy) return;
    setBusy(id);
    try {
      if (action === "retry") await supportAdminRepository.retryEmail(id);
      else await supportAdminRepository.cancelEmail(id);
      const updated = await refresh();
      if (updated) setNotice(action === "retry" ? "Письмо возвращено в очередь." : "Отправка письма отменена.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Не удалось изменить отправку письма."); }
    finally { setBusy(""); }
  };
  const closeTicket = () => { if (!busy) setSelected(null); };
  const openTicket=(t:SupportTicketAdmin)=>{setNotice("");setSelected(t);setReply(t.staffReply||"");setNote(t.internalNote||"");setStatus(["closed","resolved"].includes(t.status)?t.status:"in_progress");setPriority(t.priority||"normal");};
  const saveReply=async()=>{if(!selected)return;setBusy(selected.id);try{await supportAdminRepository.reply(selected.id,reply.trim(),status,priority,note.trim());setSelected(null);const updated=await refresh();if(updated)setNotice(reply.trim()?"Ответ поставлен в автоматическую очередь отправки.":"Обращение обновлено.");}catch(e){setNotice(e instanceof Error?e.message:"Ошибка сохранения");}finally{setBusy("");}};
  const sendCampaign=async()=>{if(campaign.title.trim().length<3||campaign.subject.trim().length<3||campaign.message.trim().length<10)return setNotice("Заполните название, тему и текст рассылки.");if(!window.confirm("Отправить это письмо выбранным пользователям? Отменить отправку после постановки в очередь нельзя."))return;setBusy("campaign");try{const count=await supportAdminRepository.sendCampaign(campaign.title.trim(),campaign.subject.trim(),campaign.message.trim(),campaign.audience,campaign.language);setCampaign({title:"",subject:"",message:"",audience:"all",language:"all"});const updated=await refresh();if(updated)setNotice(`Рассылка поставлена в очередь: ${count} получателей.`);}catch(e){setNotice(e instanceof Error?e.message:"Ошибка рассылки");}finally{setBusy("");}};
  return <AdminShell compact title="Поддержка" description="Обращения, письма и рассылки."
    actions={<button className="admin-toolbar-button" disabled={loading || Boolean(busy)} onClick={()=>void refresh()}><RefreshCw className={loading?"spin":""} size={16}/><span className="admin-btn-label">Обновить</span></button>}>
    <div className="admin-subpage support-console admin-records-workspace support-workspace">
      {notice&&<div className="support-alert" role="status"><Mail size={18}/><span>{notice}</span><button aria-label="Скрыть сообщение" onClick={()=>setNotice("")}><X size={16}/></button></div>}
      <div className="support-kpis">
        <article><small>Новые обращения</small><strong>{data.stats.newTickets}</strong><span>{data.stats.inProgress} в работе</span></article>
        <article className={data.stats.urgentTickets?"attention":""}><small>Срочные</small><strong>{data.stats.urgentTickets}</strong><span>требуют внимания</span></article>
        <article className={data.stats.unresolvedReports?"attention":""}><small>Жалобы</small><strong>{data.stats.unresolvedReports}</strong><Link className="support-moderation-link" to="/admin/moderation">Открыть проверки</Link></article>
        <article><small>Очередь писем</small><strong>{data.stats.queuedEmails}</strong><span>{data.stats.failedEmails} с ошибкой</span></article>
        <article><small>Отправлено сегодня</small><strong>{data.stats.sentToday}</strong><span>{data.stats.marketingAudience} подписчиков</span></article>
      </div>
      <nav className="support-tabs" aria-label="Разделы поддержки">
        <button aria-pressed={tab==="tickets"} className={tab==="tickets"?"active":""} onClick={()=>setTab("tickets")}><MessageSquareReply size={17}/> Обращения <b>{data.tickets.length}</b></button>
        <button aria-pressed={tab==="outbox"} className={tab==="outbox"?"active":""} onClick={()=>setTab("outbox")}><Mail size={17}/> Почта <b>{data.stats.queuedEmails+data.stats.failedEmails}</b></button>
        <button aria-pressed={tab==="campaigns"} className={tab==="campaigns"?"active":""} onClick={()=>setTab("campaigns")}><Megaphone size={17}/> Рассылки</button>
        <button aria-pressed={tab==="history"} className={tab==="history"?"active":""} onClick={()=>setTab("history")}><History size={17}/> История</button>
      </nav>
      {tab==="tickets"&&<section className="support-section"><header><div><h2>Обращения пользователей</h2><p>Откройте обращение, чтобы прочитать сообщение и ответить.</p></div><div className="support-filters"><label className="record-search"><Search size={16}/><input aria-label="Поиск обращений" value={ticketSearch} onChange={e=>setTicketSearch(e.target.value)} placeholder="Имя, номер, тема или контакты"/></label><select aria-label="Статус обращения" value={ticketFilter} onChange={e=>setTicketFilter(e.target.value)}><option value="active">Требуют работы</option><option value="new">Новые</option><option value="open">Открытые</option><option value="in_progress">В работе</option><option value="resolved">Решённые</option><option value="closed">Закрытые</option><option value="all">Все статусы</option></select><select aria-label="Приоритет обращения" value={priorityFilter} onChange={e=>setPriorityFilter(e.target.value)}><option value="all">Любой приоритет</option>{Object.entries(priorityNames).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div></header>
        <div className="support-ticket-list">{ticketPage.items.map(t=><article key={t.id} className={`support-ticket-card ${t.priority==="urgent"?"urgent":""}`}><div className="support-ticket-person"><strong>{t.contact?.name||"Пользователь"}</strong><small>{t.contact?.phone||t.contact?.email||"Контакт не указан"}</small><small>{t.ticketNumber} · {t.category}</small></div><div className="support-ticket-message"><strong>{t.subject||"Без темы"}</strong><p>{t.message}</p></div><div className="support-ticket-meta"><span className={`support-status ${t.status}`}>{statusNames[t.status]||t.status}</span><span className={`support-priority ${t.priority}`}>{priorityNames[t.priority]||t.priority}</span><time>{new Date(t.createdAt).toLocaleString("ru-RU")}</time></div><button type="button" aria-label={`Открыть обращение ${t.ticketNumber}`} onClick={()=>openTicket(t)}>Подробнее</button></article>)}{loading&&!data.tickets.length&&<div className="table-empty" role="status">Загрузка обращений…</div>}{!loading&&!tickets.length&&<div className="table-empty">По выбранным условиям обращений нет.</div>}</div><RecordPagination {...ticketPage.pagination}/>
      </section>}
      {tab==="outbox"&&<section className="support-section"><header><div><h2>Автоматическая отправка писем</h2><p>Статус доставки и действия с письмом — внутри строки.</p></div><div className="support-filters"><label className="record-search"><Search size={16}/><input aria-label="Поиск писем" value={emailSearch} onChange={e=>setEmailSearch(e.target.value)} placeholder="Получатель, тема или ошибка"/></label><select aria-label="Статус письма" value={emailFilter} onChange={e=>setEmailFilter(e.target.value)}><option value="all">Все</option><option value="queued">В очереди</option><option value="sending">Отправляются</option><option value="sent">Отправлены</option><option value="failed">Ошибки</option><option value="cancelled">Отменены</option></select></div></header>
        <div className="support-outbox-list">{emailPage.items.map(email=><details key={email.id} className={`support-mail-record ${email.status === "failed" ? "has-error" : ""}`}>
          <summary><div><strong>{email.recipient}</strong><small>{email.subject || email.template}</small></div><span className={`support-status ${email.status}`}>{statusNames[email.status] || email.status}</span><time dateTime={email.createdAt}>{new Date(email.createdAt).toLocaleString("ru-RU")}</time><ChevronDown className="support-chevron" size={17}/></summary>
          <div className="support-mail-body"><dl><div><dt>Шаблон</dt><dd>{email.template}</dd></div><div><dt>Попытки отправки</dt><dd>{email.attempts}</dd></div><div><dt>Запланировано</dt><dd>{new Date(email.scheduledAt).toLocaleString("ru-RU")}</dd></div>{email.sentAt&&<div><dt>Отправлено</dt><dd>{new Date(email.sentAt).toLocaleString("ru-RU")}</dd></div>}</dl>
            {email.lastError&&<div className="support-mail-error"><strong>Ошибка отправки</strong><p>{email.lastError}</p></div>}
            <div className="support-outbox-actions">{["failed","cancelled"].includes(email.status)&&<button type="button" disabled={Boolean(busy)||loading} onClick={()=>void emailAction(email.id,"retry")}><RotateCcw size={15}/> Повторить отправку</button>}{["queued","failed"].includes(email.status)&&<button type="button" className="cancel" disabled={Boolean(busy)||loading} onClick={()=>void emailAction(email.id,"cancel")}>Отменить отправку</button>}</div>
          </div>
        </details>)}{loading&&!data.outbox.length&&<div className="table-empty" role="status">Загрузка писем…</div>}{!loading&&!emails.length&&<div className="table-empty">По выбранным условиям писем нет.</div>}</div><RecordPagination {...emailPage.pagination}/>
      </section>}
      {tab==="campaigns"&&<section className="support-section"><header><div><h2>Новости и акции</h2><p>Письмо всем пользователям или выбранной группе. Приходит красиво оформленным, на языке пользователя.</p></div></header><details className="support-campaign-create"><summary><Megaphone size={17}/> Создать рассылку <ChevronDown className="support-chevron" size={17}/></summary><div className="support-campaign">
        <label>Внутреннее название<input value={campaign.title} onChange={e=>setCampaign({...campaign,title:e.target.value})} placeholder="Например: Запуск Vizora"/></label><label>Тема письма<input value={campaign.subject} onChange={e=>setCampaign({...campaign,subject:e.target.value})} placeholder="Первые 50 визиток бесплатно"/></label>
        <label>Аудитория<select value={campaign.audience} onChange={e=>setCampaign({...campaign,audience:e.target.value})}><option value="all">Все пользователи</option><option value="card_owners">Владельцы визиток</option><option value="marketing">Согласившиеся на рекламу</option><option value="active">Клиенты с активным тарифом</option><option value="organizations">Владельцы организаций</option></select></label><label>Язык<select value={campaign.language} onChange={e=>setCampaign({...campaign,language:e.target.value})}><option value="all">Язык пользователя</option><option value="ru">Только русский</option><option value="tj">Только таджикский</option><option value="en">Только английский</option></select></label>
        <label className="wide">Текст сообщения<textarea value={campaign.message} onChange={e=>setCampaign({...campaign,message:e.target.value})} placeholder="Короткое, понятное сообщение без паролей и конфиденциальных данных."/></label><div className="support-campaign-note"><ShieldAlert size={17}/> Для чисто рекламных предложений лучше выбирать «Согласившиеся на рекламу». Важные новости сервиса можно отправлять всем.</div><button disabled={Boolean(busy)||loading} onClick={()=>void sendCampaign()}><Send size={17}/> Поставить рассылку в очередь</button>
      </div></details><div className="support-campaigns">{campaignPage.items.map(c=><article key={c.id}><div><strong>{c.title}</strong><small>{c.subject}</small></div><span>{c.recipientCount} получателей</span><span className={`support-status ${c.status}`}>{statusNames[c.status]||c.status}</span></article>)}{!loading&&!data.campaigns.length&&<div className="table-empty">Рассылок пока нет.</div>}</div><RecordPagination {...campaignPage.pagination}/></section>}
      {tab==="history"&&<section className="support-section"><header><div><h2>История решений</h2><p>Ответы, повторы писем и запуски рассылок записываются автоматически.</p></div></header><div className="support-history">{historyPage.items.map(h=><article key={h.id}><span><History size={15}/></span><div><strong>{h.action.replaceAll("_"," ")}</strong><p>{String(h.details.ticketNumber??h.details.recipient??h.details.title??"Действие администратора")}</p></div><time>{new Date(h.createdAt).toLocaleString("ru-RU")}</time></article>)}{!loading&&!data.history.length&&<div className="table-empty">История пока пуста.</div>}</div><RecordPagination {...historyPage.pagination}/></section>}
    </div>
    {selected&&<div className="support-dialog-backdrop" role="presentation" onMouseDown={closeTicket}><section ref={dialogRef} tabIndex={-1} className="support-ticket-dialog" role="dialog" aria-modal="true" aria-labelledby="support-ticket-title" onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();closeTicket();}if(event.key!=="Tab")return;const controls=dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)');if(!controls?.length)return;const first=controls[0],last=controls[controls.length-1];if(event.shiftKey&&(document.activeElement===first||document.activeElement===dialogRef.current)){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}} onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><div><span className="section-label">{selected.ticketNumber}</span><h2 id="support-ticket-title">{selected.subject||"Обращение пользователя"}</h2></div><button type="button" aria-label="Закрыть обращение" disabled={Boolean(busy)} onClick={closeTicket}><X size={19}/></button></div><div className="support-ticket-contact"><strong>{selected.contact?.name||"Пользователь"}</strong><span>{selected.contact?.phone||"Телефон не указан"}</span><span>{selected.contact?.email||"Email не указан"}</span></div><div className="support-full-message"><small>Сообщение пользователя</small><p>{selected.message}</p></div><fieldset className="support-ticket-editor" disabled={Boolean(busy)}><label>Статус<select value={status} onChange={e=>setStatus(e.target.value)}><option value="new">Новое</option><option value="open">Открыто</option><option value="in_progress">В работе</option><option value="resolved">Решено</option><option value="closed">Закрыто</option></select></label><label>Приоритет<select value={priority} onChange={e=>setPriority(e.target.value)}><option value="low">Низкий</option><option value="normal">Обычный</option><option value="high">Высокий</option><option value="urgent">Срочный</option></select></label><label className="wide">Внутренняя заметка<textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Видит только администратор"/></label><label className="wide">Ответ пользователю<textarea value={reply} onChange={e=>setReply(e.target.value)} placeholder="Оставьте пустым, чтобы изменить только статус и заметку"/></label></fieldset>{notice&&<p className="support-dialog-notice" role="status">{notice}</p>}<div className="support-modal-actions"><button className="button button-secondary" disabled={Boolean(busy)} onClick={closeTicket}>Отмена</button><button className="button button-primary" disabled={Boolean(busy)} onClick={()=>void saveReply()}>{reply.trim()?<Send size={16}/>:<CheckCircle2 size={16}/>} {busy===selected.id?"Сохранение…":reply.trim()?"Сохранить и отправить":"Сохранить"}</button></div></section></div>}
  </AdminShell>;
}

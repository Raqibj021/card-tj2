import { getNfcCardDesign } from "../lib/nfcCardCatalog";
import { VisaSettingsPanel } from "../components/admin/VisaSettingsPanel";
import { Banknote, Check, ClipboardList, ExternalLink, FileSearch, FileSignature, History, RefreshCw, Search, ChevronDown, X, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../components/admin/AdminShell";
import { commerceAdminRepository, type CommerceWorkspace } from "../lib/commerceAdminRepository";
import "./AdminPaymentsPage.css";
import RecordPagination, { useRecordPage } from "../components/admin/RecordPagination";
import "../components/admin/AdminRecords.css";

const planNames: Record<string, string> = {
  personal: "Личная визитка", specialist: "Проверенный специалист", pro: "Специалист PRO",
  start: "Организация Start · 20 сотрудников", business: "Организация Business · 50 сотрудников",
  organization_pro: "Организация Pro · 100 сотрудников"
};
const statusNames: Record<string, string> = {
  draft: "Черновик", payment_pending: "Ожидает чек", payment_review: "На проверке", active: "Активирован",
  rejected: "Отклонён", expired: "Истёк", new: "Новый", clarifying: "Уточнение", approved: "Одобрен",
  in_progress: "В работе", ready: "Готов", completed: "Завершён", cancelled: "Отменён",
  unpaid: "Не оплачен", pending: "Проверяется", paid: "Оплачен", refunded: "Возврат",
  submitted: "Отправлен", signed: "Подписан"
};
const serviceStatuses = ["new","clarifying","approved","in_progress","ready","completed","cancelled"];
const paymentStatuses = ["unpaid","pending","paid","refunded"];
const contractStatuses = ["draft","submitted","approved","signed","cancelled"];
const initial: CommerceWorkspace = {
  stats: { pendingPayments: 0, activePlans: 0, expiringPlans: 0, tariffRevenue: 0, serviceOrders: 0, serviceRevenue: 0, promoClaimed: 0, promoLimit: 50 },
  payments: [], serviceOrders: [], contracts: [], history: []
};

export default function AdminPaymentsPage() {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState<"payments"|"orders"|"contracts"|"history">("payments");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const refresh = async () => {
    setBusy("refresh");
    try { setData(await commerceAdminRepository.workspace()); setNotice(""); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Не удалось загрузить данные"); }
    finally { setBusy(""); }
  };
  useEffect(() => { void refresh(); }, []);
  const payments = useMemo(() => data.payments.filter((p) => {
    const query = search.trim().toLowerCase();
    return (filter === "all" || p.status === filter) && (!query ||
      [p.orderNumber, p.payerName, p.customer?.fullName, p.customer?.phone, p.email, p.organization, p.cardName, p.cardSlug]
        .some(value => value?.toLowerCase().includes(query)));
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data.payments, filter, search]);
  const paymentPage = useRecordPage(payments, JSON.stringify([tab, filter, search]));
  const orderPage = useRecordPage([...data.serviceOrders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), tab);
  const contractPage = useRecordPage([...data.contracts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), tab);
  const historyPage = useRecordPage([...data.history].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), tab);

  const approve = async (id: string, hasCard: boolean) => {
    const message = hasCard
      ? "Вы проверили чек, данные визитки и документы специалиста (если они есть)? Оплата будет подтверждена, тариф активирован, а визитка опубликована одним действием."
      : "Вы проверили поступление денег, тариф и чек? После подтверждения тариф организации активируется автоматически.";
    if (!window.confirm(message)) return;
    setBusy(id);
    try { await commerceAdminRepository.approvePayment(id, ""); await refresh(); setNotice(hasCard ? "Заявка одобрена: оплата подтверждена, тариф активирован, визитка опубликована." : "Оплата подтверждена, тариф организации активирован."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Ошибка подтверждения"); }
    finally { setBusy(""); }
  };
  const reject = async (id: string) => {
    const reason = window.prompt(
      "Укажите причину отклонения. Она будет отправлена клиенту:",
      "Оплата не подтверждена. Пожалуйста, проверьте данные и загрузите корректный чек."
    )?.trim();
    if (!reason || reason.length < 3) {
      setNotice("Укажите понятную причину отклонения — не менее 3 символов.");
      return;
    }
    setBusy(id);
    try { await commerceAdminRepository.rejectPayment(id, reason); await refresh(); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Ошибка отклонения"); }
    finally { setBusy(""); }
  };
  const removePayment = async (id: string, number: string) => {
    if (!window.confirm(`Удалить заявку ${number} вместе с чеком? Это нельзя отменить.`)) return;
    setBusy(id);
    try { await commerceAdminRepository.deletePayment(id); await refresh(); setNotice(`Заявка ${number} и её чек удалены.`); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Не удалось удалить заявку"); }
    finally { setBusy(""); }
  };
  const removeServiceOrder = async (id: string, number: string) => {
    if (!window.confirm(`Удалить заказ ${number}${" "}вместе с чеком? Это нельзя отменить.`)) return;
    setBusy(id);
    try { await commerceAdminRepository.deleteServiceOrder(id); await refresh(); setNotice(`Заказ ${number} удалён.`); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Не удалось удалить заказ"); }
    finally { setBusy(""); }
  };
  const openReceipt = async (path: string) => {
    try { window.open(await commerceAdminRepository.receiptUrl(path), "_blank", "noopener,noreferrer"); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Чек не найден"); }
  };
  const requestChanges = async (cardId: string) => {
    const reason = window.prompt("Что пользователю нужно исправить в визитке?", "Пожалуйста, исправьте указанные данные и повторно отправьте визитку.")?.trim();
    if (!reason || reason.length < 3) return;
    setBusy(cardId);
    try { await commerceAdminRepository.requestCardChanges(cardId, reason); await refresh(); setNotice("Запрос на исправление отправлен. Оплата сохранена и ждёт исправленной визитки."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Не удалось запросить исправление"); }
    finally { setBusy(""); }
  };
  const openDocument = async (path: string) => {
    try { window.open(await commerceAdminRepository.documentUrl(path), "_blank", "noopener,noreferrer"); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Документ не найден"); }
  };

  return <AdminShell compact title="Оплаты" description="Одно решение активирует тариф и публикует визитку."
    actions={<button className="admin-toolbar-button" disabled={busy === "refresh"} onClick={() => void refresh()}><RefreshCw size={16}/><span className="admin-btn-label">Обновить</span></button>}>
    <div className="admin-subpage commerce-console admin-records-workspace">
      {notice && <div className="commerce-alert">{notice}<button onClick={() => setNotice("")}><X size={16}/></button></div>}

      <div className="commerce-kpis">
        <article><small>Ждут решения</small><strong>{data.stats.pendingPayments}</strong><span>единых заявок</span></article>
        <article><small>Активные тарифы</small><strong>{data.stats.activePlans}</strong><span>{data.stats.expiringPlans} скоро истекают</span></article>
        <article><small>Доход по тарифам</small><strong>{Number(data.stats.tariffRevenue).toLocaleString()} c.</strong><span>подтверждённые оплаты</span></article>
        <article><small>Заказы услуг</small><strong>{data.stats.serviceOrders}</strong><span>{Number(data.stats.serviceRevenue).toLocaleString()} c. оплачено</span></article>
      </div>

      <div className="commerce-tabs">
        <button className={tab==="payments"?"active":""} onClick={() => setTab("payments")}><Banknote size={17}/> Проверка заявок <b>{data.payments.length}</b></button>
        <button className={tab==="orders"?"active":""} onClick={() => setTab("orders")}><ClipboardList size={17}/> Заказы <b>{data.serviceOrders.length}</b></button>
        <button className={tab==="contracts"?"active":""} onClick={() => setTab("contracts")}><FileSignature size={17}/> Договоры <b>{data.contracts.length}</b></button>
        <button className={tab==="history"?"active":""} onClick={() => setTab("history")}><History size={17}/> История</button>
      </div>

      {tab === "payments" && <details className="admin-disclosure"><summary>Платёжные реквизиты <span>Настройки Visa</span></summary><VisaSettingsPanel /></details>}
      {tab === "payments" && <section className="commerce-section">
        <header><div><h2>Заявки на проверку</h2><p>Откройте заявку, чтобы проверить чек, документы и визитку.</p></div>
          <div className="record-filters"><label className="record-search"><Search size={16}/><input aria-label="Поиск заявок" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Имя, номер или контакты" /></label><select aria-label="Статус заявки" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">Все статусы</option><option value="payment_pending">Ожидают чек</option><option value="payment_review">На проверке</option><option value="active">Активированы</option><option value="rejected">Отклонены</option><option value="draft">Черновики</option><option value="expired">Истекли</option></select></div>
        </header>
        <div className="commerce-payment-list">{paymentPage.items.map((item) => {
          const awaiting = ["payment_pending","payment_review"].includes(item.status) && !item.reviewedAt;
          return <details key={item.id} className={`record-payment ${awaiting ? "needs-action" : ""}`}>
            <summary className="record-payment-summary">
              <span className="record-payment-person"><strong>{item.customer?.fullName || item.payerName || "Без имени"}</strong><small>{item.orderNumber} · {item.email || item.customer?.phone || "Контакт не указан"}</small></span>
              <span className="record-payment-plan">{planNames[item.planCode] ?? item.planCode}<small>{item.organization}</small></span>
              <span className="record-payment-amount"><strong>{Number(item.nfcCard ? (item.total ?? Number(item.amount) + Number(item.nfcAmount ?? 0)) : item.amount).toLocaleString("ru-RU")} с.</strong><time dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString("ru-RU")}>{new Date(item.createdAt).toLocaleDateString("ru-RU")}</time></span>
              <span className={`commerce-status ${item.status}`}>{statusNames[item.status] ?? item.status}</span>
              <ChevronDown className="record-chevron" size={17}/>
            </summary>
            <div className="record-payment-body">
              <dl className="record-payment-meta">
                <div><dt>Контакты</dt><dd>{[item.email, item.customer?.phone].filter(Boolean).join(" · ") || "Не указаны"}</dd></div>
                <div><dt>Тариф</dt><dd>{planNames[item.planCode] ?? item.planCode}{item.organization ? ` · ${item.organization}` : ""}</dd></div>
                {item.categoryName && <div><dt>Специальность</dt><dd>{item.categoryName}</dd></div>}
                {item.nfcCard && item.nfcItems && item.nfcItems.length > 0 && (
                  <div><dt>NFC-карты</dt><dd className="admin-nfc-items">{item.nfcItems.map((n) => {
                    const d = getNfcCardDesign(n.design);
                    return <span key={n.design}>{d && <img src={d.image} alt="" />}{d?.title.ru ?? n.design} × {n.qty}</span>;
                  })}</dd></div>
                )}
                <div><dt>К оплате</dt><dd>{Number(item.amount).toLocaleString("ru-RU")} с.{item.nfcCard ? ` + NFC-карта ${Number(item.nfcAmount ?? 45).toLocaleString("ru-RU")} с. · Итого ${Number(item.total ?? Number(item.amount) + Number(item.nfcAmount ?? 45)).toLocaleString("ru-RU")} с.` : ""}</dd></div>
                <div><dt>Дата заявки</dt><dd>{new Date(item.createdAt).toLocaleString("ru-RU")}</dd></div>
              </dl>
            <div className="commerce-payment-buttons"><button className="receipt" onClick={() => void openReceipt(item.receiptPath)}><ExternalLink size={16}/> Чек</button>
              {item.cardSlug && <a className="receipt" href={`/${item.cardSlug}`} target="_blank" rel="noreferrer"><ExternalLink size={16}/> Визитка</a>}
              {(item.documentPaths ?? []).map((path, index) => <button className="receipt" key={path} onClick={() => void openDocument(path)}><FileSearch size={16}/> Документ {index + 1}</button>)}
              {item.status !== "active" && <button className="reject" disabled={busy===item.id} onClick={() => void removePayment(item.id, item.orderNumber)}><Trash2 size={16}/> Удалить</button>}
              {awaiting && <><button className="approve" disabled={busy===item.id || (!item.cardId && !item.organization)} onClick={() => void approve(item.id, Boolean(item.cardId))}><Check size={16}/> {item.cardId ? "Подтвердить и опубликовать" : "Подтвердить оплату"}</button>{item.cardId && <button disabled={busy===item.cardId} onClick={() => void requestChanges(item.cardId!)}>Исправить визитку</button>}<button className="reject" disabled={busy===item.id} onClick={() => void reject(item.id)}><X size={16}/> Отклонить оплату</button></>}
            </div>
            {item.cardId && <p className="record-card-status">Визитка: {item.cardName || "Без названия"} · {statusNames[item.cardStatus ?? ""] ?? item.cardStatus}</p>}
            {awaiting && !item.cardId && !item.organization && <p className="commerce-reason">Визитка не найдена. Попросите пользователя сначала сохранить визитку.</p>}
            {item.rejectionReason && <p className="commerce-reason">Причина: {item.rejectionReason}</p>}
            </div>
          </details>;
        })}{busy === "refresh" && <div className="table-empty" role="status">Загрузка заявок…</div>}{busy !== "refresh" && !payments.length && <div className="table-empty">Заявок по выбранным условиям нет.</div>}</div><RecordPagination {...paymentPage.pagination} />
      </section>}

      {tab === "orders" && <section className="commerce-section"><header><div><h2>Производственные заказы</h2><p>Дизайн, печать, QR-таблички, NFC-карты и связанные услуги.</p></div></header>
        <div className="commerce-order-list">{orderPage.items.map((order) => <article key={order.id}><header><div><span>{statusNames[order.status]}</span><strong>{order.orderNumber}</strong><small>{order.customer?.fullName} · {order.customer?.phone}</small></div><b>{Number(order.total).toLocaleString()} c.</b></header>
          <p>{order.items?.map((i) => `${i.title ?? "Услуга"} × ${i.quantity ?? 1}`).join(" · ") || "Состав заказа уточняется"}</p>
          <div className="commerce-payment-buttons">{order.receiptPath && <button className="receipt" onClick={() => void openReceipt(order.receiptPath!)}><ExternalLink size={16}/> Чек{order.payerName ? ` · ${order.payerName}` : ""}</button>}<button className="reject" disabled={busy===order.id} onClick={() => void removeServiceOrder(order.id, order.orderNumber)}><Trash2 size={16}/> Удалить</button></div>
          <div className="commerce-order-controls"><label>Выполнение<select defaultValue={order.status} data-kind="status">{serviceStatuses.map(s=><option key={s} value={s}>{statusNames[s]}</option>)}</select></label>
            <label>Оплата<select defaultValue={order.paymentStatus} data-kind="payment">{paymentStatuses.map(s=><option key={s} value={s}>{statusNames[s]}</option>)}</select></label>
            <label>Комментарий<input defaultValue={order.managerComment} placeholder="Сообщение клиенту"/></label>
            <button onClick={async (e) => { const box=e.currentTarget.parentElement!; const selects=box.querySelectorAll("select"); const input=box.querySelector("input")!; setBusy(order.id); try { await commerceAdminRepository.updateServiceOrder(order.id,selects[0].value,selects[1].value,input.value); await refresh(); } catch(err){setNotice(err instanceof Error?err.message:"Ошибка");} finally{setBusy("");}}}><Check size={16}/> Сохранить</button>
          </div></article>)}{!data.serviceOrders.length&&<div className="table-empty">Заказов пока нет.</div>}</div><RecordPagination {...orderPage.pagination} />
      </section>}

      {tab === "contracts" && <section className="commerce-section"><header><div><h2>Договоры</h2><p>Документы по заказам с контролем согласования и подписания.</p></div></header>
        <div className="commerce-order-list">{contractPage.items.map(c=><article key={c.id}><header><div><span>{statusNames[c.status]}</span><strong>{c.number}</strong><small>{c.customer?.fullName} · {c.customer?.phone}</small></div><b>{Number(c.total).toLocaleString()} c.</b></header><p>{c.services?.join(" · ")||"Услуги не указаны"}</p>
          <div className="commerce-contract-control"><select defaultValue={c.status}>{contractStatuses.map(s=><option key={s} value={s}>{statusNames[s]}</option>)}</select><button onClick={async(e)=>{const select=e.currentTarget.previousElementSibling as HTMLSelectElement;setBusy(c.id);try{await commerceAdminRepository.updateContract(c.id,select.value);await refresh();}catch(err){setNotice(err instanceof Error?err.message:"Ошибка");}finally{setBusy("");}}}>Сохранить статус</button></div>
        </article>)}{!data.contracts.length&&<div className="table-empty">Договоров пока нет.</div>}</div><RecordPagination {...contractPage.pagination} />
      </section>}

      {tab === "history" && <section className="commerce-section"><header><div><h2>Журнал решений</h2><p>Неизменяемая история подтверждений, отказов и обновлений заказов.</p></div></header>
        <div className="commerce-history">{historyPage.items.map(h=><article key={h.id}><span><History size={15}/></span><div><strong>{h.action.replaceAll("_"," ")}</strong><p>{String(h.details.number ?? h.details.reason ?? h.details.status ?? "Операция администратора")}</p></div><time>{new Date(h.createdAt).toLocaleString("ru-RU")}</time></article>)}{!data.history.length&&<div className="table-empty">История пока пуста.</div>}</div><RecordPagination {...historyPage.pagination} />
      </section>}
    </div>
  </AdminShell>;
}

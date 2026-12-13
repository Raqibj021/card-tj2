import {
  AlertTriangle, BadgeCheck, Check, ExternalLink, FileSearch, History,
  RefreshCw, Search, ShieldAlert, ShieldCheck, X
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import AdminShell from "../components/admin/AdminShell";
import {
  moderationRepository, type ModerationCard, type ModerationReport,
  type ModerationVerification, type ModerationWorkspace
} from "../lib/moderationRepository";
import "./ModerationPage.css";

import RecordPagination, { useRecordPage } from "../components/admin/RecordPagination";
import "../components/admin/AdminRecords.css";
import "./AdminWorkspacePolish.css";

type Tab = "cards" | "documents" | "reports" | "history";

export default function ModerationPage() {
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("cards");
  const [data, setData] = useState<ModerationWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const refresh = async () => {
    setLoading(true);
    try { setData(await moderationRepository.workspace()); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Не удалось загрузить проверки."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);

  const note = (title: string, initial: string) => window.prompt(title, initial)?.trim() ?? "";
  const reviewCard = async (card: ModerationCard, decision: "approved" | "changes_requested" | "rejected") => {
    const comment = decision === "approved" ? "" :
      note("Комментарий владельцу визитки", decision === "rejected" ? "Публикация отклонена" : "Исправьте указанные данные");
    if (decision !== "approved" && !comment) return;
    await run(() => moderationRepository.reviewCard(card.id, decision, comment), "Решение по визитке сохранено.");
  };
  const reviewVerification = async (item: ModerationVerification, decision: "approved" | "changes_requested" | "rejected") => {
    const comment = decision === "approved" ? "" :
      note("Комментарий пользователю", decision === "rejected" ? "Документы не подтверждают профессию" : "Нужны дополнительные документы");
    if (decision !== "approved" && !comment) return;
    await run(() => moderationRepository.reviewVerification(item.id, decision, comment), "Результат проверки документов сохранён.");
  };
  const resolveReport = async (item: ModerationReport, action: "dismiss" | "hide_card" | "restore_card") => {
    const comment = note("Комментарий к решению", action === "dismiss" ? "Нарушение не подтверждено" : "Решение принято по результатам жалобы");
    if (!comment) return;
    await run(() => moderationRepository.resolveReport(item.id, action, comment), "Жалоба обработана.");
  };
  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try { await action(); await refresh(); setNotice(success); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Операция не выполнена."); }
    finally { setBusy(false); }
  };
  const openDocument = async (path: string) => {
    try { window.open(await moderationRepository.documentUrl(path), "_blank", "noopener,noreferrer"); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Документ не открылся."); }
  };

  const workspace = data ?? { stats: { cards: 0, documents: 0, reports: 0, riskSignals: 0 }, cards: [], verifications: [], reports: [], audit: [] };
  const query = search.trim().toLocaleLowerCase();
  const matches = (...values: unknown[]) => values.join(" ").toLocaleLowerCase().includes(query);
  const reset = JSON.stringify([tab,search]);
  const cards = useRecordPage([...workspace.cards].filter(c=>matches(c.name,c.position,c.organization,c.phone,c.email,...c.riskSignals)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),reset);
  const documents = useRecordPage([...workspace.verifications].filter(c=>matches(c.name,c.profession,c.email,c.cardName)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),reset);
  const reports = useRecordPage([...workspace.reports].filter(c=>matches(c.cardName,c.reason,c.details,c.reporter)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),reset);
  const history = useRecordPage([...workspace.audit].filter(c=>matches(actionLabel(c.action),c.action,JSON.stringify(c.details))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),reset);
  return (
    <AdminShell compact title="Проверки и безопасность" description="Автоматические сигналы собираются в очередь. Окончательное решение принимает только главный администратор."
      actions={<button className="admin-toolbar-button" onClick={() => void refresh()} disabled={loading}><RefreshCw className={loading ? "spin" : ""} size={17} /> Обновить</button>}>
      <div className="admin-records-workspace moderation-workspace">
      {notice && <div className="admin-workspace-notice">{notice}</div>}
      <section className="moderation-stats">
        <Stat icon={BadgeCheck} label="Визитки" value={workspace.stats.cards} />
        <Stat icon={FileSearch} label="Документы" value={workspace.stats.documents} />
        <Stat icon={ShieldAlert} label="Жалобы" value={workspace.stats.reports} />
        <Stat icon={AlertTriangle} label="Сигналы риска" value={workspace.stats.riskSignals} warning />
      </section>
      <section className="moderation-console">
        <header className="moderation-tabs">
          <TabButton active={tab === "cards"} onClick={() => setTab("cards")} icon={BadgeCheck} text="Визитки" count={workspace.cards.length} />
          <TabButton active={tab === "documents"} onClick={() => setTab("documents")} icon={FileSearch} text="Документы" count={workspace.verifications.length} />
          <TabButton active={tab === "reports"} onClick={() => setTab("reports")} icon={ShieldAlert} text="Жалобы" count={workspace.reports.length} />
          <TabButton active={tab === "history"} onClick={() => setTab("history")} icon={History} text="История" count={workspace.audit.length} />
        </header>
        <div className="workspace-filter-bar"><label className="record-search"><Search size={16}/><input aria-label="Поиск проверок" placeholder="Имя, контакт или содержание" value={search} onChange={e=>setSearch(e.target.value)}/></label><span>{loading ? "Загрузка…" : `Найдено: ${{cards,documents,reports,history}[tab].pagination.total}`}</span></div>
        {tab === "cards" && <div className="moderation-list">{cards.items.map(card => (
          <details key={card.id} className="moderation-record"><summary><span>{card.name}</span><small>{card.position || card.organization || card.phone || card.email}</small><b>{card.riskSignals.length ? "Есть сигналы" : "На проверке"}</b></summary><article>
            <div className="moderation-main"><span className="moderation-avatar">{card.name?.[0] || "V"}</span><div><strong>{card.name}</strong><p>{card.position || "Должность не указана"} · {card.organization || "Без организации"}</p><small>{card.phone || card.email || "Контакт не указан"}</small></div></div>
            <div className="moderation-flags">{card.riskSignals.map(signal => <span key={signal}><AlertTriangle size={14} /> {signal}</span>)}{!card.riskSignals.length && <span className="safe"><ShieldCheck size={14} /> Автопроверка пройдена</span>}</div>
            <fieldset disabled={busy || loading} className="moderation-actions"><Link to={`/${card.slug}`} target="_blank"><ExternalLink size={16} /></Link><button className="approve" onClick={() => void reviewCard(card, "approved")}><Check size={16} /> Одобрить</button><button onClick={() => void reviewCard(card, "changes_requested")}>Исправить</button><button className="reject" onClick={() => void reviewCard(card, "rejected")}><X size={16} /> Отклонить</button></fieldset>
          </article></details>
        ))}{!cards.pagination.total && <Empty text="Новых визиток для проверки нет." />}</div>}
        {tab === "documents" && <div className="moderation-list">{documents.items.map(item => (
          <details key={item.id} className="moderation-record"><summary><span>{item.name}</span><small>{item.profession}</small><b>Подробнее</b></summary><article>
            <div className="moderation-main"><span className="moderation-avatar document"><FileSearch size={20} /></span><div><strong>{item.name}</strong><p>{item.profession || "Категория не указана"}{item.requiresLicense ? " · требуется лицензия" : ""}</p><small>{item.email} · файлов: {item.documentPaths.length}</small></div></div>
            <div className="moderation-documents">{item.documentPaths.map((path, index) => <button key={path} onClick={() => void openDocument(path)}><FileSearch size={15} /> Документ {index + 1}</button>)}</div>
            <fieldset disabled={busy || loading} className="moderation-actions"><button className="approve" onClick={() => void reviewVerification(item, "approved")}><Check size={16} /> Подтвердить</button><button onClick={() => void reviewVerification(item, "changes_requested")}>Запросить ещё</button><button className="reject" onClick={() => void reviewVerification(item, "rejected")}><X size={16} /> Отклонить</button></fieldset>
          </article></details>
        ))}{!documents.pagination.total && <Empty text="Заявок с документами нет." />}</div>}
        {tab === "reports" && <div className="moderation-list">{reports.items.map(item => (
          <details key={item.id} className="moderation-record"><summary><span>{item.cardName}</span><small>{item.reason}</small><b>Подробнее</b></summary><article>
            <div className="moderation-main"><span className="moderation-avatar report"><ShieldAlert size={20} /></span><div><strong>{item.cardName}</strong><p>{item.reason}</p><small>{item.reporter} · {new Date(item.createdAt).toLocaleString("ru-RU")}</small></div></div>
            <p className="moderation-report-text">{item.details || "Дополнительное описание не указано."}</p>
            <fieldset disabled={busy || loading} className="moderation-actions"><Link to={`/${item.cardSlug}`} target="_blank"><ExternalLink size={16} /></Link><button className="approve" onClick={() => void resolveReport(item, "dismiss")}>Отклонить жалобу</button><button className="reject" onClick={() => void resolveReport(item, "hide_card")}>Скрыть визитку</button></fieldset>
          </article></details>
        ))}{!reports.pagination.total && <Empty text="Необработанных жалоб нет." />}</div>}
        {tab === "history" && <div className="moderation-history">{history.items.map(item => <article key={item.id}><span><History size={16} /></span><div><strong>{actionLabel(item.action)}</strong><p>{String(item.details.note ?? item.details.reason ?? "Решение администратора")}</p><small>{new Date(item.createdAt).toLocaleString("ru-RU")}</small></div></article>)}{!history.pagination.total && <Empty text="История решений пока пуста." />}</div>}
        <RecordPagination {...{cards,documents,reports,history}[tab].pagination}/>
      </section>
      </div>
    </AdminShell>
  );
}

function Stat({ icon: Icon, label, value, warning=false }: { icon: typeof BadgeCheck; label: string; value: number; warning?: boolean }) {
  return <article className={warning ? "warning" : ""}><span><Icon size={20} /></span><div><strong>{value}</strong><small>{label}</small></div></article>;
}
function TabButton({ active, onClick, icon: Icon, text, count }: { active: boolean; onClick: () => void; icon: typeof BadgeCheck; text: string; count: number }) {
  return <button className={active ? "active" : ""} onClick={onClick}><Icon size={17} /> {text}<b>{count}</b></button>;
}
function Empty({ text }: { text: string }) { return <div className="moderation-empty"><ShieldCheck size={25} /><p>{text}</p></div>; }
function actionLabel(action: string) {
  if (action.includes("card")) return "Решение по визитке";
  if (action.includes("verification")) return "Проверка документов";
  if (action.includes("report")) return "Решение по жалобе";
  return "Действие администратора";
}

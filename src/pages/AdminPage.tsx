import {
  Activity,
  BadgeCheck,
  Banknote,
  BellRing,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  Rocket,
  ShoppingBag,
  UsersRound,
  WalletCards,
  QrCode
} from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router";
import AdminShell from "../components/admin/AdminShell";
import AdminFunnel from "../components/admin/AdminFunnel";
import { adminRepository, type AdminSnapshot, type LaunchPreview } from "../lib/adminRepository";
import { payAdminRepository } from "../lib/payRepository";

import "../components/admin/AdminRecords.css";
import "./AdminWorkspacePolish.css";

export default function AdminPage() {
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [preview, setPreview] = useState<LaunchPreview | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [payPending,setPayPending] = useState(0);
  const [confirmText, setConfirmText] = useState("");

  const refresh = async (success = "") => {
    setLoading(true);
    try {
      const [snapshot,pending]=await Promise.all([adminRepository.snapshot(),payAdminRepository.pendingCount().catch(()=>0)]);
      setData(snapshot);
      setPayPending(pending);
      setNotice(success);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Не удалось загрузить панель.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void refresh(); }, []);

  useEffect(() => {
    if (!previewOpen || data?.status !== "prelaunch") return;
    let active = true;
    setPreview(null);
    setPreviewError(false);
    void adminRepository.launchPreview().then(value => { if (active) setPreview(value); })
      .catch(() => { if (active) setPreviewError(true); });
    return () => { active = false; };
  }, [previewOpen, data]);
  const actions = data ? [
    { title: "Оплаты", text: "", count: data.pendingPayments, to: "/admin/payments", icon: Banknote, tone: "amber" },
    { title: "Визитки на проверке", text: "", count: data.pendingReviews, to: "/admin/moderation", icon: BadgeCheck, tone: "violet" },
    { title: "Вопросы пользователей", text: "", count: data.openTickets, to: "/admin/support", icon: BellRing, tone: "blue" },
    { title: "Заказы: печать и NFC", text: "", count: data.serviceOrders, to: "/admin/commerce", icon: ShoppingBag, tone: "green" },
    { title: "Vizora Pay", text: "", count: payPending, to: "/admin/pay", icon: QrCode, tone: "blue" }
  ] : [];
  const attention = actions.reduce((total, action) => total + action.count, 0);

  return (
    <AdminShell compact
      title="Главная"
      description="Решения, которые ждут вас, и короткая сводка."
      actions={<button className="admin-toolbar-button" onClick={() => void refresh()} disabled={loading}><RefreshCw className={loading ? "spin" : ""} size={16} /><span className="admin-btn-label">Обновить</span></button>}
    >
      <div className="admin-records-workspace ah">
      {notice && <div className="admin-workspace-notice">{notice}</div>}

      {!data && loading && <p role="status">Загружаем сводку…</p>}
      {data && <>
      <section className="ah-kpis">
        <Stat label="Пользователи" value={data.users} icon={UsersRound} />
        <Stat label="Визитки" value={data.cards} icon={WalletCards} hint={`${data.publicCards} опубл.`} />
        <Stat label="Просмотры" value={data.views} icon={Activity} />
        <Stat label="Доход" value={`${data.revenue.toLocaleString("ru-RU")} с.`} icon={Banknote} />
      </section>

      <section className="ah-block">
        <header><b>Требуют внимания</b>{attention > 0 ? <em className="hot">{attention}</em> : <em>всё сделано</em>}</header>
        <div className="ah-actions">
          {actions.map(({ title, count, to, icon: Icon, tone }) => (
            <Link to={to} key={to} className={count ? "has" : ""}>
              <span className={`ah-ico ${tone}`}><Icon size={16} /></span>
              <strong>{title}</strong>
              {count>0&&<b className="ah-attention-badge">{count}</b>}
              <ChevronRight size={15} />
            </Link>
          ))}
        </div>
      </section>

      <AdminFunnel />

      <p className="ah-auto"><CheckCircle2 size={14} /> Автоматически: писем в очереди {data.queuedEmails} · лидов {data.leads} · сотрудников {data.employees}</p>

      {data.status !== "live" && (
      <details onToggle={event => setPreviewOpen(event.currentTarget.open)} className="admin-disclosure dashboard-launch"><summary>Настройки запуска платформы</summary><section className="admin-command-panel admin-launch">
        <header><div><small>ОФИЦИАЛЬНЫЙ ЗАПУСК</small><h2>Очистка тестовых данных и старт</h2></div><Rocket size={22} /></header>
        <p>Перед запуском можно удалить тестовые записи. Администраторский аккаунт, настройки и справочники сохраняются.</p>
        {previewError && <p role="alert">Не удалось загрузить данные. Закройте и снова откройте раздел.</p>}
        <div className="admin-launch-counts">
          <span>Пользователи <b>{preview?.users ?? "—"}</b></span><span>Визитки <b>{preview?.cards ?? "—"}</b></span>
          <span>Организации <b>{preview?.organizations ?? "—"}</b></span><span>Заявки <b>{preview?.orders ?? "—"}</b></span>
        </div>
        <label>Для критического действия введите <b>ЗАПУСК VIZORA</b><input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} /></label>
        <div className="admin-launch-actions">
          <button type="button" className="danger" disabled={!preview || loading || confirmText !== "ЗАПУСК VIZORA"} onClick={async () => {
            if (!window.confirm("Удалить тестовые данные? Отменить действие будет невозможно.")) return;
            try { await adminRepository.clearPrelaunchData(confirmText); setConfirmText(""); await refresh("Тестовые данные удалены."); } catch (error) { setNotice(error instanceof Error ? error.message : "Ошибка очистки."); }
          }}>Удалить тестовые данные</button>
          <button type="button" disabled={!preview || loading || confirmText !== "ЗАПУСК VIZORA"} onClick={async () => {
            if (!window.confirm("Начать официальный запуск платформы?")) return;
            try { await adminRepository.startOfficialLaunch(confirmText); setConfirmText(""); await refresh("Официальный запуск выполнен."); } catch (error) { setNotice(error instanceof Error ? error.message : "Ошибка запуска."); }
          }}>Начать официальный запуск</button>
        </div>
      </section></details>
      )}
      </>}
      </div>
    </AdminShell>
  );
}

function Stat({ label, value, icon: Icon, hint }: { label: string; value: string | number; icon: ComponentType<{ size?: number }>; hint?: string }) {
  return <article><Icon size={15} /><strong>{typeof value === "number" ? value.toLocaleString("ru-RU") : value}</strong><small>{label}{hint ? ` · ${hint}` : ""}</small></article>;
}

import { Archive, ExternalLink, RefreshCw, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../components/admin/AdminShell";
import { signalAdminCountsChanged } from "../lib/adminNotificationRepository";
import { inviteRepository, type CardInvite } from "../lib/inviteRepository";
import "./AdminInvitesPage.css";

import RecordPagination, { useRecordPage } from "../components/admin/RecordPagination";
import "../components/admin/AdminRecords.css";
import "./AdminWorkspacePolish.css";

// The old request form is closed: new clients make the card and pay on /start.
// This page only keeps the history of earlier requests to look up and clean up.
const statusNames: Record<CardInvite["status"], string> = { new: "Без ответа", approved: "Создана", rejected: "Отклонена", claimed: "Зарегистрирован", expired: "Удалена" };
type Filter = "all" | "claimed" | "rejected" | "expired";

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
const Avatar = ({ inv, size = 36 }: { inv: CardInvite; size?: number }) => (
  <span className="inv-ava" style={{ width: size, height: size, fontSize: size * 0.36 }}>
    {inv.photo_data ? <img src={inv.photo_data} alt="" /> : initials(inv.full_name)}
  </span>
);

export default function AdminInvitesPage() {
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<CardInvite[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const refresh = async () => {
    setBusy("refresh");
    try { setRows(await inviteRepository.list()); setNotice(""); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Не удалось загрузить архив"); }
    finally { setBusy(""); signalAdminCountsChanged(); }
  };
  useEffect(() => { void refresh(); }, []);

  const counts = useMemo(() => rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {}), [rows]);
  const tabs = (["all", "claimed", "rejected", "expired"] as const).filter((k) => k === "all" || (counts[k] ?? 0) > 0);
  const q = search.trim().toLocaleLowerCase();
  const list = rows
    .filter((r) => (filter === "all" || r.status === filter) && [r.full_name, r.phone, r.profession, r.city, r.telegram, r.instagram].join(" ").toLocaleLowerCase().includes(q))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const page = useRecordPage(list, JSON.stringify([filter, search]));
  const open = rows.find((r) => r.id === openId) ?? null;
  const slugOf = (inv: CardInvite) => inv.cards?.slug ?? "";

  const remove = async (inv: CardInvite) => {
    const keepsCard = inv.status === "claimed";
    if (!window.confirm(`Удалить заявку ${inv.full_name} из архива?${keepsCard ? " Визитка останется у владельца." : ""}`)) return;
    setBusy(inv.id);
    try {
      await inviteRepository.remove(inv.id, "delete");
      setRows((all) => all.filter((r) => r.id !== inv.id));
      setOpenId(null);
      setNotice("Заявка удалена из архива");
    } catch (e) {
      setNotice(`Ошибка: ${e instanceof Error ? e.message : "не удалось"}`);
    } finally { setBusy(""); signalAdminCountsChanged(); }
  };

  return (
    <AdminShell compact
      title="Архив заявок"
      description="История заявок прежней формы. Новые клиенты оформляются сами — в разделе «Оплаты»."
      actions={<button className="admin-toolbar-button" disabled={busy === "refresh"} onClick={() => void refresh()}><RefreshCw className={busy === "refresh" ? "spin" : ""} size={16} /><span className="admin-btn-label">Обновить</span></button>}
    >
      <div className="admin-subpage inv-page admin-records-workspace invites-workspace">
        <div className="inv-tabs">
          {tabs.map((k) => (
            <button key={k} className={filter === k ? "active" : ""} onClick={() => setFilter(k)}>
              {k === "all" ? <><Archive size={13} /> Все</> : statusNames[k]} <b>{k === "all" ? rows.length : counts[k] ?? 0}</b>
            </button>
          ))}
        </div>

        {notice && <div className="inv-notice"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Скрыть"><X size={14} /></button></div>}

        <div className="workspace-filter-bar"><label className="record-search"><Search size={16} /><input aria-label="Поиск в архиве" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Имя, телефон, профессия или город" /></label><span>Найдено: {list.length}</span></div>
        <div className="workspace-list-panel"><ul className="inv-list">
          {list.length === 0 && <li className="inv-empty">Ничего не найдено.</li>}
          {page.items.map((inv) => (
            <li key={inv.id}>
              <button type="button" onClick={() => setOpenId(inv.id)}>
                <Avatar inv={inv} />
                <span className="inv-name"><b>{inv.full_name}</b><small>{inv.profession}{inv.city ? ` · ${inv.city}` : ""}</small></span>
                <span className={`inv-pill st-${inv.status}`}>{statusNames[inv.status]}</span>
                <time>{new Date(inv.created_at).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" })}</time>
              </button>
            </li>
          ))}
        </ul><RecordPagination {...page.pagination} /></div>
      </div>

      {open && (
        <div className="inv-modal-back" onClick={() => setOpenId(null)}>
          <div className="inv-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <button className="inv-close" onClick={() => setOpenId(null)} aria-label="Закрыть"><X size={18} /></button>
            <header>
              <Avatar inv={open} size={52} />
              <div><b>{open.full_name}</b><small>{open.profession}{open.city ? ` · ${open.city}` : ""}</small></div>
            </header>
            <div className="inv-tags"><span className={`inv-pill st-${open.status}`}>{statusNames[open.status]}</span><span className="inv-pill">{new Date(open.created_at).toLocaleDateString("ru-RU")}</span></div>
            <dl>
              <dt>Телефон</dt><dd>+{open.phone}</dd>
              {open.whatsapp && open.whatsapp !== open.phone && (<><dt>WhatsApp</dt><dd>+{open.whatsapp}</dd></>)}
              {open.telegram && (<><dt>Telegram</dt><dd>{open.telegram}</dd></>)}
              {open.instagram && (<><dt>Instagram</dt><dd>@{open.instagram.replace(/^@/, "")}</dd></>)}
              {open.about && (<><dt>О себе</dt><dd>{open.about}</dd></>)}
            </dl>
            <div className="inv-row small">
              {slugOf(open) && <a className="inv-btn" href={`/${slugOf(open)}`} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Открыть визитку</a>}
              <button className="inv-btn danger" disabled={busy === open.id} onClick={() => void remove(open)}><Trash2 size={15} /> Удалить из архива</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

import {
  Archive,
  Banknote,
  Building2,
  ContactRound,
  Headphones,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  QrCode
} from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router";
import BrandLogo from "../BrandLogo";
import { payAdminRepository } from "../../lib/payRepository";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { adminCountsChangedEvent, adminNotificationRepository, emptyAdminNavCounts } from "../../lib/adminNotificationRepository";
import "./AdminTypography.css";
import "./AdminCompact.css";
import AdminCardSound from "./AdminCardSound";

const navigation = [
  { to: "/admin", label: "Главная", icon: LayoutDashboard, end: true, count: "total" as const },
  { to: "/admin/accounts", label: "Аккаунты", icon: Building2, count: "accounts" as const },
  { to: "/admin/cards", label: "Визитки", icon: ContactRound, count: "cards" as const },
  { to: "/admin/invites", label: "Архив заявок", icon: Archive, count: "invites" as const },
  { to: "/admin/moderation", label: "Проверки", icon: ShieldCheck, count: "moderation" as const },
  { to: "/admin/payments", label: "Оплаты", icon: Banknote, count: "payments" as const },
  { to: "/admin/commerce", label: "Заказы", icon: ShoppingBag, count: "services" as const },
  { to: "/admin/support", label: "Поддержка", icon: Headphones, count: "support" as const },
  { to: "/admin/promo-posts", label: "Посты акции", icon: Megaphone }
];

export default function AdminShell({
  children,
  title,
  description,
  actions,
  compact = false
}: {
  children: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  const { profile, signOut } = useAdminAuth();
  const [counts, setCounts] = useState(emptyAdminNavCounts);
  const [payPending, setPayPending] = useState(0);
  const refreshCounts = useCallback(async () => {const [next,pay]=await Promise.all([adminNotificationRepository.counts(),payAdminRepository.pendingCount().catch(()=>0)]);setCounts(next);setPayPending(pay);}, []);

  useEffect(() => {
    if (window.location.pathname.startsWith("/admin/cards")) void adminNotificationRepository.markSeen("cards");
  }, []);

  useEffect(() => {
    void refreshCounts();
    const refresh = () => { if (!document.hidden) void refreshCounts(); };
    window.addEventListener(adminCountsChangedEvent, refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, 30_000);
    return () => {
      window.removeEventListener(adminCountsChangedEvent, refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    };
  }, [refreshCounts]);

  return (
    <main className={`admin-workspace${compact ? " admin-workspace-records" : ""}`}>
      <aside className="admin-workspace-sidebar">
        <Link to="/admin" className="admin-workspace-brand" aria-label="Vizora Control">
          <BrandLogo light festive={false} />
          <span>CONTROL</span>
        </Link>
        <div className="admin-workspace-role">
          <span><Settings2 size={16} /></span>
          <div><strong>Главный администратор</strong><small>Единый защищённый кабинет</small></div>
        </div>
        <nav aria-label="Разделы администратора">
          {navigation.map(({ to, label, icon: Icon, end, count }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} /><span>{label}</span>{count && counts[count] > 0 && <b className="admin-nav-badge">{counts[count] > 99 ? "99+" : counts[count]}</b>}
            </NavLink>
          ))}
          <NavLink to="/admin/pay"><QrCode size={18}/><span>Vizora Pay</span>{payPending>0&&<b className="admin-nav-badge">{payPending>99?"99+":payPending}</b>}</NavLink>
        </nav>
        <div className="admin-workspace-account">
          <span>{profile?.fullName?.slice(0, 1).toUpperCase() || "A"}</span>
          <div><strong>{profile?.fullName || "Администратор"}</strong><small>{profile?.email}</small></div>
          <button type="button" title="Выйти" onClick={() => void signOut()}><LogOut size={17} /></button>
        </div>
      </aside>

      <section className="admin-workspace-body">
        <div className="admin-mobile-bar">
          <Link to="/admin" aria-label="Vizora Admin"><BrandLogo light festive={false} /></Link>
          <span>ADMIN</span>
          <button type="button" onClick={() => void signOut()}><LogOut size={20} /><span>Выйти</span></button>
        </div>
        <header className="admin-workspace-header">
          <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
          <div className="admin-workspace-actions">{actions}<AdminCardSound /><Link to="/" target="_blank" className="admin-open-site">Открыть сайт</Link></div>
        </header>
        {children}
      </section>
    </main>
  );
}

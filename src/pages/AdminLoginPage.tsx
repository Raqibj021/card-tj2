import { LockKeyhole, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import BrandLogo from "../components/BrandLogo";
import { useAdminAuth } from "../context/AdminAuthContext";
import { adminSupabase } from "../lib/supabase";

import { loginDestination } from "../lib/loginDestination";

export default function AdminLoginPage() {
  const { user, isAdmin, loading } = useAdminAuth();
  const destination = loginDestination(useLocation().state?.from, "/admin", true);
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!loading && user && isAdmin) return <Navigate to={destination} replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adminSupabase) return setError("Сервер авторизации недоступен.");
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const { data, error: signInError } = await adminSupabase.auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password"))
    });
    if (signInError || !data.user) {
      setBusy(false);
      return setError("Неверная почта или пароль.");
    }
    const { data: account } = await adminSupabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    if (account?.role !== "admin") {
      await adminSupabase.auth.signOut();
      setBusy(false);
      return setError("Этот аккаунт не имеет доступа к администрированию.");
    }
    navigate(destination, { replace: true });
  };

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <BrandLogo light festive={false} />
        <span className="admin-login-mark"><ShieldCheck size={18} /> ЗАЩИЩЁННЫЙ ДОСТУП</span>
        <h1>Кабинет администратора</h1>
        <p>Вход доступен только главному администратору Vizora.</p>
        <form onSubmit={submit}>
          <label><span>Электронная почта</span><input name="email" type="email" autoComplete="username" required /></label>
          <label><span>Пароль</span><input name="password" type="password" autoComplete="current-password" minLength={8} required /></label>
          {error && <div className="admin-login-error">{error}</div>}
          <button type="submit" disabled={busy}><LockKeyhole size={18} />{busy ? "Проверяем…" : "Войти в кабинет"}</button>
        </form>
        <small>Пользовательские аккаунты здесь войти не могут.</small>
      </section>
    </main>
  );
}

import { ArrowRight, ChevronDown, Eye, EyeOff, Gift, Globe2, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import "./UserAuthPage.css";
import BrandLogo from "../components/BrandLogo";
import { isUnreliableMail, unreliableMailNotice } from "../lib/mailDomains";
import SocialAuthButtons from "../components/SocialAuthButtons";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { promoRepository } from "../lib/promoRepository";
import { loginDestination } from "../lib/loginDestination";
import { authRedirectUrl } from "../lib/siteUrl";
import type { Language } from "../types/card";

const copy = {
  ru: {
    registerHero: "Создайте свою цифровую визитку", loginHero: "Ваша визитка в Vizora",
    heroText: "Обновляйте контакты в одном месте. По ссылке, QR-коду и NFC-карте всегда откроется актуальная визитка.",
    launch: "Стартовая акция", launchText: "Первые 50 подтверждённых личных пользователей — бесплатно на 1 год и NFC-карта Vizora в подарок. Организации в акции не участвуют.",
    register: "Регистрация", login: "Вход",
    registerIntro: "Выберите способ регистрации, чтобы создать визитку.", loginIntro: "Войдите, чтобы управлять своей визиткой.",
    fullName: "Имя и фамилия *", fullNamePlaceholder: "Ваше полное имя", email: "Электронная почта *", password: "Пароль *", byEmail: "Регистрация по почте и паролю", loginByEmail: "Вход по почте и паролю", passwordPlaceholder: "Минимум 8 символов",
    consent: "Я принимаю правила платформы и подтверждаю, что регистрирую собственные данные.", wait: "Подождите…", create: "Создать аккаунт", enter: "Войти",
    hasAccount: "Уже есть аккаунт?", noAccount: "Ещё нет аккаунта?", registerLink: "Зарегистрироваться", forgot: "Забыли пароль?",
    checkEmail: "Мы отправили шестизначный код на вашу электронную почту.", codeTitle: "Подтвердите почту", codeText: "Введите шестизначный код, отправленный на",
    codeLabel: "Код подтверждения", confirmCode: "Подтвердить код", resendCode: "Отправить код повторно", resendIn: "Повторная отправка через", seconds: "сек.", changeEmail: "Указать другую почту",
    invalidCode: "Код неверный или истёк. Проверьте код либо запросите новый.", codeResent: "Новый код отправлен.", unavailable: "Вход временно недоступен. Обновите страницу и попробуйте снова.",
    invalidLogin: "Неверная электронная почта или пароль. Проверьте данные либо восстановите пароль.", unconfirmed: "Электронная почта ещё не подтверждена. Откройте письмо с кодом подтверждения."
  },
  tj: {
    registerHero: "Визиткаи рақамии худро созед", loginHero: "Визиткаи шумо дар Vizora",
    heroText: "Маълумоти тамосро дар як ҷо нав кунед. Пайванд, рамзи QR ва корти NFC ҳамеша визиткаи навшударо мекушоянд.", launch: "Иқдоми оғози платформа", launchText: "Барои 50 корбари шахсии аввал пас аз тасдиқ — 1 сол ройгон ва корти NFC-и Vizora ҳамчун тӯҳфа. Ташкилотҳо дар иқдом иштирок намекунанд.",
    register: "Бақайдгирӣ", login: "Воридшавӣ", registerIntro: "Барои сохтани визитка тарзи бақайдгириро интихоб кунед.", loginIntro: "Барои идора кардани визиткаи худ ворид шавед.",
    fullName: "Ному насаб *", fullNamePlaceholder: "Ному насаби пурраи шумо", email: "Почтаи электронӣ *", password: "Рамз *", byEmail: "Бо почта ва рамз сабт шудан", loginByEmail: "Бо почта ва рамз ворид шудан", passwordPlaceholder: "На камтар аз 8 аломат", consent: "Ман қоидаҳои платформаро қабул мекунам ва дурустии маълумоти худро тасдиқ менамоям.",
    wait: "Интизор шавед…", create: "Сохтани ҳисоб", enter: "Ворид шудан",
    hasAccount: "Аллакай ҳисоб доред?", noAccount: "Ҳоло ҳисоб надоред?", registerLink: "Бақайдгирӣ", forgot: "Рамзро фаромӯш кардед?",
    checkEmail: "Мо рамзи шашрақамаро ба почтаи электронии шумо фиристодем.", codeTitle: "Почтаро тасдиқ намоед", codeText: "Рамзи шашрақамаро ворид кунед:", codeLabel: "Рамзи тасдиқ", confirmCode: "Тасдиқи рамз", resendCode: "Рамзро дубора фиристед", resendIn: "Ирсоли такрорӣ пас аз", seconds: "сон.", changeEmail: "Почтаи дигарро ворид кунед", invalidCode: "Рамз нодуруст аст ё муҳлаташ гузаштааст.", codeResent: "Рамзи нав фиристода шуд.", unavailable: "Воридшавӣ муваққатан дастнорас аст. Саҳифаро нав кунед.", invalidLogin: "Почтаи электронӣ ё рамз нодуруст аст.", unconfirmed: "Почтаи электронӣ ҳанӯз тасдиқ нашудааст."
  },
  en: {
    registerHero: "Create your digital business card", loginHero: "Your card on Vizora", heroText: "Update your details in one place. Your link, QR code and NFC card will always open the latest version.", launch: "Launch offer", launchText: "The first 50 verified personal users receive one year free and a Vizora NFC card as a gift. Organizations are not included.",
    register: "Registration", login: "Sign in", registerIntro: "Choose how to sign up and create your card.", loginIntro: "Sign in to manage your digital card.", fullName: "Full name *", fullNamePlaceholder: "Your full name", email: "Email *", password: "Password *", byEmail: "Sign up with email and password", loginByEmail: "Sign in with email and password", passwordPlaceholder: "At least 8 characters", consent: "I accept the platform rules and confirm that I am registering my own details.", wait: "Please wait…", create: "Create account", enter: "Sign in",
    hasAccount: "Already have an account?", noAccount: "Don’t have an account?", registerLink: "Register", forgot: "Forgot password?",
    checkEmail: "We sent a six-digit code to your email.", codeTitle: "Confirm your email", codeText: "Enter the six-digit code sent to", codeLabel: "Confirmation code", confirmCode: "Confirm code", resendCode: "Resend code", resendIn: "Resend available in", seconds: "sec.", changeEmail: "Use a different email", invalidCode: "The code is incorrect or has expired.", codeResent: "A new code has been sent.", unavailable: "Sign-in is temporarily unavailable. Refresh the page and try again.", invalidLogin: "Incorrect email or password. Check your details or recover your password.", unconfirmed: "Your email has not been confirmed yet."
  }
} as const;

function authMessage(error: unknown, language: Language) {
  const message = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error ?? "");
  const normalized = message.toLowerCase();
  const text = copy[language];
  if (normalized.includes("invalid login credentials")) return text.invalidLogin;
  if (normalized.includes("email not confirmed")) return text.unconfirmed;
  return message && message !== "[object Object]" ? message : text.unavailable;
}

export default function UserAuthPage({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const location = useLocation();
  const { language, setLanguage } = useApp();
  const { user, loading, refreshSession } = useAuth();
  const text = copy[language];
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showLaunchOffer, setShowLaunchOffer] = useState(false);

  // A new account goes straight to the card builder, already filled in with the
  // details just entered: people used to stop at the dashboard and never make a card.
  const destination =
    loginDestination(location.state?.from, isRegister ? (showLaunchOffer ? "/create" : "/start") : "/dashboard");

  const payAuth = destination.startsWith("/pay/");
  const payIntro = language==="ru"?"Войдите или создайте аккаунт для управления магазинами и NFC-табличками.":language==="tj"?"Барои идораи мағозаҳо ва лавҳаҳои NFC ворид ё сабт шавед.":"Sign in or create an account to manage your shops and NFC signs.";
  useEffect(() => {
    if (!loading && user) navigate(destination, { replace: true });
  }, [destination, loading, navigate, user]);

  useEffect(() => {
    if (resendCooldown < 1) return;
    const timer = window.setTimeout(() => setResendCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!isRegister || payAuth) return;
    let active = true;
    void promoRepository.status()
      .then((status) => { if (active) setShowLaunchOffer(status.remaining > 0); })
      .catch(() => { if (active) setShowLaunchOffer(false); });
    return () => { active = false; };
  }, [isRegister, payAuth]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) { setMessage(text.unavailable); return; }
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const fullName = String(data.get("fullName") ?? "").trim();
    if (isRegister && isUnreliableMail(email)) {
      setMessage(unreliableMailNotice[language]);
      return;
    }
    setBusy(true); setMessage("");
    try {
      if (isRegister) {
        const { data: result, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: authRedirectUrl(destination) } });
        if (error) throw error;
        if (!result.session) {
          setPendingEmail(email); setVerificationCode(""); setResendCooldown(60); setMessage(text.checkEmail); return;
        }
      } else {
        const { data: result, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (!result.session) throw new Error(text.unavailable);
      }
      const session = await refreshSession();
      if (!session) throw new Error(text.unavailable);
      navigate(destination, { replace: true });
    } catch (error) {
      setMessage(authMessage(error, language));
    } finally { setBusy(false); }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || verificationCode.length !== 6 || busy) return;
    setBusy(true); setMessage("");
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email: pendingEmail, token: verificationCode, type: "signup" });
      if (error || !data.session) throw error ?? new Error(text.invalidCode);
      await refreshSession();
      navigate(destination, { replace: true });
    } catch { setMessage(text.invalidCode); }
    finally { setBusy(false); }
  }

  async function resend() {
    if (!supabase || resendCooldown || busy) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: authRedirectUrl(destination) } });
    setBusy(false);
    if (error) setMessage(authMessage(error, language));
    else { setResendCooldown(60); setMessage(text.codeResent); }
  }

  return (
    <main className="auth-page user-auth">
      <section className="auth-side">
        <div className="auth-topbar"><Link to="/" aria-label="Vizora"><BrandLogo light /></Link><Language value={language} setValue={setLanguage} /></div>
        <div className="user-auth-hero">
          {!payAuth && <img src="/start/demo-card.webp" alt="" width="640" height="414" />}
          <h1>{payAuth ? "Vizora Pay" : isRegister ? text.registerHero : text.loginHero}</h1>
          <p>{payAuth ? payIntro : text.heroText}</p>
          {isRegister && !payAuth && showLaunchOffer && <div className="auth-gift"><Gift size={22} /><div><strong>{text.launch}</strong><span>{text.launchText}</span></div></div>}
        </div>
        <small>© {new Date().getFullYear()} Vizora.tj</small>
      </section>
      <section className="auth-form-wrap">
        <div className="auth-mobile-topbar"><Link to="/" className="auth-mobile-logo"><BrandLogo /></Link><Language value={language} setValue={setLanguage} /></div>
        <div className="auth-form-card" key={mode}>
          <h2>{pendingEmail ? text.codeTitle : isRegister ? text.register : text.login}</h2>
          <p>{pendingEmail ? <>{text.codeText} <strong>{pendingEmail}</strong></> : payAuth ? payIntro : isRegister ? text.registerIntro : text.loginIntro}</p>
          {!pendingEmail && <SocialAuthButtons language={language} next={destination} only={["google", "telegram"]} />}
          {pendingEmail ? (
            <form className="platform-form auth-code-form" onSubmit={verify}>
              <label><span>{text.codeLabel}</span><div className="auth-input"><Mail size={18} /><input className="auth-code-input" value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required autoFocus placeholder="000000" /></div></label>
              {message && <div className="auth-message" role="alert">{message}</div>}
              <button className="button button-primary button-large w-full" disabled={busy || verificationCode.length !== 6}>{busy ? text.wait : text.confirmCode}<ArrowRight size={18} /></button>
              <button type="button" className="button button-secondary w-full" disabled={busy || resendCooldown > 0} onClick={resend}>{resendCooldown ? `${text.resendIn} ${resendCooldown} ${text.seconds}` : text.resendCode}</button>
              <button type="button" className="auth-change-email" onClick={() => { setPendingEmail(""); setMessage(""); }}>{text.changeEmail}</button>
            </form>
          ) : (
            <details className="auth-email-details">
              <summary><Mail size={20} /><span>{isRegister ? text.byEmail : text.loginByEmail}</span><ChevronDown size={18} /></summary>
              <form className="platform-form" onSubmit={submit}>
                {isRegister && <label><span>{text.fullName}</span><div className="auth-input"><UserRound size={18} /><input name="fullName" required minLength={3} autoComplete="name" placeholder={text.fullNamePlaceholder} /></div></label>}
                <label><span>{text.email}</span><div className="auth-input"><Mail size={18} /><input name="email" type="email" required autoComplete="email" placeholder="name@example.com" /></div></label>
                <label><span>{text.password}</span><div className="auth-input"><LockKeyhole size={18} /><input name="password" type={showPassword ? "text" : "password"} required minLength={8} autoComplete={isRegister ? "new-password" : "current-password"} placeholder={text.passwordPlaceholder} /><button type="button" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword} aria-label={text.password}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
                {isRegister && <label className="consent-row"><input type="checkbox" required /><span>{text.consent}</span></label>}
                {message && <div className="auth-message" role="alert">{message}</div>}
                <button className="button button-primary button-large w-full" disabled={busy}>{busy ? text.wait : isRegister ? text.create : text.enter}<ArrowRight size={18} /></button>
              </form>
            </details>
          )}
          {!isRegister && <p className="auth-switch"><Link to="/forgot-password">{text.forgot}</Link></p>}
          <p className="auth-switch">{isRegister ? text.hasAccount : text.noAccount} <Link to={isRegister ? "/login" : "/register"} state={location.state}>{isRegister ? text.enter : text.registerLink}</Link></p>
        </div>
      </section>
    </main>
  );
}

function Language({ value, setValue }: { value: Language; setValue: (language: Language) => void }) {
  return <label className="auth-language"><Globe2 size={15} /><select value={value} aria-label="Language" onChange={(e) => setValue(e.target.value as Language)}><option value="ru">RU</option><option value="tj">TJ</option><option value="en">EN</option></select></label>;
}

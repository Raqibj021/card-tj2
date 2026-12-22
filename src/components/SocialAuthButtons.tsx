import { LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  SOCIAL_NEXT,
  loadTelegramLogin,
  signInWithSocial,
  signInWithTelegram,
  socialProviders,
  type SocialProvider,
  type TelegramAuthPayload
} from "../lib/socialAuth";
import type { Language } from "../types/card";

const copy = {
  ru: {
    divider: "или", google: "Продолжить с Google", facebook: "Продолжить с Facebook",
    telegram: "Продолжить с Telegram", loading: "Подключаем Telegram…", retry: "Подключить Telegram снова",
    cancel: "Отменить вход", waiting: "Подтвердите вход в Telegram",
    failed: "Не удалось войти. Попробуйте ещё раз или выберите другой способ.",
    unavailable: "Telegram не загрузился. Проверьте соединение или войдите по почте."
  },
  tj: {
    divider: "ё", google: "Идома бо Google", facebook: "Идома бо Facebook",
    telegram: "Идома бо Telegram", loading: "Пайвастшавӣ ба Telegram…", retry: "Пайвасти дубора ба Telegram",
    cancel: "Бекор кардан", waiting: "Воридшавиро дар Telegram тасдиқ кунед",
    failed: "Ворид шудан муяссар нашуд. Дубора кӯшиш кунед ё роҳи дигарро интихоб намоед.",
    unavailable: "Telegram бор нашуд. Пайвасти интернетро санҷед ё бо почта ворид шавед."
  },
  en: {
    divider: "or", google: "Continue with Google", facebook: "Continue with Facebook",
    telegram: "Continue with Telegram", loading: "Connecting to Telegram…", retry: "Retry Telegram",
    cancel: "Cancel sign-in", waiting: "Confirm sign-in in Telegram",
    failed: "Sign-in failed. Please try again or choose another method.",
    unavailable: "Telegram could not load. Check your connection or use email."
  }
} as const;

function GoogleMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden focusable="false">
      <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.2-.4-4.7H24v8.9h11.8c-.5 2.8-2 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.4z" />
      <path fill="#34A853" d="M24 46c6 0 11-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.6-3.9-12.3-9.1H4.3v5.7C7.8 41 15.3 46 24 46z" />
      <path fill="#FBBC05" d="M11.7 28.1a13 13 0 0 1 0-8.2v-5.7H4.3a22 22 0 0 0 0 19.6l7.4-5.7z" />
      <path fill="#EA4335" d="M24 9.5c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C35 2.9 30 1 24 1 15.3 1 7.8 6 4.3 13.2l7.4 5.7C13.4 13.4 18.3 9.5 24 9.5z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden focusable="false">
      <path
        fill="#1877F2"
        d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.4c0-3.01 1.79-4.68 4.53-4.68 1.31 0 2.69.24 2.69.24v2.96h-1.52c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"
      />
    </svg>
  );
}

function TelegramMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden focusable="false">
      <circle cx="12" cy="12" r="12" fill="#2AABEE" />
      <path
        fill="#fff"
        d="M5.4 11.9c3.6-1.6 6-2.6 7.2-3.1 3.4-1.4 4.1-1.7 4.6-1.7.1 0 .3 0 .5.1.1.1.2.2.2.4v.3c-.2 1.8-.9 6.2-1.3 8.2-.2.9-.5 1.2-.8 1.2-.7.1-1.2-.4-1.8-.8-1-.7-1.6-1.1-2.6-1.8-1.1-.8-.4-1.2.2-1.9.2-.2 2.9-2.7 3-2.9v-.2c-.1-.1-.2 0-.3 0-.1 0-1.6 1-4.4 2.9-.4.3-.8.4-1.1.4-.4 0-1.1-.2-1.6-.4-.6-.2-1.1-.3-1.1-.7.1-.2.4-.4 1.3-.8z"
      />
    </svg>
  );
}

const marks = { google: <GoogleMark />, facebook: <FacebookMark />, telegram: <TelegramMark /> };

export default function SocialAuthButtons({
  language,
  next = SOCIAL_NEXT,
  only,
  onSignedIn
}: {
  language: Language;
  next?: string;
  only?: SocialProvider[];
  /** The start wizard stays on the page after Telegram verification. */
  onSignedIn?: () => void;
}) {
  const t = copy[language];
  const navigate = useNavigate();
  const shown = socialProviders.filter((provider) => !only || only.includes(provider));
  const hasTelegram = shown.includes("telegram");
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [failed, setFailed] = useState(false);
  const [botId, setBotId] = useState<number | null | undefined>();
  const [retry, setRetry] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const attempt = useRef(0);

  useEffect(() => {
    if (!hasTelegram) return;
    let active = true;
    const started = Date.now();
    let timer: number | undefined;
    const show = (id: number | null) => { if (active) setBotId(id); };
    void loadTelegramLogin().then((id) => {
      if (!active) return;
      if (id || retry > 0 || Date.now() - started > 8000) return show(id);
      // Recover once from a transient network failure. A manual retry stays
      // available if the network still cannot reach Telegram.
      timer = window.setTimeout(() => { void loadTelegramLogin().then(show); }, 750);
    });
    return () => { active = false; window.clearTimeout(timer); };
  }, [hasTelegram, retry]);

  useEffect(() => () => { attempt.current++; }, []);

  if (!shown.length) return null;

  const reset = (failure: boolean) => {
    attempt.current++;
    setBusy(null);
    setWaiting(false);
    setFailed(failure);
  };

  const start = (provider: SocialProvider) => {
    if (busy) return;
    setFailed(false);
    if (provider !== "telegram") {
      setBusy(provider);
      void signInWithSocial(provider, next).catch(() => reset(true));
      return;
    }
    const login = window.Telegram?.Login;
    if (!botId || !login?.auth) {
      setBotId(undefined);
      setRetry((value) => value + 1);
      return;
    }

    // A blocked popup can leave the widget without a callback. Let the user
    // cancel, and ignore any later response from the abandoned popup.
    const current = ++attempt.current;
    setBusy("telegram");
    setWaiting(true);
    try {
      login.auth({ bot_id: botId, request_access: "write", lang: language === "tj" ? "tg" : language }, (user) => {
        if (current !== attempt.current) return;
        setWaiting(false);
        if (!user) return reset(false);
        void signInWithTelegram(user as TelegramAuthPayload)
          .then(() => {
            if (current !== attempt.current) return;
            reset(false);
            if (onSignedIn) onSignedIn();
            else navigate(next, { replace: true });
          })
          .catch(() => reset(true));
      });
    } catch {
      reset(true);
    }
  };

  return (
    <div className="auth-social">
      <div className="auth-social-row">
        {shown.map((provider) => {
          const loading = provider === "telegram" && botId === undefined;
          const unavailable = provider === "telegram" && botId === null;
          return (
            <button key={provider} type="button" className="auth-provider" data-provider={provider}
              disabled={Boolean(busy) || loading} aria-busy={loading || busy === provider}
              onClick={() => start(provider)}>
              {marks[provider]}
              <span>{loading ? t.loading : unavailable ? t.retry : t[provider]}</span>
              {loading || busy === provider ? <LoaderCircle size={17} className="auth-spinner" /> : unavailable && <RefreshCw size={17} />}
            </button>
          );
        })}
      </div>
      {waiting && <p role="status">{t.waiting} <button type="button" onClick={() => reset(false)}>{t.cancel}</button></p>}
      {failed && <p role="alert">{t.failed}</p>}
      {!failed && hasTelegram && botId === null && <p role="status">{t.unavailable}</p>}
      <div className="auth-social-divider"><span>{t.divider}</span></div>
    </div>
  );
}

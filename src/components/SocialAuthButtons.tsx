import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  SOCIAL_NEXT,
  loadTelegramLogin,
  signInWithSocial,
  signInWithTelegram,
  socialProviders,
  type TelegramAuthPayload
} from "../lib/socialAuth";
import type { Language } from "../types/card";

/**
 * One row of equal icon buttons. Telegram's own widget is a wide pill of a
 * fixed shape, so the button here is ours and it calls Telegram.Login.auth —
 * the same popup, in a square that matches Google and Facebook.
 */

const copy = {
  ru: {
    divider: "или войдите через",
    google: "Войти через Google",
    facebook: "Войти через Facebook",
    telegram: "Войти через Telegram",
    failed: "Не удалось войти через этот сервис. Попробуйте ещё раз или используйте почту."
  },
  tj: {
    divider: "ё ворид шавед тавассути",
    google: "Ворид шудан бо Google",
    facebook: "Ворид шудан бо Facebook",
    telegram: "Ворид шудан бо Telegram",
    failed: "Ворид шудан тавассути ин хизмат нашуд. Бо почта кӯшиш кунед."
  },
  en: {
    divider: "or sign in with",
    google: "Sign in with Google",
    facebook: "Sign in with Facebook",
    telegram: "Sign in with Telegram",
    failed: "That service could not sign you in. Try again or use your email."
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
  onError,
  only,
  onSignedIn
}: {
  language: Language;
  next?: string;
  onError?: (message: string) => void;
  /** Show only these providers. The free wizard offers Telegram alone: it signs
   *  in through a popup, while the others navigate away and would take the
   *  half-filled form with them. */
  only?: ("google" | "facebook" | "telegram")[];
  /** Called instead of navigating, for a page that must stay where it is. */
  onSignedIn?: () => void;
}) {
  const t = copy[language];
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  const [ready, setReady] = useState<string[]>(socialProviders.filter((p) => p !== "telegram"));

  useEffect(() => {
    if (!socialProviders.includes("telegram")) return;
    let alive = true;
    // The Telegram button appears only once its popup can actually open, so a
    // misconfigured bot never leaves a button that goes nowhere.
    void loadTelegramLogin().then((ok) => {
      if (alive && ok) setReady(socialProviders);
    });
    return () => {
      alive = false;
    };
  }, []);

  const shown = only ? ready.filter((provider) => only.includes(provider as "google" | "facebook" | "telegram")) : ready;
  if (shown.length === 0) return null;

  const fail = () => {
    setBusy("");
    onError?.(t.failed);
  };

  const start = async (provider: "google" | "facebook") => {
    setBusy(provider);
    try {
      await signInWithSocial(provider, next);
    } catch {
      fail();
    }
  };

  const startTelegram = () => {
    const login = window.Telegram?.Login;
    if (!login) return fail();
    setBusy("telegram");
    login.auth({ bot_id: window.__vizoraTelegramBotId ?? 0, request_access: "write" }, (user) => {
      if (!user) return fail();
      void signInWithTelegram(user as TelegramAuthPayload)
        .then(() => (onSignedIn ? onSignedIn() : navigate(next, { replace: true })))
        .catch(fail);
    });
  };

  return (
    <div className="auth-social">
      <div className="auth-social-divider"><span>{t.divider}</span></div>
      <div className="auth-social-row">
        {shown.map((provider) => (
          <button
            key={provider}
            type="button"
            className="auth-social-icon"
            disabled={busy !== ""}
            aria-label={t[provider as keyof typeof marks]}
            title={t[provider as keyof typeof marks]}
            onClick={() => (provider === "telegram" ? startTelegram() : void start(provider as "google" | "facebook"))}
          >
            {marks[provider as keyof typeof marks]}
          </button>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  SOCIAL_NEXT,
  signInWithSocial,
  signInWithTelegram,
  socialProviders,
  telegramBot,
  type TelegramAuthPayload
} from "../lib/socialAuth";
import type { Language } from "../types/card";

const copy = {
  ru: {
    divider: "или",
    google: "Продолжить с Google",
    facebook: "Продолжить с Facebook",
    telegram: "Продолжить с Telegram",
    failed: "Не удалось войти через этот сервис. Попробуйте ещё раз или используйте почту."
  },
  tj: {
    divider: "ё",
    google: "Бо Google идома диҳед",
    facebook: "Бо Facebook идома диҳед",
    telegram: "Бо Telegram идома диҳед",
    failed: "Ворид шудан тавассути ин хизмат нашуд. Бо почта кӯшиш кунед."
  },
  en: {
    divider: "or",
    google: "Continue with Google",
    facebook: "Continue with Facebook",
    telegram: "Continue with Telegram",
    failed: "That service could not sign you in. Try again or use your email."
  }
} as const;

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden focusable="false">
      <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.2-.4-4.7H24v8.9h11.8c-.5 2.8-2 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.4z" />
      <path fill="#34A853" d="M24 46c6 0 11-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.6-3.9-12.3-9.1H4.3v5.7C7.8 41 15.3 46 24 46z" />
      <path fill="#FBBC05" d="M11.7 28.1a13 13 0 0 1 0-8.2v-5.7H4.3a22 22 0 0 0 0 19.6l7.4-5.7z" />
      <path fill="#EA4335" d="M24 9.5c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C35 2.9 30 1 24 1 15.3 1 7.8 6 4.3 13.2l7.4 5.7C13.4 13.4 18.3 9.5 24 9.5z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden focusable="false">
      <path
        fill="#1877F2"
        d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c-3.02 0-5.47 2.46-5.47 5.5v2.65h-3.4V24h3.4v-8.44H4.9"
      />
      <path
        fill="#1877F2"
        d="M12 0C5.37 0 0 5.4 0 12.07 0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.69.24 2.69.24v2.96h-1.52c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07 24 5.4 18.63 0 12 0z"
      />
    </svg>
  );
}

function TelegramMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden focusable="false">
      <circle cx="12" cy="12" r="12" fill="#2AABEE" />
      <path
        fill="#fff"
        d="M5.3 11.75c3.68-1.6 6.14-2.66 7.36-3.18 3.5-1.46 4.23-1.71 4.71-1.72.1 0 .34.03.49.16.13.1.17.25.18.36.02.1.04.35.02.54-.2 2.08-1.04 7.12-1.47 9.45-.18.98-.54 1.31-.88 1.35-.75.07-1.32-.5-2.04-.97-1.13-.74-1.77-1.2-2.87-1.92-1.27-.84-.45-1.3.28-2.05.19-.2 3.5-3.2 3.56-3.47a.26.26 0 0 0-.06-.23c-.07-.06-.18-.04-.26-.02-.11.02-1.93 1.23-5.45 3.61-.52.36-.98.53-1.4.52-.46-.01-1.35-.26-2.01-.48-.81-.26-1.45-.4-1.4-.85.03-.23.35-.47.95-.72z"
      />
    </svg>
  );
}

export default function SocialAuthButtons({
  language,
  next = SOCIAL_NEXT,
  onError
}: {
  language: Language;
  next?: string;
  onError?: (message: string) => void;
}) {
  const text = copy[language];
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string>("");

  if (!socialProviders.length) return null;

  const start = async (provider: "google" | "facebook") => {
    if (busy) return;
    setBusy(provider);
    try {
      await signInWithSocial(provider, next);
    } catch {
      setBusy("");
      onError?.(text.failed);
    }
  };

  return (
    <div className="auth-social">
      <div className="auth-social-divider">
        <span>{text.divider}</span>
      </div>
      {socialProviders.includes("google") && (
        <button type="button" className="auth-social-button" disabled={Boolean(busy)} onClick={() => void start("google")}>
          <GoogleMark />
          {text.google}
        </button>
      )}
      {socialProviders.includes("facebook") && (
        <button type="button" className="auth-social-button" disabled={Boolean(busy)} onClick={() => void start("facebook")}>
          <FacebookMark />
          {text.facebook}
        </button>
      )}
      {socialProviders.includes("telegram") && (
        <TelegramButton
          label={text.telegram}
          onFailure={() => onError?.(text.failed)}
          onSuccess={() => navigate(next, { replace: true })}
        />
      )}
    </div>
  );
}

function TelegramButton({
  label,
  onSuccess,
  onFailure
}: {
  label: string;
  onSuccess: () => void;
  onFailure: () => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const target = holder.current;
    if (!target || !telegramBot) return;
    const win = window as unknown as Record<string, unknown>;
    win.__vizoraTelegramAuth = (payload: TelegramAuthPayload) => {
      setBusy(true);
      void signInWithTelegram(payload)
        .then(() => onSuccess())
        .catch(() => onFailure())
        .finally(() => setBusy(false));
    };
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", telegramBot);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "12");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-request-access", "write");
    script.setAttribute("data-onauth", "__vizoraTelegramAuth(user)");
    target.appendChild(script);
    return () => {
      target.innerHTML = "";
      delete win.__vizoraTelegramAuth;
    };
  }, [onFailure, onSuccess]);

  return (
    <div className="auth-social-telegram">
      <span className="auth-social-telegram-label">
        <TelegramMark />
        {label}
      </span>
      <div ref={holder} aria-busy={busy} />
    </div>
  );
}

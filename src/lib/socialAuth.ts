import { authRedirectUrl } from "./siteUrl";
import { supabase } from "./supabase";

export type SocialProvider = "google" | "facebook" | "telegram";

const ORDER: SocialProvider[] = ["google", "facebook", "telegram"];

/**
 * Social sign-in is switched on per provider with VITE_AUTH_SOCIAL
 * (for example "google,facebook"). A provider stays hidden until it is both
 * listed here and configured in the Supabase dashboard, so the buttons never
 * lead to a dead end. Telegram additionally needs VITE_TELEGRAM_BOT.
 */
const requested = String(import.meta.env.VITE_AUTH_SOCIAL ?? "")
  .toLowerCase()
  .split(/[,\s]+/)
  .filter(Boolean);

export const telegramBot = String(import.meta.env.VITE_TELEGRAM_BOT ?? "")
  .trim()
  .replace(/^@/, "");

export const socialProviders = ORDER.filter(
  (provider) =>
    requested.includes(provider) && (provider !== "telegram" || telegramBot !== "")
);

/** Where a social sign-in lands: straight in the card builder, already filled in. */
export const SOCIAL_NEXT = "/create";

declare global {
  interface Window {
    Telegram?: {
      Login?: {
        auth: (
          options: { bot_id: number; request_access?: string; lang?: string },
          callback: (user: unknown) => void
        ) => void;
      };
    };
  }
}

let telegramLogin: Promise<number | null> | undefined;
const timeout = 20000;
let knownBotId: number | undefined;

function loadWidget() {
  if (window.Telegram?.Login?.auth) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    const complete = () => {
      window.clearTimeout(timer);
      script.onload = script.onerror = null;
      const ready = Boolean(window.Telegram?.Login?.auth);
      if (!ready) script.remove();
      resolve(ready);
    };
    const timer = window.setTimeout(complete, timeout);
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.onload = script.onerror = complete;
    document.head.appendChild(script);
  });
}

async function publicBotId() {
  if (knownBotId) return knownBotId;
  if (!supabase) return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    // Public metadata needs no cookies or session headers. A simple GET also
    // avoids an extra CORS round trip on a slow mobile connection.
    const result = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/telegram-auth", {
      credentials: "omit", signal: controller.signal
    });
    if (!result.ok) return null;
    const id = Number((await result.json())?.bot_id);
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    knownBotId = id;
    return id;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

// Preload both requirements in parallel so the popup can open synchronously
// from the click. Share in-flight work, but never cache a failed attempt.
export function loadTelegramLogin(): Promise<number | null> {
  if (!supabase || !telegramBot) return Promise.resolve(null);
  return telegramLogin ??= Promise.all([publicBotId(), loadWidget()])
    .then(([id, loaded]) => loaded ? id : null)
    .catch(() => null)
    .then((id) => {
      if (!id) telegramLogin = undefined;
      return id;
    });
}

export async function signInWithSocial(provider: "google" | "facebook", next = SOCIAL_NEXT) {
  if (!supabase) throw new Error("unavailable");
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: authRedirectUrl(next) }
  });
  if (error) throw error;
}

export interface TelegramAuthPayload {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
}

/**
 * Telegram is not a Supabase provider. The widget's payload is verified by the
 * telegram-auth edge function, which answers with a one-time token this client
 * exchanges for a normal Supabase session.
 */
export async function signInWithTelegram(payload: TelegramAuthPayload) {
  if (!supabase) throw new Error("unavailable");
  const { data, error } = await supabase.functions.invoke<{ token_hash?: string; error?: string }>(
    "telegram-auth",
    { body: payload }
  );
  if (error) throw error;
  const tokenHash = data?.token_hash;
  if (!tokenHash) throw new Error(data?.error ?? "unavailable");
  const verified = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
  if (verified.error || !verified.data.session) throw verified.error ?? new Error("unavailable");
  return verified.data.session;
}

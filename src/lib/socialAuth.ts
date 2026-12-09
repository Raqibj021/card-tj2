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
    __vizoraTelegramBotId?: number;
  }
}

let telegramLogin: Promise<boolean> | null = null;

/**
 * Loads Telegram's widget script (it defines Telegram.Login.auth, the popup our
 * own button opens) and asks the edge function for the bot's public id. The
 * numeric id is the part of the bot token before the colon; it is not secret,
 * but it lives beside the secret, so the server hands out just that half.
 */
export function loadTelegramLogin(): Promise<boolean> {
  if (telegramLogin) return telegramLogin;
  telegramLogin = (async () => {
    if (!supabase || telegramBot === "") return false;
    try {
      const { data } = await supabase.functions.invoke<{ bot_id?: number }>("telegram-auth", {
        method: "GET"
      });
      const botId = Number(data?.bot_id ?? 0);
      if (!botId) return false;
      window.__vizoraTelegramBotId = botId;
    } catch {
      return false;
    }
    if (!window.Telegram?.Login) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://telegram.org/js/telegram-widget.js?22";
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("script"));
        document.head.appendChild(script);
      }).catch(() => undefined);
    }
    return Boolean(window.Telegram?.Login);
  })();
  return telegramLogin;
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
  if (verified.error) throw verified.error;
  return verified.data.session;
}

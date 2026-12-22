import { supabase } from "./supabase";
import { createClient } from "@supabase/supabase-js";

interface Mini {
  initData: string;
  colorScheme: "dark" | "light";
  ready(): void;
  expand(): void;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(fn: () => void): void;
    offClick(fn: () => void): void;
  };
  openTelegramLink(url: string): void;
  isVersionAtLeast(v: string): boolean;
  requestContact(callback: (ok: boolean) => void): void;
  onEvent(event: string, cb: () => void): void;
  offEvent(event: string, cb: () => void): void;
}
export const mini = (window as unknown as { Telegram?: { WebApp?: Mini } })
  .Telegram?.WebApp;
export const inside = Boolean(mini?.initData);
async function invoke(action: string, binding?: string, code?: string, lang?: string) {
  if (!supabase || !mini?.initData) throw Error("unavailable");
  const { data, error } = await supabase.functions.invoke("telegram-auth", {
    body: { initData: mini.initData, action, binding, code, lang },
  });
  if (error || !data) throw Error("unavailable");
  return data;
}
export async function linked() {
  return (await invoke("status")).linked === true;
}
export async function requestCode(lang: string) {
  await invoke("request_code", undefined, undefined, lang);
}
let current: Promise<void> | undefined;
export function enter() {
  return (current ??= (async () => {
    const data = await invoke("login");
    if (!data.token_hash || !supabase) throw Error("unavailable");
    const result = await supabase.auth.verifyOtp({
      type: "email",
      token_hash: data.token_hash,
    });
    if (result.error || !result.data.session) throw Error("unavailable");
  })().catch((error) => {
    current = undefined;
    throw error;
  }));
}
export async function bind(email: string, password: string, code: string) {
  const auth = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
      import.meta.env.VITE_SUPABASE_ANON_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "vizora-link",
      },
    },
  ).auth;
  const { data, error } = await auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.session) throw Error("invalid");
  try {
    const r = await invoke("bind", data.session.access_token, code);
    if (!r.linked) throw Error("conflict");
  } finally {
    await auth.signOut({ scope: "local" });
  }
  current = undefined;
  await enter();
}
export async function contact() {
  if (!mini?.isVersionAtLeast("6.9")) return "";
  const ok = await new Promise<boolean>((resolve) =>
    mini.requestContact(resolve),
  );
  if (ok)
    for (let i = 0; i < 6; i++) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      const { phone } = await invoke("phone");
      if (phone) return String(phone);
    }
  return "";
}

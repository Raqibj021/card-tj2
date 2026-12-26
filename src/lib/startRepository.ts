import { supabase } from "./supabase";
import { createUuid } from "./id";

/** /start: form → account → draft card → plan → receipt → one review. */

export type StartPlan = "personal" | "specialist" | "pro";
export const START_PRICES = { personal: 20, specialist: 50, pro: 100, nfc: 45 } as const;
/** New Year promo: personal card for 5 somoni until 31 December (Dushanbe time). Server enforces the same rule. */
export const NEW_YEAR_PROMO_PRICE = 5;
export const newYearPromoActive = () => Date.now() < Date.parse("2027-01-01T00:00:00+05:00");
/** Personal plan price today. The server applies the same date, so the regular price returns by itself on 1 January. */
export const personalPrice = () => (newYearPromoActive() ? NEW_YEAR_PROMO_PRICE : START_PRICES.personal);
/** Festive look of the home page lasts a few days longer than the offer. */
export const newYearSeasonActive = () => Date.now() < Date.parse("2027-01-06T00:00:00+05:00");
/** NFC card price by quantity — same rule as public.nfc_unit_price on the server. */
export const nfcUnitPrice = (qty: number) => (qty >= 5 ? 38 : qty >= 3 ? 40 : 45);
/** Where the money goes. Shown with copy buttons on the payment step. */
export const WALLETS = { dc: "9762000160439435", alif: "929213537" } as const;

export interface StartCategory {
  id: string;
  slug: string;
  name: { ru: string; tj: string; en: string };
  requiresLicense: boolean;
}

export interface StartCard {
  id: string;
  slug: string;
  fullName: string;
  position: string;
  city: string;
  about: string;
  photo: string;
  contacts: Record<string, string>;
  language: string;
  theme: string;
  status: string;
  visibility: string;
}

export interface StartOrder {
  id: string;
  number: string;
  status: string;
  plan: string;
  amount: number;
  nfc: boolean;
  nfcAmount: number;
  rejection: string;
}

export interface StartState {
  signedIn: boolean;
  card: StartCard | null;
  order: StartOrder | null;
  referral: { friends: number; months: number };
}

export interface StartCardInput {
  fullName: string;
  profession: string;
  city: string;
  about: string;
  phone: string; // 992 + 9 digits
  whatsapp: string; // 992 + 9 digits, or "" when it is the same number
  telegram: string;
  instagram: string;
  tiktok: string;
  language: "tj" | "ru" | "en";
  design: string;
  photo: string; // public storage URL or ""
  slug: string;
  ref: string;
}

/** Server error codes that the page translates for the person. */
export type StartError =
  | "auth_required" | "bad_phone" | "bad_whatsapp" | "bad_profession" | "bad_name"
  | "no_card" | "category_required" | "receipt_type" | "receipt_size" | "bad_customer"
  | "unavailable" | "unknown";

const toError = (message: string): Error => {
  const text = message.toLowerCase();
  const known: StartError[] = ["auth_required", "bad_phone", "bad_whatsapp", "bad_profession", "no_card", "category_required"];
  const hit = known.find((code) => text.includes(code));
  if (hit) return new Error(hit);
  if (text.includes("имя и фамилию")) return new Error("bad_name");
  if (text.includes("телефон")) return new Error("bad_phone");
  if (text.includes("whatsapp")) return new Error("bad_whatsapp");
  if (text.includes("full name") || text.includes("sender name") || text.includes("invalid characters") || text.includes("valid phone")) return new Error("bad_customer");
  if (text.includes("not allowed on vizora")) return new Error("bad_profession");
  return new Error("unknown");
};

const asState = (raw: Record<string, unknown> | null): StartState => {
  const card = raw?.card as Record<string, unknown> | null | undefined;
  const order = raw?.order as Record<string, unknown> | null | undefined;
  const referral = (raw?.referral as Record<string, unknown> | undefined) ?? {};
  return {
    signedIn: Boolean(raw?.signedIn),
    card: card ? {
      id: String(card.id), slug: String(card.slug ?? ""), fullName: String(card.fullName ?? ""),
      position: String(card.position ?? ""), city: String(card.city ?? ""), about: String(card.about ?? ""),
      photo: String(card.photo ?? ""), contacts: (card.contacts as Record<string, string>) ?? {},
      language: String(card.language ?? ""), theme: String(card.theme ?? ""),
      status: String(card.status ?? ""), visibility: String(card.visibility ?? "")
    } : null,
    order: order ? {
      id: String(order.id), number: String(order.number ?? ""), status: String(order.status ?? ""),
      plan: String(order.plan ?? ""), amount: Number(order.amount ?? 0), nfc: Boolean(order.nfc),
      nfcAmount: Number(order.nfcAmount ?? 0), rejection: String(order.rejection ?? "")
    } : null,
    referral: { friends: Number(referral.friends ?? 0), months: Number(referral.months ?? 0) }
  };
};

const funnelSent = new Set<string>();
const funnelSession = () => {
  try {
    let id = sessionStorage.getItem("vizora.funnel");
    if (!id) { id = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, "").slice(0, 32); sessionStorage.setItem("vizora.funnel", id); }
    return id;
  } catch { return ""; }
};

export const startRepository = {
  /** Anonymous funnel step for the admin's conversion view; once per browser session and step. */
  track(step: "visit" | "started" | "form_done" | "code_sent" | "plans" | "pay" | "sent") {
    if (!supabase || funnelSent.has(step)) return;
    const session = funnelSession();
    if (!session) return;
    funnelSent.add(step);
    void supabase.rpc("track_start_step", { session, step_name: step }).then(() => undefined, () => undefined);
  },

  async state(): Promise<StartState | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("start_state");
    if (error) return null;
    return asState(data as Record<string, unknown>);
  },

  async categories(): Promise<StartCategory[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("profession_categories")
      .select("id, slug, name_ru, name_tj, name_en, requires_license")
      .eq("enabled", true)
      .order("created_at", { ascending: true });
    if (error) return [];
    return (data ?? []).map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      name: { ru: String(row.name_ru), tj: String(row.name_tj), en: String(row.name_en) },
      requiresLicense: Boolean(row.requires_license)
    }));
  },

  async saveCard(input: StartCardInput): Promise<{ cardId: string; slug: string; state: "created" | "updated" | "exists"; status: string }> {
    if (!supabase) throw new Error("unavailable");
    const { data, error } = await supabase.rpc("start_save_card", {
      p_full_name: input.fullName.trim(),
      p_profession: input.profession.trim(),
      p_city: input.city.trim(),
      p_about: input.about.trim(),
      p_phone: input.phone,
      p_whatsapp: input.whatsapp,
      p_telegram: input.telegram,
      p_instagram: input.instagram,
      p_tiktok: input.tiktok,
      p_language: input.language,
      p_design: input.design,
      p_photo: input.photo,
      p_slug: input.slug,
      p_ref: input.ref
    });
    if (error) throw toError(error.message);
    const row = data as Record<string, unknown>;
    return {
      cardId: String(row.card_id),
      slug: String(row.slug ?? ""),
      state: String(row.state) as "created" | "updated" | "exists",
      status: String(row.status ?? "")
    };
  },

  async submitPayment(input: {
    customerName: string;
    phone: string;
    plan: StartPlan;
    payerName: string;
    receiptFile: File;
    withNfc: boolean;
    /** chosen NFC designs with quantities */
    nfcItems?: { design: string; qty: number }[];
    categoryId: string | null;
  }): Promise<StartOrder> {
    if (!supabase) throw new Error("unavailable");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("auth_required");
    if (input.receiptFile.size > 5 * 1024 * 1024) throw new Error("receipt_size");
    if (!["image/png", "image/jpeg", "application/pdf"].includes(input.receiptFile.type)) throw new Error("receipt_type");

    const safeName = input.receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, "-") || "receipt";
    const receiptPath = `${auth.user.id}/${createUuid()}/${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from("payment-receipts")
      .upload(receiptPath, input.receiptFile, { upsert: false, contentType: input.receiptFile.type });
    if (uploadError) throw new Error("unknown");

    const { data, error } = await supabase.rpc("submit_start_payment", {
      customer_name: input.customerName.trim(),
      customer_phone: input.phone,
      selected_plan: input.plan,
      payment_sender_name: input.payerName.trim(),
      uploaded_receipt_path: receiptPath,
      with_nfc: input.withNfc,
      nfc_items: input.withNfc ? (input.nfcItems ?? []) : null,
      category_id: input.plan !== "personal" ? input.categoryId : null
    });
    if (error) {
      await supabase.storage.from("payment-receipts").remove([receiptPath]);
      throw toError(error.message);
    }
    const row = data as Record<string, unknown>;
    // The order may have existed already (a second tap): its own receipt stays,
    // so the copy uploaded just now is removed.
    if (String(row.receipt_path ?? "") !== receiptPath) {
      await supabase.storage.from("payment-receipts").remove([receiptPath]);
    }
    return {
      id: String(row.id), number: String(row.order_number ?? ""), status: String(row.status ?? ""),
      plan: String(row.plan_code ?? ""), amount: Number(row.amount_somoni ?? 0), nfc: Boolean(row.nfc_card),
      nfcAmount: Number(row.nfc_amount ?? 0), rejection: String(row.rejection_reason ?? "")
    };
  }
};

/** Guesses the directory category from the profession the person picked. */
export function guessCategorySlug(profession: string): string {
  const p = profession.toLowerCase();
  if (/юрист|ҳуқуқ|адвокат|нотариус|lawyer|attorney/.test(p)) return "law";
  if (/врач|доктор|духтур|табиб|стоматолог|медсестр|doctor|dentist|nurse/.test(p)) return "medicine";
  if (/перевод|тарҷум|translat|interpret/.test(p)) return "translation";
  if (/учител|преподав|муаллим|омӯзгор|репетитор|teacher|tutor/.test(p)) return "education";
  if (/ремонт|мастер|таъмир|усто|электрик|сантехник|repair|plumber|electrician/.test(p)) return "repair";
  if (/дизайн|фото|design|photo/.test(p)) return "photo-design";
  return "other";
}

/** Card page link that brings a friend: vizora.tj/start?ref=<own card slug>. */
export const referralLink = (slug: string) => `https://vizora.tj/start?ref=${encodeURIComponent(slug)}`;

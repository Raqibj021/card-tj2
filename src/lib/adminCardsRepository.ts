import { adminSupabase as supabase } from "./supabase";
import { signalAdminCountsChanged } from "./adminNotificationRepository";

export type AdminCardSummary = {
  id: string; ownerId: string; ownerName: string; ownerEmail: string; slug: string;
  fullName: string; position: string; organization: string; visibility: string;
  reviewStatus: string; language: string; views: number; photo: string; planExpiresAt: string | null;
  contactsCount: number; createdAt: string; updatedAt: string;
};

export type AdminCardDetails = AdminCardSummary & {
  ownerPhone: string; description: string; companyLogo: string;
  contacts: Record<string, string>; address: string; theme: string; template: string;
  verifiedAt: string | null;
  professionCategoryId: string; specialistTitle: string; specialistCity: string;
  specialistTags: string[]; specialistExperience: string; specialistSummary: string;
  specialistPlan: "specialist" | "pro"; specialistServiceArea: string;
  specialistConsultation: string; specialistPortfolio: string[];
};

export type AdminCardUpdate = {
  slug: string; fullName: string; position: string; organization: string;
  description: string; photo: string; companyLogo: string;
  contacts: Record<string, string>; address: string;
  language: string; theme: string; template: string;
  specialistTitle: string; specialistCity: string; specialistTags: string[];
  specialistExperience: string; specialistSummary: string;
  specialistServiceArea: string; specialistConsultation: string;
  specialistPortfolio: string[];
};

export type AdminCardWorkspace = {
  stats: { total: number; public: number; private: number; pending: number; approved: number; views: number };
  cards: AdminCardSummary[];
  accessHistory: Array<{
    id: number; cardId: string; cardName: string; cardSlug: string; adminName: string;
    adminEmail: string; reason: string; visibility: string; accessedAt: string;
  }>;
};

const empty: AdminCardWorkspace = {
  stats: { total: 0, public: 0, private: 0, pending: 0, approved: 0, views: 0 },
  cards: [],
  accessHistory: []
};

const countContacts = (contacts: unknown) =>
  Object.values((contacts && typeof contacts === "object" ? contacts : {}) as Record<string, unknown>)
    .filter((value) => typeof value === "string" && value.trim()).length;

const errorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) return String(error.message);
  return fallback;
};

async function loadDetailsDirectly(cardId: string): Promise<AdminCardDetails> {
  if (!supabase) throw new Error("Supabase не подключён.");
  const { data: row, error } = await supabase.from("cards").select("*").eq("id", cardId).single();
  if (error) throw new Error(errorMessage(error, "Не удалось прочитать визитку."));
  const { data: owner } = await supabase.from("profiles").select("full_name,email,phone").eq("id", row.owner_id).maybeSingle();
  const contacts = (row.contacts && typeof row.contacts === "object" ? row.contacts : {}) as Record<string, string>;
  return {
    id: String(row.id), ownerId: String(row.owner_id), ownerName: String(owner?.full_name ?? ""),
    ownerEmail: String(owner?.email ?? ""), ownerPhone: String(owner?.phone ?? ""), slug: String(row.slug ?? ""),
    fullName: String(row.full_name ?? ""), position: String(row.position ?? ""), organization: String(row.organization_name ?? ""),
    description: String(row.description ?? ""), photo: String(row.photo_path ?? ""), companyLogo: String(contacts.companyLogo ?? ""),
    contacts, address: String(row.address ?? ""), language: String(row.language ?? "ru"), theme: String(row.theme ?? "blue"),
    template: String(row.template ?? "executive"), visibility: String(row.visibility ?? "private"),
    reviewStatus: String(row.review_status ?? "draft"), views: Number(row.views ?? 0), planExpiresAt: row.plan_expires_at ? String(row.plan_expires_at) : null, verifiedAt: row.verified_at ? String(row.verified_at) : null,
    contactsCount: countContacts(contacts), createdAt: String(row.created_at ?? ""), updatedAt: String(row.updated_at ?? ""),
    professionCategoryId: String(row.profession_category_id ?? ""), specialistTitle: String(row.specialist_title ?? ""),
    specialistCity: String(row.specialist_city ?? ""), specialistTags: Array.isArray(row.specialist_tags) ? row.specialist_tags.map(String) : [],
    specialistExperience: String(row.specialist_experience ?? ""), specialistSummary: String(row.specialist_summary ?? ""),
    specialistPlan: row.specialist_plan === "pro" ? "pro" : "specialist", specialistServiceArea: String(row.specialist_service_area ?? ""),
    specialistConsultation: String(row.specialist_consultation ?? ""), specialistPortfolio: Array.isArray(row.specialist_portfolio) ? row.specialist_portfolio.map(String) : []
  };
}

async function loadWorkspaceDirectly(): Promise<AdminCardWorkspace> {
  if (!supabase) return empty;
  const { data: rows, error } = await supabase
    .from("cards")
    .select("id,owner_id,slug,full_name,position,organization_name,visibility,review_status,language,views,photo_path,contacts,created_at,updated_at,plan_expires_at")
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) throw error;

  const ownerIds = [...new Set((rows ?? []).map((row) => String(row.owner_id)))];
  const ownerMap = new Map<string, { full_name?: string; email?: string }>();
  if (ownerIds.length) {
    const { data: owners, error: ownersError } = await supabase
      .from("profiles")
      .select("id,full_name,email")
      .in("id", ownerIds);
    if (ownersError) throw ownersError;
    (owners ?? []).forEach((owner) => ownerMap.set(String(owner.id), owner));
  }

  const cards: AdminCardSummary[] = (rows ?? []).map((row) => {
    const owner = ownerMap.get(String(row.owner_id));
    return {
      id: String(row.id),
      ownerId: String(row.owner_id),
      ownerName: String(owner?.full_name ?? ""),
      ownerEmail: String(owner?.email ?? ""),
      slug: String(row.slug ?? ""),
      fullName: String(row.full_name ?? ""),
      position: String(row.position ?? ""),
      organization: String(row.organization_name ?? ""),
      visibility: String(row.visibility ?? "private"),
      reviewStatus: String(row.review_status ?? "draft"),
      language: String(row.language ?? "ru"),
      views: Number(row.views ?? 0), planExpiresAt: row.plan_expires_at ? String(row.plan_expires_at) : null,
      photo: String(row.photo_path ?? ""),
      contactsCount: countContacts(row.contacts),
      createdAt: String(row.created_at ?? ""),
      updatedAt: String(row.updated_at ?? "")
    };
  });

  return {
    stats: {
      total: cards.length,
      public: cards.filter((card) => ["public", "public_organization"].includes(card.visibility)).length,
      private: cards.filter((card) => !["public", "public_organization"].includes(card.visibility)).length,
      pending: cards.filter((card) => card.reviewStatus === "pending").length,
      approved: cards.filter((card) => card.reviewStatus === "approved").length,
      views: cards.reduce((sum, card) => sum + card.views, 0)
    },
    cards,
    accessHistory: []
  };
}

export const adminCardsRepository = {
  async uploadImage(cardId: string, kind: "photo" | "logo", file: File): Promise<string> {
    if (!supabase) throw new Error("Supabase не подключён.");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("Сначала войдите в кабинет администратора.");
    const extension = file.type.includes("png") ? "png" : file.type.includes("jpeg") ? "jpg" : "webp";
    const path = `${auth.user.id}/admin-cards/${cardId}/${kind}-${Date.now()}.${extension}`;
    const { error } = await supabase.storage.from("card-assets").upload(path, file, {
      contentType: file.type, cacheControl: "31536000", upsert: false
    });
    if (error) throw new Error(error.message || "Не удалось загрузить изображение.");
    return supabase.storage.from("card-assets").getPublicUrl(path).data.publicUrl;
  },
  async workspace(): Promise<AdminCardWorkspace> {
    if (!supabase) return empty;
    const { data, error } = await supabase.rpc("get_admin_cards_workspace");
    if (error) return loadWorkspaceDirectly();
    return { ...empty, ...(data as AdminCardWorkspace) };
  },
  async deleteForever(cardId: string): Promise<void> {
    if (!supabase) throw new Error("Supabase не подключён.");
    const { data, error } = await supabase.rpc("admin_delete_card_permanently", {
      target_card_id: cardId
    });
    if (error) throw error;
    const paths = Array.isArray(data) ? data.map(String).filter(Boolean) : [];
    if (paths.length > 0) {
      const { error: storageError } = await supabase.storage.from("card-assets").remove(paths);
      if (storageError) console.warn("Card files were not removed:", storageError.message);
    }
    signalAdminCountsChanged();
  },
  async review(cardId: string, decision: "approved" | "changes_requested" | "rejected", note = ""): Promise<void> {
    if (!supabase) throw new Error("Supabase не подключён.");
    const { error } = await supabase.rpc("admin_review_card", {
      target_card_id: cardId,
      decision,
      note
    });
    if (error) throw error;
    signalAdminCountsChanged();
  },
  async details(cardId: string, reason = "administrative_review"): Promise<AdminCardDetails> {
    if (!supabase) throw new Error("Supabase не подключён.");
    const { data, error } = await supabase.rpc("admin_open_card_details", {
      target_card_id: cardId,
      access_reason: reason
    });
    if (error) {
      try { return await loadDetailsDirectly(cardId); }
      catch (fallbackError) {
        throw new Error(`${errorMessage(error, "Ошибка защищённого запроса")}. ${errorMessage(fallbackError, "Резервное чтение также не выполнено")}`);
      }
    }
    return data as AdminCardDetails;
  },
  async update(cardId: string, changes: AdminCardUpdate): Promise<AdminCardDetails> {
    if (!supabase) throw new Error("Supabase не подключён.");
    const { data, error } = await supabase.rpc("admin_update_card", {
      target_card_id: cardId,
      changes
    });
    if (error) throw error;
    signalAdminCountsChanged();
    return data as AdminCardDetails;
  }
};

import { normalizeTranslations } from "./cardTranslations";
import { demoCards } from "../data/demo";
import type { CardDraft, DigitalCard } from "../types/card";
import { createUuid } from "./id";
import { supabase } from "./supabase";
import { inside } from "./telegramMini";

const STORAGE_KEY = "vizora.cards.v1";
const REMOVED_CARDS_KEY = "vizora.removed-cards.v1";
const isDemoCard = (card: DigitalCard) => card.id.startsWith("demo-");
export interface CardRepository {
  list(): DigitalCard[];
  getById(id: string): DigitalCard | undefined;
  getBySlug(slug: string): DigitalCard | undefined;
  save(draft: CardDraft, id?: string): Promise<DigitalCard>;
  remove(id: string): Promise<{ ok: boolean; message: string }>;
  incrementViews(id: string): void;
  trackAction(id: string, kind: "save" | "call" | "whatsapp" | "telegram" | "share"): void;
  getPublicBySlug(slug: string): Promise<DigitalCard | undefined>;
  listRemote(): Promise<DigitalCard[]>;
  requestPublication(id: string): Promise<{ ok: boolean; message: string }>;
}

const createId = createUuid;

class LocalStorageCardRepository implements CardRepository {
  private pendingRemoteSaves = new Set<Promise<DigitalCard | null | undefined>>();

  private removedIds() {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(REMOVED_CARDS_KEY) ?? "[]");
      return new Set<string>(Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : []);
    } catch {
      return new Set<string>();
    }
  }

  private markRemoved(id: string) {
    const removed = this.removedIds();
    removed.add(id);
    localStorage.setItem(REMOVED_CARDS_KEY, JSON.stringify([...removed]));
  }

  private unmarkRemoved(id: string) {
    const removed = this.removedIds();
    removed.delete(id);
    localStorage.setItem(REMOVED_CARDS_KEY, JSON.stringify([...removed]));
  }

  private async trackRemoteSave(card: DigitalCard) {
    const operation = this.saveRemote(card);
    this.pendingRemoteSaves.add(operation);
    try {
      return await operation;
    } finally {
      this.pendingRemoteSaves.delete(operation);
    }
  }

  private fromDatabase(row: Record<string, unknown>): DigitalCard {
    const contacts = (row.contacts ?? {}) as Partial<DigitalCard>;
    return {
      id: String(row.id),
      slug: String(row.slug),
      photo: String(row.photo_path ?? ""),
      companyLogo: String(contacts.companyLogo ?? ""),
      fullName: String(row.full_name ?? ""),
      position: String(row.position ?? ""),
      organization: String(row.organization_name ?? ""),
      description: String(row.description ?? ""),
      phone: contacts.phone ?? "",
      secondPhone: contacts.secondPhone ?? "",
      whatsapp: contacts.whatsapp ?? "",
      telegram: contacts.telegram ?? "",
      instagram: contacts.instagram ?? "",
      tiktok: contacts.tiktok ?? "",
      facebook: contacts.facebook ?? "",
      email: contacts.email ?? "",
      website: contacts.website ?? "",
      address: String(row.address ?? ""),
      language: (row.language as DigitalCard["language"]) ?? "ru",
      translations: normalizeTranslations(row.translations),
      theme: (row.theme as DigitalCard["theme"]) ?? "blue",
      template: (row.template as DigitalCard["template"]) ?? "executive",
      visibility: (row.visibility as DigitalCard["visibility"]) ?? "private",
      reviewStatus: (row.review_status as DigitalCard["reviewStatus"]) ?? "draft",
      trialExpiresAt: row.trial_expires_at ? String(row.trial_expires_at) : null,
      planExpiresAt: row.plan_expires_at ? String(row.plan_expires_at) : null,
      pendingClaim: Boolean(row.pending_claim),
      views: Number(row.views ?? 0),
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? new Date().toISOString())
      ,professionCategoryId: row.profession_category_id ? String(row.profession_category_id) : ""
      ,specialistTitle: String(row.specialist_title ?? "")
      ,specialistCity: String(row.specialist_city ?? "")
      ,specialistTags: Array.isArray(row.specialist_tags) ? row.specialist_tags.map(String) : []
      ,specialistExperience: String(row.specialist_experience ?? "")
      ,specialistSummary: String(row.specialist_summary ?? "")
      ,directoryHidden: Boolean(row.directory_hidden)
      ,directoryRemovedAt: row.directory_removed_at ? String(row.directory_removed_at) : null
      ,directoryFeaturedUntil: row.directory_featured_until ? String(row.directory_featured_until) : null
      ,specialistPlan: row.specialist_plan === "pro" ? "pro" : "specialist"
      ,specialistServiceArea: String(row.specialist_service_area ?? "")
      ,specialistConsultation: String(row.specialist_consultation ?? "")
      ,specialistPortfolio: Array.isArray(row.specialist_portfolio) ? row.specialist_portfolio.map(String) : []
    };
  }

  private assetPath(value: string) {
    if (!value) return "";
    try {
      const marker = "/storage/v1/object/public/card-assets/";
      const pathname = new URL(value).pathname;
      const index = pathname.indexOf(marker);
      return index === -1 ? "" : decodeURIComponent(pathname.slice(index + marker.length));
    } catch {
      return "";
    }
  }

  private async removeAssets(paths: string[]) {
    if (!supabase) return;
    const uniquePaths = [...new Set(paths.filter(Boolean))];
    if (uniquePaths.length) await supabase.storage.from("card-assets").remove(uniquePaths);
  }

  // Every upload for a card lives in `<ownerId>/<cardId>/`, so removing that
  // folder clears all photos and logos, including ones no longer referenced.
  private async removeCardFiles(ownerId: string, cardId: string) {
    if (!supabase) return;
    const folder = `${ownerId}/${cardId}`;
    const { data: entries, error } = await supabase.storage
      .from("card-assets")
      .list(folder, { limit: 1000 });
    if (error) {
      console.warn("Card files could not be listed:", error.message);
      return;
    }
    const paths = (entries ?? []).filter((entry) => entry.id).map((entry) => `${folder}/${entry.name}`);
    if (paths.length) {
      const { error: removeError } = await supabase.storage.from("card-assets").remove(paths);
      if (removeError) console.warn("Card files were not removed:", removeError.message);
    }
  }

  private async uploadAsset(
    userId: string,
    cardId: string,
    kind: "photo" | "logo",
    value: string
  ) {
    if (!supabase || !value.startsWith("data:")) return { url: value, path: "" };
    const response = await fetch(value);
    const blob = await response.blob();
    const extension = blob.type.includes("png") ? "png" : blob.type.includes("jpeg") ? "jpg" : "webp";
    const path = `${userId}/${cardId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const { error } = await supabase.storage
      .from("card-assets")
      .upload(path, blob, { upsert: false, contentType: blob.type, cacheControl: "31536000" });
    if (error) throw new Error(error.message || "Не удалось загрузить изображение.");
    return { url: supabase.storage.from("card-assets").getPublicUrl(path).data.publicUrl, path };
  }

  private async saveRemote(card: DigitalCard) {
    if (!supabase) return;
    if (this.removedIds().has(card.id)) return;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return null;

    const { data: existing, error: lookupError } = await supabase
      .from("cards")
      .select("id, photo_path, contacts")
      .eq("owner_id", auth.user.id)
      .maybeSingle();

    if (lookupError) throw new Error(lookupError.message);
    const remoteId = String(existing?.id ?? card.id);
    const oldContacts = (existing?.contacts ?? {}) as Record<string, unknown>;
    const [photoAsset, logoAsset] = await Promise.all([
      this.uploadAsset(auth.user.id, remoteId, "photo", card.photo),
      this.uploadAsset(auth.user.id, remoteId, "logo", card.companyLogo)
    ]);
    if (this.removedIds().has(card.id) || this.removedIds().has(remoteId)) {
      await this.removeAssets([photoAsset.path, logoAsset.path]);
      return;
    }
    const details = {
      slug: card.slug,
      full_name: card.fullName,
      position: card.position,
      organization_name: card.organization,
      description: card.description,
      photo_path: photoAsset.url.startsWith("http") ? photoAsset.url : null,
      contacts: {
        phone: card.phone,
        secondPhone: card.secondPhone,
        whatsapp: card.whatsapp,
        telegram: card.telegram,
        instagram: card.instagram,
        tiktok: card.tiktok,
        facebook: card.facebook,
        email: card.email,
        website: card.website,
        companyLogo: logoAsset.url.startsWith("http") ? logoAsset.url : ""
      },
      address: card.address,
      language: card.language,
      ...(card.translations !== undefined ? { translations: card.translations } : {}),
      theme: card.theme,
      template: card.template,
      updated_at: new Date().toISOString()
    };
    const cards = supabase.from("cards");
    const write = existing
      ? cards.update(details).eq("id", remoteId).eq("owner_id", auth.user.id)
      : cards.insert({ ...details, id: remoteId, owner_id: auth.user.id });
    const { data: saved, error: saveError } = await write.select("*").single();

    if (saveError || !saved) {
      await this.removeAssets([photoAsset.path, logoAsset.path]);
      throw new Error(saveError?.message || "Не удалось сохранить визитку.");
    }

    await this.removeAssets([
      photoAsset.path ? this.assetPath(String(existing?.photo_path ?? "")) : "",
      logoAsset.path ? this.assetPath(String(oldContacts.companyLogo ?? "")) : ""
    ]);

    const remoteCard = this.fromDatabase(saved);
    if (this.removedIds().has(card.id) || this.removedIds().has(remoteCard.id)) {
      await supabase.from("cards").delete().eq("owner_id", auth.user.id);
      return;
    }
    const localCards = this.read().filter((item) => item.id !== card.id && item.id !== remoteCard.id);
    this.write([remoteCard, ...localCards]);
    return remoteCard;
  }

  // Telegram WebViews can be shared across Telegram accounts on one device.
  // Keep customer cards in memory for this launch only.
  private miniCards: DigitalCard[] = [];
  private read(): DigitalCard[] {
    if (inside) return this.miniCards.slice();
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      this.write(demoCards);
      return demoCards;
    }

    try {
      const value: unknown = JSON.parse(stored);
      if (!Array.isArray(value)) return [];
      return value.filter(
        (card): card is DigitalCard =>
          Boolean(card) &&
          typeof card === "object" &&
          typeof (card as Partial<DigitalCard>).id === "string"
      );
    } catch {
      this.write(demoCards);
      return demoCards;
    }
  }

  private write(cards: DigitalCard[]) {
    if (inside) { this.miniCards = cards.slice(); return; }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  }

  list() {
    return this.read().sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  getById(id: string) {
    return this.read().find((card) => card.id === id);
  }

  getBySlug(slug: string) {
    return this.read().find(
      (card) => card.slug.toLowerCase() === slug.toLowerCase()
    );
  }

  async save(draft: CardDraft, id?: string) {
    const cards = this.read();
    const existing =
      (id ? cards.find((card) => card.id === id) : undefined) ??
      cards.find((card) => !isDemoCard(card));
    const timestamp = new Date().toISOString();
    const card: DigitalCard = {
      ...draft,
      id: existing?.id ?? createId(),
      views: existing?.views ?? 0,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      visibility: existing?.visibility ?? "private",
      reviewStatus: existing?.reviewStatus ?? "draft",
      trialExpiresAt: null
    };

    if (supabase) {
      const saved = await this.trackRemoteSave(card);
      if (saved) return saved;
      if (saved !== null || id) throw new Error("Не удалось сохранить визитку.");
    }

    const nextCards = existing
      ? cards.map((item) => (item.id === existing.id ? card : item))
      : [card, ...cards];
    this.write(nextCards);
    return card;
  }

  async remove(id: string) {
    if (!supabase || id.startsWith("demo-")) {
      this.markRemoved(id);
      this.write(this.read().filter((item) => item.id !== id));
      return { ok: true, message: "Визитка удалена навсегда." };
    }

    // Stop an already queued save from recreating the card while deletion is
    // being confirmed by the server.
    this.markRemoved(id);
    await Promise.allSettled([...this.pendingRemoteSaves]);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      this.write(this.read().filter((item) => item.id !== id));
      return { ok: true, message: "Визитка удалена с этого устройства." };
    }

    // A personal account has one server card. Delete by owner rather than by
    // the possibly stale local id, so a pending card cannot return on refresh.
    const { data: deleted, error } = await supabase
      .from("cards")
      .delete()
      .eq("owner_id", auth.user.id)
      .select("id");

    if (error) {
      this.unmarkRemoved(id);
      return {
        ok: false,
        message: error.message.includes("card_in_payment_review")
          ? "Оплата на проверке, поэтому визитку пока нельзя удалить. Дождитесь решения или измените её."
          : "Сервер не подтвердил удаление. Визитка сохранена — повторите попытку."
      };
    }

    // Files are removed only after the card row is gone, so a failed delete
    // never leaves a live card without its photo or logo.
    const deletedId = deleted?.[0]?.id as string | undefined;
    if (deletedId) await this.removeCardFiles(auth.user.id, deletedId);

    this.write(this.read().filter((item) => item.id !== id));
    return { ok: true, message: "Визитка и все её файлы удалены навсегда." };
  }

  incrementViews(id: string) {
    const cards = this.read();
    this.write(
      cards.map((card) =>
        card.id === id
          ? {
              ...card,
              views: card.views + 1
            }
          : card
      )
    );
    // a Supabase query only runs once something awaits it — without .then() the view was never sent
    if (supabase) void supabase.rpc("increment_card_views", { target_card_id: id }).then(() => undefined, () => undefined);
  }

  /** Counts what visitors do with a card (save, call, WhatsApp…), once per kind per visit. */
  trackAction(id: string, kind: "save" | "call" | "whatsapp" | "telegram" | "share") {
    try {
      const key = `vizora.action.${id}.${kind}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* storage can be unavailable */ }
    if (supabase) void supabase.rpc("record_card_event", { target_card_id: id, event_kind: kind }).then(() => undefined, () => undefined);
  }

  async getPublicBySlug(slug: string) {
    const local = this.getBySlug(slug);

    if (!supabase) {
      return local;
    }

    // A completed save must reach Supabase before the card page decides which
    // status is authoritative.
    await Promise.allSettled([...this.pendingRemoteSaves]);
    const { data: auth } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("cards")
      .select("*")
      .eq("slug", slug.toLowerCase())
      .maybeSingle();

    if (!error && data) {
      const remoteCard = this.fromDatabase(data);
      const next = this.read().filter(
        (item) => item.id !== remoteCard.id && item.slug.toLowerCase() !== slug.toLowerCase()
      );
      this.write([remoteCard, ...next]);
      return remoteCard;
    }

    if (!error) {
      const { data: employee, error: employeeError } = await supabase.rpc(
        "get_public_organization_employee",
        { target_slug: slug.toLowerCase() }
      );
      if (!employeeError && employee) {
        const value = employee as Record<string, unknown>;
        const organizationCard: DigitalCard = {
          id: String(value.id), slug: String(value.slug), photo: String(value.photo ?? ""),
          companyLogo: String(value.companyLogo ?? ""), fullName: String(value.fullName ?? ""),
          position: String(value.position ?? ""), organization: String(value.organization ?? ""),
          description: String(value.description ?? ""), phone: String(value.phone ?? ""),
          secondPhone: String(value.secondPhone ?? ""), whatsapp: String(value.whatsapp ?? ""),
          telegram: String(value.telegram ?? ""), instagram: String(value.instagram ?? ""), tiktok: String(value.tiktok ?? ""),
          facebook: String(value.facebook ?? ""), email: String(value.email ?? ""),
          website: String(value.website ?? ""), address: String(value.address ?? ""),
          language: (value.language as DigitalCard["language"]) ?? "ru",
          theme: (value.theme as DigitalCard["theme"]) ?? "teal",
          template: (value.template as DigitalCard["template"]) ?? "executive",
          visibility: "public_organization", reviewStatus: "approved", trialExpiresAt: null,
          views: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          organizationManaged: true
        };
        return organizationCard;
      }
    }

    // A temporary network or Supabase error must never erase the owner's
    // local draft. Hide it for this request, but keep it available for retry.
    if (error) return auth.user ? local : undefined;

    // For a signed-in owner, an absent/rejected server row must never be
    // resurrected from localStorage after an admin action or deletion.
    if (auth.user) {
      if (local && !isDemoCard(local)) {
        this.write(this.read().filter((item) => item.id !== local.id));
      }
      return undefined;
    }

    // Unapproved cards are available only to their authenticated owner through
    // Supabase RLS. Never expose a local draft to an anonymous visitor.
    return undefined;
  }

  async listRemote() {
    const removed = this.removedIds();
    const localUserCards = this.list().filter(
      (card) => !isDemoCard(card) && !removed.has(card.id)
    );
    if (!supabase) return localUserCards;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return inside ? [] : localUserCards;
    await Promise.allSettled([...this.pendingRemoteSaves]);
    const { data, error } = await supabase
      .from("cards")
      .select("*")
      .eq("owner_id", auth.user.id)
      .order("updated_at", { ascending: false });
    if (error) return [];
    const remoteCards = (data ?? [])
      .map((row) => this.fromDatabase(row))
      .filter((card) => !removed.has(card.id));
    const demo = this.read().filter(isDemoCard);
    this.write([...remoteCards, ...demo]);
    return remoteCards;
  }

  async requestPublication(id: string) {
    if (!supabase) return { ok: false, message: "Сервер временно недоступен." };
    const card = this.getById(id);
    if (!card) return { ok: false, message: "Визитка не найдена." };
    await this.saveRemote(card);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return { ok: false, message: "Сначала войдите в аккаунт." };
    const { data: remote } = await supabase
      .from("cards")
      .select("id")
      .eq("owner_id", auth.user.id)
      .maybeSingle();
    if (!remote) return { ok: false, message: "Не удалось синхронизировать визитку." };
    const { error } = await supabase.rpc("request_card_review", { target_card_id: remote.id });
    if (error) return { ok: false, message: error.message };
    this.write(this.read().map((item) =>
      item.id === card.id || item.id === remote.id
        ? { ...item, reviewStatus: "pending" }
        : item
    ));
    return { ok: true, message: "Визитка отправлена на проверку." };
  }
}

// Later this implementation can be replaced with SupabaseCardRepository
// without changing page components.
export const cardRepository: CardRepository =
  new LocalStorageCardRepository();

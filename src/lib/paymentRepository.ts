import { supabase } from "./supabase";
import { createUuid } from "./id";

export type PaymentStatus = "draft" | "payment_pending" | "payment_review" | "active" | "rejected" | "expired";

export interface PaymentRequest {
  id: string;
  organizationId?: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  plan: string;
  planCode: string;
  amount: number;
  payerName: string;
  receiptName: string;
  receiptPath?: string;
  status: PaymentStatus;
  createdAt: string;
}

const fromDatabase = (row: Record<string, unknown>): PaymentRequest => ({
  id: String(row.id),
  organizationId: row.organization_id ? String(row.organization_id) : undefined,
  orderNumber: String(row.order_number),
  customerName: String((row.customer_snapshot as Record<string, unknown> | null)?.fullName ?? ""),
  phone: String((row.customer_snapshot as Record<string, unknown> | null)?.phone ?? ""),
  plan: String(row.plan_code),
  planCode: String(row.plan_code),
  amount: Number(row.amount_somoni),
  payerName: String(row.payer_name ?? ""),
  receiptName: String(row.receipt_path ?? "").split("/").pop() ?? "",
  receiptPath: String(row.receipt_path ?? ""),
  status: row.status as PaymentStatus,
  createdAt: String(row.created_at)
});

export const paymentRepository = {
  listRemote: async () => {
    if (!supabase) throw new Error("Сервер оплаты временно недоступен.");
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => fromDatabase(row as Record<string, unknown>));
  },

  findCurrent: async (planCode: string, organizationId?: string) => {
    if (!supabase) throw new Error("Сервер оплаты временно недоступен.");
    let query = supabase
      .from("orders")
      .select("*")
      .eq("plan_code", planCode)
      .in("status", ["payment_pending", "payment_review", "active"])
      .order("created_at", { ascending: false });
    query = organizationId
      ? query.eq("organization_id", organizationId)
      : query.is("organization_id", null);
    const { data, error } = await query;
    if (error) throw error;
    const current = (data ?? []).find((row) => row.status === "active") ?? data?.[0];
    return current ? fromDatabase(current as Record<string, unknown>) : null;
  },

  /** Name and phone for the application, taken from the saved card, or from the organization and its owner's profile. */
  payerDetails: async (organizationId?: string): Promise<{ name: string; phone: string } | null> => {
    if (!supabase) return null;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return null;
    const uid = auth.user.id;
    const [card, profile, organization] = await Promise.all([
      supabase.from("cards").select("full_name,contacts").eq("owner_id", uid).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("profiles").select("full_name,phone").eq("id", uid).maybeSingle(),
      organizationId ? supabase.from("organizations").select("phone").eq("id", organizationId).maybeSingle() : null
    ]);
    const cardPhone = (card.data?.contacts as Record<string, unknown> | null)?.phone;
    const names = organizationId ? [profile.data?.full_name, card.data?.full_name] : [card.data?.full_name, profile.data?.full_name];
    const phones = organizationId ? [organization?.data?.phone, profile.data?.phone, cardPhone] : [cardPhone, profile.data?.phone];
    // the same rules as submit_payment_request
    const name = names.map((v) => String(v ?? "").trim().replace(/[’ʼ]/g, "'")).find((v) => /^[\p{L} .'-]{2,100}$/u.test(v));
    const phone = phones.map((v) => String(v ?? "").replace(/\D/g, "")).find((v) => v.length >= 9 && v.length <= 15);
    return name && phone ? { name, phone } : null;
  },

  /** Any failure counts as "has a card": the server makes the final check. */
  hasCard: async () => {
    if (!supabase) return true;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return true;
    const { data, error } = await supabase.from("cards").select("id").eq("owner_id", auth.user.id).limit(1);
    return !!error || (data ?? []).length > 0;
  },

  findPending: async (planCode: string, organizationId?: string) => {
    const current = await paymentRepository.findCurrent(planCode, organizationId);
    return current?.status === "payment_pending" || current?.status === "payment_review" ? current : null;
  },

  create: async (data: {
    customerName: string;
    phone: string;
    plan: string;
    planCode: string;
    payerName: string;
    receiptFile: File;
    organizationId?: string;
  }) => {
    if (!supabase) throw new Error("Сервер оплаты временно недоступен.");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("Сначала войдите в аккаунт.");
    const existingRequest = await paymentRepository.findCurrent(data.planCode, data.organizationId);
    if (existingRequest) return existingRequest;
    if (data.receiptFile.size > 5 * 1024 * 1024) throw new Error("Размер чека не должен превышать 5 МБ.");
    if (!["image/png", "image/jpeg", "application/pdf"].includes(data.receiptFile.type)) {
      throw new Error("Разрешены только JPG, PNG и PDF.");
    }

    const uploadId = createUuid();
    const safeName = data.receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const receiptPath = `${auth.user.id}/${uploadId}/${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from("payment-receipts")
      .upload(receiptPath, data.receiptFile, {
        upsert: false,
        contentType: data.receiptFile.type
      });
    if (uploadError) throw uploadError;

    const { data: inserted, error } = await supabase.rpc("submit_payment_request", {
      customer_name: data.customerName,
      customer_phone: data.phone,
      selected_plan: data.planCode,
      payment_sender_name: data.payerName,
      uploaded_receipt_path: receiptPath,
      target_organization_id: data.organizationId ?? null
    });
    if (error) {
      await supabase.storage.from("payment-receipts").remove([receiptPath]);
      if (error.message.toLowerCase().includes("already awaiting review")) {
        const pendingRequest = await paymentRepository.findPending(data.planCode, data.organizationId);
        if (pendingRequest) return pendingRequest;
      }
      throw new Error(error.message);
    }
    return fromDatabase(inserted as Record<string, unknown>);
  }
};

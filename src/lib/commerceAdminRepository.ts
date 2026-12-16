import { adminSupabase as supabase } from "./supabase";
import { signalAdminCountsChanged } from "./adminNotificationRepository";

export type AdminPayment = {
  id: string; orderNumber: string; planCode: string; amount: number; payerName: string;
  receiptPath: string; status: string; createdAt: string; reviewedAt?: string; activatedAt?: string;
  rejectionReason: string; adminNote: string; email: string; organization: string;
  /** set by the /start flow: an NFC card ordered with the plan */
  nfcCard?: boolean; nfcAmount?: number; nfcItems?: { design: string; qty: number }[]; total?: number; categoryName?: string;
  customer: { fullName?: string; phone?: string };
  cardId?: string; cardName?: string; cardSlug?: string; cardStatus?: string;
  documentPaths: string[]; verificationStatus?: string; requiresLicense?: boolean;
};
export type AdminServiceOrder = {
  id: string; orderNumber: string; customer: { fullName?: string; phone?: string };
  items: Array<{ title?: string; quantity?: number }>; total: number; status: string;
  paymentStatus: string; managerComment: string; createdAt: string;
};
export type AdminContract = {
  id: string; number: string; customer: { fullName?: string; phone?: string };
  services: string[]; total: number; status: string; createdAt: string;
};
export type CommerceWorkspace = {
  stats: { pendingPayments: number; activePlans: number; expiringPlans: number; tariffRevenue: number;
    serviceOrders: number; serviceRevenue: number; promoClaimed: number; promoLimit: number };
  payments: AdminPayment[]; serviceOrders: AdminServiceOrder[]; contracts: AdminContract[];
  history: Array<{ id: number; action: string; details: Record<string, unknown>; createdAt: string }>;
};

const empty: CommerceWorkspace = {
  stats: { pendingPayments: 0, activePlans: 0, expiringPlans: 0, tariffRevenue: 0, serviceOrders: 0, serviceRevenue: 0, promoClaimed: 0, promoLimit: 50 },
  payments: [], serviceOrders: [], contracts: [], history: []
};

export const commerceAdminRepository = {
  async workspace() {
    if (!supabase) return empty;
    const { data, error } = await supabase.rpc("get_admin_unified_commerce_workspace");
    if (error) throw new Error(error.message || "Не удалось загрузить заявки и оплаты.");
    return (data ?? empty) as CommerceWorkspace;
  },
  async receiptUrl(path: string) {
    if (!supabase || !path) throw new Error("Чек не найден");
    const { data, error } = await supabase.storage.from("payment-receipts").createSignedUrl(path, 300);
    if (error) throw error;
    return data.signedUrl;
  },
  async documentUrl(path: string) {
    if (!supabase || !path) throw new Error("Документ не найден");
    const { data, error } = await supabase.storage.from("verification-documents").createSignedUrl(path, 300);
    if (error) throw error;
    return data.signedUrl;
  },
  async approvePayment(id: string, note: string) {
    if (!supabase) throw new Error("Supabase не подключён");
    const { data, error } = await supabase.rpc("admin_approve_publication", { target_order_id: id, note });
    if (error) throw new Error(error.message || "Сервер не смог подтвердить оплату.");
    signalAdminCountsChanged();
    return data;
  },
  async rejectPayment(id: string, reason: string) {
    if (!supabase) throw new Error("Supabase не подключён");
    const { error } = await supabase.rpc("admin_reject_payment", { target_order_id: id, reason });
    if (error) throw new Error(error.message || "Сервер не смог отклонить оплату.");
    signalAdminCountsChanged();
  },
  async requestCardChanges(cardId: string, note: string) {
    if (!supabase) throw new Error("Supabase не подключён");
    const { error } = await supabase.rpc("admin_review_card", {
      target_card_id: cardId, decision: "changes_requested", note
    });
    if (error) throw new Error(error.message || "Не удалось запросить исправление визитки.");
    signalAdminCountsChanged();
  },
  async updateServiceOrder(id: string, status: string, paymentStatus: string, comment: string) {
    if (!supabase) throw new Error("Supabase не подключён");
    const { error } = await supabase.rpc("admin_update_service_order", {
      target_order_id: id, next_status: status, next_payment_status: paymentStatus, comment
    });
    if (error) throw error;
    signalAdminCountsChanged();
  },
  async updateContract(id: string, status: string) {
    if (!supabase) throw new Error("Supabase не подключён");
    const { error } = await supabase.rpc("admin_update_contract", { target_contract_id: id, next_status: status });
    if (error) throw error;
    signalAdminCountsChanged();
  }
};

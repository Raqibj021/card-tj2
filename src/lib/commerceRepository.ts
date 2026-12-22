import { supabase } from "./supabase";
import { createUuid } from "./id";

export interface OrderItem {
  id: string;
  title: string;
  category: "digital" | "design" | "print" | "materials" | "extras";
  quantity: number;
  unitPrice: number;
  imageKey?: string;
}

export interface CustomerDetails {
  fullName: string;
  organization?: string;
  phone: string;
  email: string;
  address?: string;
  taxId?: string;
  document?: string;
}

export type OrderStatus = "new" | "clarifying" | "approved" | "in_progress" | "ready" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "refunded";
export type ContractStatus = "draft" | "submitted" | "approved" | "signed" | "cancelled";

export interface ServiceOrderRecord {
  id: string;
  user_id: string;
  order_number: string;
  customer: CustomerDetails;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  manager_comment: string;
  created_at: string;
  admin_seen_at: string | null;
  archived_at: string | null;
  receipt_path?: string | null;
  payer_name?: string | null;
}

export interface ContractRecord {
  id: string;
  user_id: string;
  contract_number: string;
  customer_type: "individual" | "organization";
  customer: CustomerDetails;
  services: string[];
  total: number;
  status: ContractStatus;
  created_at: string;
}

export async function listServiceOrders(client = supabase): Promise<ServiceOrderRecord[]> {
  if (!client) return [];
  const { data, error } = await client
    .from("service_orders")
    .select("id,user_id,order_number,customer,items,total,status,payment_status,manager_comment,created_at,admin_seen_at,archived_at,receipt_path,payer_name")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ServiceOrderRecord[];
}

export async function listContracts(client = supabase): Promise<ContractRecord[]> {
  if (!client) return [];
  const { data, error } = await client
    .from("contracts")
    .select("id,user_id,contract_number,customer_type,customer,services,total,status,created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ContractRecord[];
}

export async function updateServiceOrder(
  id: string,
  values: Partial<Pick<ServiceOrderRecord, "status" | "payment_status" | "manager_comment" | "admin_seen_at" | "archived_at">>,
  client = supabase
) {
  if (!client) throw new Error("Supabase не подключён");
  const { error } = await client.from("service_orders").update(values).eq("id", id).select("id").single();
  if (error) throw error;
}

export async function updateContractStatus(id: string, status: ContractStatus, client = supabase) {
  if (!client) throw new Error("Supabase не подключён");
  const { error } = await client
    .from("contracts")
    .update({ status, accepted_at: status === "signed" ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw error;
}

export async function getCommerceStats(client = supabase) {
  if (!client) return { orders: 0, newOrders: 0, unpaid: 0, revenue: 0, contracts: 0 };
  const { data, error } = await client.rpc("get_commerce_admin_stats");
  if (error) throw error;
  return data as { orders: number; newOrders: number; unpaid: number; revenue: number; contracts: number };
}

export async function createServiceOrder(
  userId: string,
  customer: CustomerDetails,
  items: OrderItem[]
) {
  if (!supabase) throw new Error("Supabase не подключён");
  const totals = items.reduce(
    (sum, item) => ({ ...sum, [item.category]: sum[item.category] + item.unitPrice * item.quantity }),
    { digital: 0, design: 0, print: 0, materials: 0, extras: 0 }
  );
  const { data, error } = await supabase
    .from("service_orders")
    .insert({
      user_id: userId,
      customer,
      items,
      quantity: items.reduce((sum, item) => sum + item.quantity, 0),
      digital_total: totals.digital,
      design_total: totals.design,
      print_total: totals.print,
      materials_total: totals.materials,
      extras_total: totals.extras
    })
    .select("id, order_number, total")
    .single();
  if (error) throw error;
  return data;
}

export async function createContract(
  userId: string,
  customerType: "individual" | "organization",
  customer: CustomerDetails,
  services: string[],
  total: number,
  serviceOrderId?: string
) {
  if (!supabase) throw new Error("Supabase не подключён");
  const { data, error } = await supabase
    .from("contracts")
    .insert({
      user_id: userId,
      customer_type: customerType,
      customer,
      services,
      total,
      service_order_id: serviceOrderId || null
    })
    .select("id, contract_number, created_at")
    .single();
  if (error) throw error;
  return data;
}

/** Paid order: the receipt is uploaded, the server prices the items and saves the order as awaiting payment check. */
export async function submitServicePayment(
  customer: CustomerDetails,
  items: OrderItem[],
  payerName: string,
  receiptFile: File
) {
  if (!supabase) throw new Error("Supabase не подключён");
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("auth_required");
  if (receiptFile.size > 5 * 1024 * 1024) throw new Error("receipt_size");
  if (!["image/png", "image/jpeg", "application/pdf"].includes(receiptFile.type)) throw new Error("receipt_type");
  const safeName = receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, "-") || "receipt";
  const path = `${auth.user.id}/${createUuid()}/${safeName}`;
  const { error: uploadError } = await supabase.storage.from("payment-receipts").upload(path, receiptFile, { upsert: false, contentType: receiptFile.type });
  if (uploadError) throw new Error("upload_failed");
  const { data, error } = await supabase.rpc("submit_service_payment", {
    p_items: items.map(({ id, title, quantity, imageKey }) => ({ id, title, quantity, imageKey: imageKey ?? null })),
    p_customer: customer, p_payer: payerName, p_receipt: path
  });
  if (error) {
    await supabase.storage.from("payment-receipts").remove([path]);
    throw new Error(error.message);
  }
  return data as { id: string; order_number: string; total: number };
}

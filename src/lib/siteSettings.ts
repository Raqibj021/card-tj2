import { supabase } from "./supabase";

export type VisaSettings = { card: string; bank: string; holder: string };

export const siteSettings = {
  async visa(): Promise<VisaSettings> {
    if (!supabase) return { card: "", bank: "", holder: "" };
    const { data } = await supabase.from("site_settings").select("key,value").in("key", ["visa_card", "visa_bank", "visa_holder"]);
    const rows = (data ?? []) as unknown as { key: string; value: string }[];
    const m: Record<string, string> = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return { card: m.visa_card ?? "", bank: m.visa_bank ?? "", holder: m.visa_holder ?? "" };
  },
  async saveVisa(v: VisaSettings) {
    const rows = [{ key: "visa_card", value: v.card.replace(/\D/g, "") }, { key: "visa_bank", value: v.bank.trim() }, { key: "visa_holder", value: v.holder.trim() }];
    if (!supabase) throw new Error("Supabase недоступен");
    const { error } = await supabase.from("site_settings").upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
    if (error) throw error;
  }
};
export const formatCard = (n: string) => n.replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ");

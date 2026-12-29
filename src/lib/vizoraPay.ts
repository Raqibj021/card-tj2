/** Payment link formats and recipient rules. Pure functions, covered by tests/vizora-pay.test.mjs. */

/** DC Next transfer screen with the recipient filled in. The customer types only the amount. */
export function dcNextPaymentUrl(recipient: string): string {
  const account = recipient.trim();
  if (!/^\d{16}$/.test(account)) throw new Error("Enter a 16-digit recipient identifier");
  const url = new URL("https://pay.dc.tj/");
  url.search = new URLSearchParams({ a: account, s: "", c: "", f1: "133", FIELD2: "", FIELD3: "" }).toString();
  return url.toString();
}

/**
 * What a buyer's phone should open for DC. On Android it calls the DC Next app itself, using the same
 * app://dcwallet command that DC's own page uses, so pay.dc.tj is skipped. Without the app the browser
 * falls back to the normal DC page. Every other device gets that page directly.
 */
export function dcNextOpenUrl(recipient: string, userAgent: string): string {
  const page = dcNextPaymentUrl(recipient);
  if (!/Android/i.test(userAgent)) return page;
  const query = new URLSearchParams({ a: recipient.trim(), s: "", c: "", f1: "133", f2: "", f3: "" });
  return `intent://dcwallet/?${query}#Intent;scheme=app;package=tj.dc.next1;S.browser_fallback_url=${encodeURIComponent(page)};end`;
}

/** Opens the Alif app. Alif has no link with a filled-in number, so the number is copied first. */
export const ALIF_PAY_URL = "https://go.alif.mobi/yFVj/alifPay";

export type PayTariff = { first_bank: number; second_bank: number; next_bank: number };
export const DEFAULT_TARIFF: PayTariff = { first_bank: 100, second_bank: 30, next_bank: 10 };

/** Price of one sign with this many banks. The same rule is applied by pay_submit_order. */
export function signPrice(banks: number, tariff: PayTariff = DEFAULT_TARIFF): number {
  return Number(tariff.first_bank) + (banks >= 2 ? Number(tariff.second_bank) : 0) + Math.max(0, banks - 2) * Number(tariff.next_bank);
}

/** What a buyer sees after touching a sign: nothing set up, the bank itself, or the shop page with a choice. */
export function signOpens(banks: number, services: number): "empty" | "bank" | "page" {
  if (banks + services === 0) return "empty";
  return banks === 1 && services === 0 ? "bank" : "page";
}

/** Digits only; for Alif also drops the country code. */
export function normalizeRecipient(bank: string, value: string): string {
  if (bank === "dc") return value.replace(/[\s()-]/g, "");
  if (bank === "alif") {
    const digits = value.replace(/[\s()+-]/g, "");
    return digits.length > 9 ? digits.replace(/^(00)?992(?=\d{9}$)/, "") : digits;
  }
  return value.trim();
}

export function recipientReady(bank: string, value: string): boolean {
  if (bank === "dc") return /^\d{16}$/.test(value);
  if (bank === "alif") return /^\d{9}$/.test(value);
  return /^[\w+@. -]{4,80}$/.test(value);
}

/** 1234567812345678 → 1234 5678 1234 5678, 900112233 → 900 11 22 33 */
export function formatRecipient(bank: string, value: string): string {
  if (bank === "dc") return value.replace(/(\d{4})(?=\d)/g, "$1 ");
  if (bank === "alif") return [value.slice(0, 3), value.slice(3, 5), value.slice(5, 7), value.slice(7)].filter(Boolean).join(" ");
  return value;
}


/** Admin must see every submitted order, even before a receipt has been uploaded. */
export function matchesPayAdminOrderStatus(order:{kind:string;status:string;payment_status:string;price_tjs:number|null;delivered_at:string|null},filter:string):boolean {
 if(filter==="all")return true;
 if(filter==="new")return order.status==="new";
 if(order.status==="new"){
  if(order.kind==="bank_edit")return false;
  const key=order.payment_status==="review"?"review":order.payment_status==="rejected"?"rejected":order.price_tjs===null?"quote":order.payment_status==="awaiting"?"awaiting":"new";
  return filter===key;
 }
 const addon=["bank","bank_edit","service_card","service_reviews"].includes(order.kind);
 return filter===(order.delivered_at&&!addon?"delivered":order.status);
}

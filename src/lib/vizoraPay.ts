/** DC Next URL format supplied by merchant; device behavior requires testing. */
export function dcNextPaymentUrl(recipient: string): string {
  const account = recipient.trim();
  if (!/^\d{16}$/.test(account)) throw new Error("Enter a 16-digit recipient identifier");
  const url = new URL("https://pay.dc.tj/");
  url.search = new URLSearchParams({ a: account, s: "", c: "", f1: "133", FIELD2: "", FIELD3: "" }).toString();
  return url.toString();
}

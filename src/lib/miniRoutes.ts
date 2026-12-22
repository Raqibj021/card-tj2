// Menu URLs are public. Never interpret a query parameter as a redirect URL.
const destinations: Record<string, string> = {
  orders: "/dashboard/orders",
  support: "/support",
};
export function miniDestination(view: string) {
  return Object.hasOwn(destinations, view) ? destinations[view] : null;
}
const customerPages = new Set([
  "/telegram", "/start", "/dashboard/orders", "/dashboard/leads",
  "/support", "/notifications", "/services/nfc-cards", "/service-order",
  "/privacy", "/terms",
]);
export function allowedInMini(pathname: string, search: string) {
  const path = pathname.replace(/\/$/, "");
  if (path === "/create") return !!new URLSearchParams(search).get("edit");
  return customerPages.has(path) || /^\/card\/[^/]+$/.test(path);
}

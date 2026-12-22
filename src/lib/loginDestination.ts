/** Restore a route within the same account area, including order and filter parameters. */
export function loginDestination(from: unknown, fallback: string, admin = false) {
  if (typeof from !== "string" || !/^\/(?!\/)/.test(from) || /[\\\r\n]/.test(from)) return fallback;
  const url = new URL(from, "https://vizora.tj");
  if (url.pathname.startsWith("//") || url.origin !== "https://vizora.tj") return fallback;
  const path = url.pathname.replace(/\/$/, "");
  if ((path === "/admin" || path.startsWith("/admin/")) !== admin ||
      ["/login", "/register", "/admin/login"].includes(path)) return fallback;
  return url.pathname + url.search + url.hash;
}

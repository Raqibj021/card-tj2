// Shared by the React app and the standalone phone-contact service worker.
// Only a handle or a TikTok profile URL is a contact, never a video or a tracking link.
export function tiktokHandle(value) {
  const input = typeof value === "string" ? value.trim() : "";
  const match = /^(?:(?:https?:\/\/)?(?:(?:www|m)\.)?tiktok\.com\/@?|@?)([a-z0-9._]+)\/?(?:[?#][^\s]*)?$/i.exec(input);
  const handle = match?.[1] ?? "";
  return handle.endsWith(".") || !/[a-z0-9_]/i.test(handle) ? "" : handle;
}

export function tiktokUrl(value) {
  const handle = tiktokHandle(value);
  return handle ? "https://www.tiktok.com/@" + handle : "";
}

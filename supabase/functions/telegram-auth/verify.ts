const encode = (v: string) => new TextEncoder().encode(v);
export async function verifyLaunch(
  raw: string,
  token: string,
  now = Date.now() / 1000,
) {
  if (!token || !raw || raw.length > 16384) return null;
  const params = new URLSearchParams(raw);
  const hash = params.get("hash") || "";
  const date = Number(params.get("auth_date"));
  if (
    !/^[0-9a-f]{64}$/i.test(hash) ||
    !Number.isSafeInteger(date) ||
    date > now + 30 ||
    date < now - 300
  )
    return null;
  const keys = [...params.keys()];
  if (keys.length !== new Set(keys).size || keys.some((k) => !/^\w+$/.test(k)))
    return null;
  params.delete("hash");
  params.sort();
  const data = [...params].map(([k, v]) => k + "=" + v).join("\n");
  const algorithm = { name: "HMAC", hash: "SHA-256" };
  const seed = await crypto.subtle.importKey(
    "raw",
    encode("WebAppData"),
    algorithm,
    false,
    ["sign"],
  );
  const secret = await crypto.subtle.sign("HMAC", seed, encode(token));
  const key = await crypto.subtle.importKey("raw", secret, algorithm, false, [
    "verify",
  ]);
  const signature = Uint8Array.from(hash.match(/../g)!, (x) => parseInt(x, 16));
  if (!(await crypto.subtle.verify("HMAC", key, signature, encode(data))))
    return null;
  try {
    const user = JSON.parse(params.get("user") || "");
    if (!Number.isSafeInteger(user?.id) || user.id <= 0 || user.is_bot)
      return null;
    return {
      id: Number(user.id),
      first_name: String(user.first_name || ""),
      last_name: String(user.last_name || ""),
      username: String(user.username || ""),
      photo_url: String(user.photo_url || ""),
    };
  } catch {
    return null;
  }
}

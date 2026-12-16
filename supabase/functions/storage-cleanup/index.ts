import { createClient } from "npm:@supabase/supabase-js@2";

// Removes files of deleted cards through the Storage API. Called daily by pg_cron (run_storage_cleanup).
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const adminKey = () => {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
    return keys.default ?? Object.values(keys)[0];
  } catch { return undefined; }
};

// the cron secret may be set directly or inside the bundled MAIL_PROVIDER config, as for the mail worker
const setting = (name: string) => {
  const direct = Deno.env.get(name);
  if (direct) return direct;
  const raw = (Deno.env.get("MAIL_PROVIDER") ?? "").replaceAll("\\n", "\n");
  for (const line of raw.split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i > 0 && line.slice(0, i).trim() === name) return line.slice(i + 1).trim();
  }
  return undefined;
};

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const provided = request.headers.get("x-mail-worker-secret");
  const allowed = [setting("MAIL_CRON_SECRET"), setting("MAIL_WORKER_SECRET")].filter(Boolean);
  if (!provided || !allowed.includes(provided)) return json({ error: "Unauthorized" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const key = adminKey();
  if (!url || !key) return json({ error: "Not configured" }, 503);
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: rows, error } = await client.from("storage_cleanup_queue")
    .select("bucket,path,attempts").lt("attempts", 5).order("queued_at").limit(100);
  if (error) return json({ error: error.message }, 500);

  let removed = 0;
  const byBucket = new Map<string, { path: string; attempts: number }[]>();
  for (const row of rows ?? []) {
    const list = byBucket.get(row.bucket) ?? [];
    list.push({ path: row.path, attempts: row.attempts });
    byBucket.set(row.bucket, list);
  }
  for (const [bucket, items] of byBucket) {
    const { error: removeError } = await client.storage.from(bucket).remove(items.map((i) => i.path));
    if (removeError) {
      for (const item of items) {
        await client.from("storage_cleanup_queue").update({ attempts: item.attempts + 1, last_error: removeError.message.slice(0, 500) })
          .eq("bucket", bucket).eq("path", item.path);
      }
      continue;
    }
    // a path that was already gone counts as done too
    await client.from("storage_cleanup_queue").delete().eq("bucket", bucket).in("path", items.map((i) => i.path));
    removed += items.length;
  }
  return json({ claimed: rows?.length ?? 0, removed });
});

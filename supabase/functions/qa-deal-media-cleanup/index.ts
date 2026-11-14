import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
/**
 * QA utility — removes orphaned objects from the private `deal-media` bucket.
 *
 * Safety: an object is deleted ONLY when no row in `public.deals` references
 * it via `image_path`. Referenced media (active or historical) is never
 * touched. Dry-run by default.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const BUCKET = "deal-media";

async function walk(admin: any, prefix: string, out: string[]) {
  const { data, error } = await admin.storage.from(BUCKET).list(prefix, { limit: 1000 });
  if (error) throw new Error(error.message);
  for (const entry of data ?? []) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id === null) await walk(admin, path, out);
    else out.push(path);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const apply = body?.apply === true;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const objects: string[] = [];
    await walk(admin, "", objects);

    const { data: deals, error } = await admin.from("deals").select("image_path").not("image_path", "is", null);
    if (error) return json({ error: error.message }, 500);
    const referenced = new Set((deals ?? []).map((d: any) => d.image_path));

    const orphans = objects.filter((p) => !referenced.has(p));
    let removed: string[] = [];
    if (apply && orphans.length) {
      const del = await admin.storage.from(BUCKET).remove(orphans);
      if (del.error) return json({ error: del.error.message }, 500);
      removed = orphans;
    }

    return json({ objects: objects.length, referenced: referenced.size, orphans, removed, applied: apply });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});

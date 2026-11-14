import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
/**
 * DesiHerald Deals — D4.2 signed image URL broker.
 *
 * The `deal-media` bucket is private and stays private. `deals.image_path` is
 * the canonical, non-expiring value; this function mints a SHORT-LIVED signed
 * URL at read time for deals that are publicly visible right now
 * (`deals_public_v`), so imagery can never break because a stored URL expired.
 *
 * Contract:
 *  - input:  { dealIds: string[] }  (max 60 — one search page)
 *  - output: { urls: Record<dealId, string>, ttl: number }
 *  - one database read + one batch storage signing call per request (no N+1)
 *  - only deals visible in `deals_public_v` are ever signed
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const BUCKET = "deal-media";
const TTL_SECONDS = 60 * 60; // 1 hour — far longer than any client cache window
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body?.dealIds)
      ? [...new Set(body.dealIds.filter((v: unknown) => typeof v === "string" && UUID.test(v)))].slice(0, 60)
      : [];
    if (ids.length === 0) return json({ urls: {}, ttl: TTL_SECONDS });

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const { data, error } = await admin
      .from("deals_public_v")
      .select("id, image_path")
      .in("id", ids)
      .not("image_path", "is", null);
    if (error) return json({ error: error.message }, 500);

    const rows = (data ?? []) as { id: string; image_path: string }[];
    if (rows.length === 0) return json({ urls: {}, ttl: TTL_SECONDS });

    // One signing call for the whole page — deduped by path.
    const paths = [...new Set(rows.map((r) => r.image_path))];
    const signed = await admin.storage.from(BUCKET).createSignedUrls(paths, TTL_SECONDS);
    if (signed.error) return json({ error: signed.error.message }, 500);

    const byPath = new Map<string, string>();
    for (const s of signed.data ?? []) {
      if (s.signedUrl && s.path) byPath.set(s.path, s.signedUrl);
    }

    const urls: Record<string, string> = {};
    for (const r of rows) {
      const url = byPath.get(r.image_path);
      if (url) urls[r.id] = url;
    }

    return json({ urls, ttl: TTL_SECONDS });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});

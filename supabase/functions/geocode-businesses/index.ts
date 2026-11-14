import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
// Admin-only geocoding for directory listings.
// Uses the real address stored on the business record — never invents coordinates.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const MAPS_KEY = Deno.env.get("GOOGLE_MAPS_API_KEY");

type Body = { businessIds?: string[]; limit?: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) return json({ error: "Authentication required" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Invalid session" }, 401);

    const { data: isAdmin } = await admin.rpc("is_admin_user", { _user_id: userData.user.id });
    if (!isAdmin) return json({ error: "Administrator access required" }, 403);

    let body: Body = {};
    try { body = (await req.json()) as Body; } catch { /* empty body allowed */ }

    const limit = Math.min(Math.max(body.limit ?? 25, 1), 100);

    let q = admin
      .from("businesses")
      .select("id, name, address, city, state, zip, latitude, longitude")
      .is("latitude", null)
      .limit(limit);
    if (Array.isArray(body.businessIds) && body.businessIds.length > 0) {
      q = admin
        .from("businesses")
        .select("id, name, address, city, state, zip, latitude, longitude")
        .in("id", body.businessIds.slice(0, 100));
    }

    const { data: rows, error } = await q;
    if (error) return json({ error: error.message }, 500);

    const results: Record<string, unknown>[] = [];
    let geocoded = 0;
    let skipped = 0;

    for (const b of rows ?? []) {
      const parts = [b.address, b.city, b.state, b.zip].filter(Boolean);
      // Require at least street + city (or city + zip) to attempt a lookup.
      const usable = !!b.address && !!b.city;
      if (!usable) {
        skipped++;
        await admin.from("businesses").update({ geocode_status: "insufficient_address" }).eq("id", b.id);
        results.push({ id: b.id, name: b.name, status: "insufficient_address" });
        continue;
      }
      if (!MAPS_KEY) {
        skipped++;
        results.push({ id: b.id, name: b.name, status: "geocoder_unavailable" });
        continue;
      }

      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        parts.join(", ")
      )}&key=${MAPS_KEY}`;
      const res = await fetch(url);
      const payload = await res.json();
      const hit = payload?.results?.[0];

      if (payload?.status !== "OK" || !hit) {
        await admin.from("businesses").update({ geocode_status: "failed" }).eq("id", b.id);
        results.push({ id: b.id, name: b.name, status: "failed", detail: payload?.status });
        continue;
      }

      await admin
        .from("businesses")
        .update({
          latitude: hit.geometry?.location?.lat ?? null,
          longitude: hit.geometry?.location?.lng ?? null,
          formatted_address: hit.formatted_address ?? null,
          geocode_precision: hit.geometry?.location_type ?? null,
          geocode_status: "geocoded",
          geocoded_at: new Date().toISOString(),
        })
        .eq("id", b.id);

      await admin.from("admin_audit_log").insert({
        actor_id: userData.user.id,
        action: "geocoded",
        module: "directory",
        record_table: "businesses",
        record_id: b.id,
      });

      geocoded++;
      results.push({ id: b.id, name: b.name, status: "geocoded" });
    }

    return json({ processed: rows?.length ?? 0, geocoded, skipped, results });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});

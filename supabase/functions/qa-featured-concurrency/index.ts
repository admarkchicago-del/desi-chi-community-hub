import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
// Temporary QA harness for D9: proves Featured inventory cannot be oversold.
//
// Sets a City x Category market to exactly ONE remaining position, fires two
// simultaneous reservations for two different businesses, and asserts that
// exactly one succeeds. Cleans up after itself.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body, null, 2), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    // Two published businesses that share a city + category market.
    const { data: rows, error } = await admin
      .from("businesses")
      .select("id,name,city,state,category,primary_category_id")
      .in("status", ["approved", "published"])
      .not("primary_category_id", "is", null)
      .limit(500);
    if (error) throw error;

    if ((rows?.length ?? 0) < 2) return json({ ok: false, reason: "need two published listings" }, 200);
    const [a, b] = rows!;
    // Both listings are reserved against the SAME explicit market so the test
    // exercises capacity contention regardless of how the seed data is spread.
    const { data: city } = await admin.from("cities").select("id,name").limit(1).maybeSingle();
    if (!city) return json({ ok: false, reason: "no cities" }, 200);
    const categoryId = a.primary_category_id!;
    const cityId = city.id;

    // Clean slate, capacity 1.
    await admin.from("featured_campaigns").delete()
      .eq("city_id", cityId).eq("category_id", categoryId).eq("reason", "D9 concurrency test");
    await admin.from("featured_markets")
      .upsert({ city_id: cityId, category_id: categoryId, capacity: 1, sellable: true },
              { onConflict: "city_id,category_id" });

    const before = await admin.rpc("get_featured_inventory", {
      _city_id: cityId, _category_id: categoryId,
    });

    const attempt = (businessId: string) =>
      admin.rpc("reserve_featured_campaign", {
        _business_id: businessId,
        _city_id: cityId,
        _category_id: categoryId,
        _starts_at: new Date().toISOString(),
        _days: 30,
        _source: "admin",
        _reason: "D9 concurrency test",
      });

    const [r1, r2] = await Promise.all([attempt(a.id), attempt(b.id)]);
    const results = [r1, r2].map((r) => ({
      ok: !r.error, error: r.error?.message ?? null,
      campaign_id: (r.data as { id?: string } | null)?.id ?? null,
    }));

    const after = await admin.rpc("get_featured_inventory", {
      _city_id: cityId, _category_id: categoryId,
    });
    const succeeded = results.filter((r) => r.ok).length;

    // Cleanup.
    await admin.from("featured_campaigns").delete()
      .eq("city_id", cityId).eq("category_id", categoryId).eq("reason", "D9 concurrency test");
    await admin.from("featured_markets").delete()
      .eq("city_id", cityId).eq("category_id", categoryId);

    return json({
      market: { city: city.name, city_id: cityId, category_id: categoryId, capacity: 1 },
      businesses: [{ id: a.id, name: a.name }, { id: b.id, name: b.name }],
      inventory_before: before.data,
      results,
      inventory_after: after.data,
      succeeded,
      verdict: succeeded === 1 ? "PASS — exactly one reservation succeeded" : "FAIL — overbooking",
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

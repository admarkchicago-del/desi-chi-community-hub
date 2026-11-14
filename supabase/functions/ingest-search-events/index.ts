import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";

// --- Versioned schema (kept in sync with src/lib/search/searchEventSchema.ts).
const SUPPORTED_SCHEMA_VERSIONS = [1, 2] as const;

const eventV1 = z.object({
  type: z.enum(["impression", "click"]),
  surface: z.enum([
    "header_suggest",
    "hero_suggest",
    "results_strip",
    "results_tab",
    "recent_search",
    "home_highlights",
  ]),
  section: z.string().min(1).max(64),
  itemId: z.string().min(1).max(128),
  title: z.string().max(500).optional().nullable(),
  position: z.number().int().min(0).max(10_000).optional().nullable(),
  query: z.string().max(256).default(""),
  state: z.string().max(8).optional().nullable(),
  city: z.string().max(128).optional().nullable(),
  requestId: z.string().max(64).optional().nullable(),
  policyVersion: z.string().max(64).optional().nullable(),
  ts: z.number().int().positive().optional(),
});

const envelopeSchema = z.object({
  schemaVersion: z.number().int().refine(
    (v) => (SUPPORTED_SCHEMA_VERSIONS as readonly number[]).includes(v),
    { message: "unsupported schemaVersion" },
  ),
  clientId: z.string().min(1).max(64).optional(),
  events: z.array(eventV1).min(1).max(200),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  const parsed = envelopeSchema.safeParse(raw);
  if (!parsed.success) {
    return json(
      { error: "invalid payload", details: parsed.error.flatten() },
      400,
    );
  }
  const { schemaVersion, clientId, events } = parsed.data;

  // Optional auth — anonymous traffic allowed, but capture user_id when present.
  let userId: string | null = null;
  const authHeader = req.headers.get("Authorization");
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  if (authHeader?.startsWith("Bearer ")) {
    try {
      const token = authHeader.replace("Bearer ", "");
      const { data } = await supabase.auth.getClaims(token);
      userId = (data?.claims?.sub as string) ?? null;
    } catch {
      /* anonymous */
    }
  }

  const rows = events.map((e) => ({
    user_id: userId,
    client_id: clientId ?? null,
    schema_version: schemaVersion,
    type: e.type,
    surface: e.surface,
    section: e.section,
    item_id: e.itemId,
    title: null, // H5: titles are never stored
    position: e.position ?? null,
    query: "", // H5: full query text is never stored
    state: e.state ?? null,
    city: e.city ?? null,
    request_id: e.requestId ?? null,
    policy_version: e.policyVersion ?? null,
    client_ts: e.ts ? new Date(e.ts).toISOString() : new Date().toISOString(),
  }));

  const { error } = await supabase.from("search_events").insert(rows);
  if (error) return json({ error: error.message }, 500);

  return json({ inserted: rows.length, schemaVersion });
});

import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
/**
 * DesiHeraldTV — provider metadata enrichment (DTV2).
 *
 * Enriches EXISTING canonical video records with metadata from the two
 * providers the DTV1 source contract supports (YouTube, Vimeo).
 *
 * Contract:
 *  - never inserts a video row (enrichment only → idempotent by construction)
 *  - never writes editorial fields (title, description, category, status,
 *    placement). The database RPC enforces that; this function only supplies
 *    a normalized provider payload.
 *  - authorization is the caller's staff JWT, checked server-side by
 *    `admin_video_apply_provider_metadata`.
 *  - a provider outage marks the record `failed` with a readable error and
 *    leaves the canonical record and its publication state untouched.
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

/** ISO-8601 duration (PT1H2M3S) → seconds. */
const parseIsoDuration = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const m = /^P(?:\d+D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return null;
  const secs = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return secs > 0 ? secs : null;
};

interface ProviderMeta {
  title?: string;
  description?: string;
  thumbnail?: string;
  channel_name?: string;
  published_at?: string;
  duration_seconds?: number | null;
}

const fetchJson = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`provider responded ${res.status}`);
  return await res.json();
};

async function youtubeMeta(videoId: string): Promise<ProviderMeta> {
  const key = Deno.env.get("YOUTUBE_API_KEY");
  if (key) {
    const data = await fetchJson(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(videoId)}&key=${key}`,
    );
    const item = data?.items?.[0];
    if (!item) throw new Error("video not found on YouTube");
    const sn = item.snippet ?? {};
    const th = sn.thumbnails ?? {};
    return {
      title: sn.title,
      description: sn.description,
      thumbnail: (th.maxres ?? th.standard ?? th.high ?? th.medium ?? th.default)?.url,
      channel_name: sn.channelTitle,
      published_at: sn.publishedAt,
      duration_seconds: parseIsoDuration(item.contentDetails?.duration),
    };
  }
  // No API key configured: oEmbed still gives trustworthy title/thumbnail/channel.
  // It does not expose duration, so duration stays unknown rather than guessed.
  const o = await fetchJson(
    `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`,
  );
  return { title: o.title, thumbnail: o.thumbnail_url, channel_name: o.author_name, duration_seconds: null };
}

async function vimeoMeta(videoId: string): Promise<ProviderMeta> {
  const o = await fetchJson(
    `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${videoId}`)}`,
  );
  return {
    title: o.title,
    description: o.description,
    thumbnail: o.thumbnail_url,
    channel_name: o.author_name,
    published_at: o.upload_date ? new Date(String(o.upload_date).replace(" ", "T") + "Z").toISOString() : undefined,
    duration_seconds: typeof o.duration === "number" && o.duration > 0 ? o.duration : null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const auth = req.headers.get("Authorization");
  if (!auth) return json({ ok: false, error: "Authentication required" }, 401);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );

  let body: { video_id?: string; video_ids?: string[]; limit?: number } = {};
  try { body = await req.json(); } catch { /* empty body = sync backlog */ }

  // Resolve the working set. RLS keeps this to records the caller may see.
  let ids: string[] = body.video_ids ?? (body.video_id ? [body.video_id] : []);
  if (ids.length === 0) {
    const { data, error } = await supabase
      .from("videos")
      .select("id")
      .is("duration_seconds", null)
      .not("external_video_id", "is", null)
      .in("status", ["pending", "published"])
      .limit(Math.min(Math.max(body.limit ?? 25, 1), 100));
    if (error) return json({ ok: false, error: error.message }, 400);
    ids = (data ?? []).map((r) => r.id as string);
  }
  if (ids.length === 0) return json({ ok: true, processed: 0, synced: 0, failed: 0, results: [] });

  const { data: rows, error: readErr } = await supabase
    .from("videos")
    .select("id, provider, external_video_id")
    .in("id", ids);
  if (readErr) return json({ ok: false, error: readErr.message }, 400);

  const results: Array<Record<string, unknown>> = [];
  let synced = 0, failed = 0;

  for (const row of rows ?? []) {
    const provider = String(row.provider ?? "");
    const extId = row.external_video_id as string | null;

    if (!extId || (provider !== "youtube" && provider !== "vimeo")) {
      await supabase.rpc("admin_video_mark_provider_sync_failed", {
        _video_id: row.id,
        _error: "No supported provider reference on this video",
        _status: "unsupported",
      });
      failed++;
      results.push({ id: row.id, status: "unsupported" });
      continue;
    }

    try {
      const meta = provider === "youtube" ? await youtubeMeta(extId) : await vimeoMeta(extId);
      const { data, error } = await supabase.rpc("admin_video_apply_provider_metadata", {
        _video_id: row.id,
        _meta: meta,
      });
      if (error) throw new Error(error.message);
      synced++;
      results.push({ id: row.id, status: "ok", duration_seconds: (data as any)?.duration_seconds ?? null });
    } catch (e) {
      // Failure-safe: canonical record and publication state are untouched.
      const message = e instanceof Error ? e.message : "Provider metadata unavailable";
      await supabase.rpc("admin_video_mark_provider_sync_failed", { _video_id: row.id, _error: message, _status: "failed" });
      failed++;
      results.push({ id: row.id, status: "failed", error: message });
    }
  }

  return json({ ok: true, processed: results.length, synced, failed, results });
});

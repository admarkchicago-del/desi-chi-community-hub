/** Origin is server-observed browser provenance, NOT cryptographic authenticity. */
export type OriginConfig = { id: string; origin: string; enabled: boolean; collection_allowed: boolean; environment: string; canary_run_id?: string | null; canary_expires_at?: string | null };
export type GatewayDependencies = {
  origin: (origin: string) => Promise<OriginConfig | null>;
  user: (token: string) => Promise<{ id: string | null } | null>;
  ingest: (originId: string, userId: string | null, bot: boolean, events: unknown[]) => Promise<unknown>;
};
const keys = ['schema_version','event_key','event_name','module','entity_id','surface','slot','request_id','ranking_policy_version','session_id','location_scope','query_present','query_len_bucket','client_ts'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function validEvent(v: unknown, now = Date.now()): boolean {
  if (!object(v) || Object.keys(v).length !== keys.length || !keys.every(k => k in v)) return false;
  if (!['event_name','module','surface','location_scope','query_len_bucket'].every(k => typeof v[k] === 'string')) return false;
  return v.schema_version === 1 && ['card_impression','card_open'].includes(String(v.event_name))
    && ['directory','marketplace','news','reels','tv','events','jobs','deals'].includes(String(v.module))
    && ['home_rail','home_highlight','search_results'].includes(String(v.surface))
    && ['none','state','city'].includes(String(v.location_scope))
    && ['none','short','medium','long'].includes(String(v.query_len_bucket))
    && ['event_key','entity_id','session_id'].every(k => typeof v[k] === 'string' && uuid.test(v[k] as string))
    && (v.request_id === null || typeof v.request_id === 'string' && uuid.test(v.request_id))
    && (v.ranking_policy_version === null || v.ranking_policy_version === 'discovery-h2.1')
    && Number.isInteger(v.slot) && Number(v.slot) >= 0 && Number(v.slot) <= 199
    && typeof v.query_present === 'boolean' && v.query_present === (v.query_len_bucket !== 'none')
    && Number.isSafeInteger(v.client_ts) && Number(v.client_ts) >= now - 86400000 && Number(v.client_ts) <= now + 300000;
}
/** Spoofable heuristic only; it grants no permission and cannot override staff classification. */
export const botHeuristic = (ua: string) => /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|curl|wget|python-requests/i.test(ua.slice(0, 1024));
export const canaryOpen = (c: OriginConfig, now = Date.now()) => c.environment === 'preview'
  && c.origin === 'https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app'
  && !!c.canary_run_id && !!c.canary_expires_at && Date.parse(c.canary_expires_at) > now;
export function createGateway(deps: GatewayDependencies) {
  // Per-isolate, per-recognized-origin friction only; no IP or identities stored.
  // Not distributed protection. Exact expectations, database max=2 and TTL own integrity.
  const friction = new Map<string, { start: number; count: number }>();
  return async (req: Request): Promise<Response> => {
    let headers: Record<string, string> = { 'Vary': 'Origin', 'Content-Type': 'application/json' };
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
    // Privacy suppression is independent of origin recognition and credentials.
    // This fixed, identity-free response permits no collection or body access.
    if (req.method === 'POST' && req.headers.get('Sec-GPC') === '1') {
      headers = { ...headers, 'Vary': 'Origin, Sec-GPC', 'Access-Control-Allow-Origin': '*' };
      return reply(200, { disabled: true, accepted: 0, rejected: 0, duplicates: 0 });
    }
    try {
      const origin = req.headers.get('Origin');
      if (!origin) return reply(403, { disabled: true, error: 'Origin required' });
      const config = await deps.origin(origin);
      if (!config?.enabled || config.origin !== origin) return reply(403, { disabled: true, error: 'Origin blocked' });
      headers = { ...headers, 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, sec-gpc' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      if (req.method !== 'POST') return reply(405, { disabled: true, error: 'Method not allowed' });
      if (canaryOpen(config)) {
        const now = Date.now();
        const window = friction.get(config.id);
        const current = !window || now - window.start >= 60000 ? { start: now, count: 0 } : window;
        current.count += 1; friction.set(config.id, current);
        if (current.count > 60) return reply(429, { disabled: true, error: 'Canary request limit' });
      }
      const declared = Number(req.headers.get('content-length') ?? 0);
      if (declared > 32768) return reply(413, { error: 'Batch too large' });
      // Stream read is bounded even when content-length is absent or deceptive.
      const reader = req.body?.getReader();
      if (!reader) return reply(400, { error: 'Invalid body' });
      const chunks: Uint8Array[] = []; let bytes = 0;
      while (true) { const { done, value } = await reader.read(); if (done) break; bytes += value.length; if (bytes > 32768) { await reader.cancel(); return reply(413, { error: 'Batch too large' }); } chunks.push(value); }
      const bodyBytes = new Uint8Array(bytes); let offset = 0; for (const chunk of chunks) { bodyBytes.set(chunk, offset); offset += chunk.length; }
      let body: unknown; try { body = JSON.parse(new TextDecoder().decode(bodyBytes)); } catch { return reply(400, { error: 'Invalid JSON' }); }
      if (!object(body) || Object.keys(body).length !== 1 || !Array.isArray(body.events) || body.events.length < 1 || body.events.length > 25 || !body.events.every(e => validEvent(e))) return reply(400, { error: 'Invalid event contract' });
      let userId: string | null = null;
      const auth = req.headers.get('Authorization');
      if (auth) {
        if (!auth.startsWith('Bearer ')) return reply(401, { error: 'Invalid authorization' });
        const verified = await deps.user(auth.slice(7));
        if (!verified) return reply(401, { error: 'Invalid access token' });
        userId = verified.id;
      }
      // Recognition never enables collection. No ingest call while origin is blocked.
      // A stale canary flag never falls through to live mode, even if config changes.
      if (config.canary_run_id ? !canaryOpen(config) : !config.collection_allowed) return reply(200, { disabled: true, accepted: 0, rejected: 0, duplicates: 0 });
      return reply(200, await deps.ingest(config.id, userId, botHeuristic(req.headers.get('User-Agent') ?? ''), body.events));
    } catch { return reply(503, { disabled: true, error: 'Gateway unavailable' }); }
  };
}

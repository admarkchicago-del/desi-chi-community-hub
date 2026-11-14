import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createGateway } from './gateway.ts';
import { createIngestionIdentity } from './identity.ts';
import { PROJECT_PUBLIC_TRANSPORT_KEY } from './publicTransport.ts';
const url = Deno.env.get('SUPABASE_URL');
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !key) throw new Error('Managed function configuration unavailable');
const service = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
Deno.serve(createGateway({
  origin: async origin => {
    const { data, error } = await service.from('discovery_ingestion_origins_v1').select('id,origin,environment,enabled,collection_allowed,canary_run_id,canary_expires_at').eq('origin', origin).maybeSingle();
    if (error) throw error;
    return data;
  },
  user: createIngestionIdentity([
    PROJECT_PUBLIC_TRANSPORT_KEY,
    Deno.env.get('SUPABASE_ANON_KEY'),
    Deno.env.get('SUPABASE_PUBLISHABLE_KEY'),
  ], async token => {
    const { data, error } = await service.auth.getUser(token);
    return error || !data.user ? null : { id: data.user.id };
  }),
  ingest: async (originId, userId, bot, events) => {
    const { data, error } = await service.rpc('discovery_ingest_service_v1', { _origin_id: originId, _verified_user_id: userId, _bot_heuristic: bot, _events: events });
    if (error) throw error;
    return data;
  },
}));

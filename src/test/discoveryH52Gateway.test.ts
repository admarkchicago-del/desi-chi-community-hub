// Pure gateway tests: no network, managed credentials or live events.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGateway, validEvent, botHeuristic, type OriginConfig } from '../../supabase/functions/ingest-discovery-events/gateway';
const origins: OriginConfig[] = [
 { id: '52000000-0000-4000-8000-000000000001', origin: 'https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app', environment: 'preview', enabled: true, collection_allowed: false },
 { id: '52000000-0000-4000-8000-000000000002', origin: 'https://desiheraldusa.lovable.app', environment: 'production', enabled: true, collection_allowed: false },
];
const id = '11111111-1111-4111-8111-111111111111';
export const event = (extra: Record<string, unknown> = {}) => ({ schema_version: 1, event_key: id, event_name: 'card_open', module: 'directory', entity_id: id, surface: 'home_rail', slot: 0, session_id: id, request_id: id, ranking_policy_version: 'discovery-h2.1', location_scope: 'none', query_present: false, query_len_bucket: 'none', client_ts: Date.now(), ...extra });
const make = (allowed = false) => {
 const ingest = vi.fn(async (_originId: string, _userId: string | null, _bot: boolean, _events: unknown[]) => ({ accepted: 1, disabled: false }));
 const user = vi.fn(async (token: string) => token === 'verified-test-token' ? { id } : token === 'anonymous-transport-key' ? { id: null } : null);
 const handler = createGateway({ origin: async o => { const found = origins.find(c => c.origin === o); return found ? { ...found, collection_allowed: allowed } : null; }, user, ingest });
 return { handler, user, ingest };
};
const request = (origin: string | null, body: unknown = { events: [event()] }, method = 'POST', headers: Record<string,string> = {}) => new Request('https://fixture.invalid/ingest', { method, headers: { ...(origin ? { Origin: origin } : {}), ...headers }, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) });

describe('H5.2 exact Origin and dynamic CORS', () => {
 it.each(origins)('recognizes but blocks $environment; echoes only exact origin', async o => {
  const { handler, ingest } = make();
  for (const method of ['OPTIONS','POST']) { const r = await handler(request(o.origin, undefined, method)); expect(r.status).toBe(method === 'OPTIONS' ? 204 : 200); expect(r.headers.get('Access-Control-Allow-Origin')).toBe(o.origin); expect(r.headers.get('Vary')).toBe('Origin'); if (method === 'POST') expect(await r.json()).toMatchObject({ disabled: true, accepted: 0 }); }
  expect(ingest).not.toHaveBeenCalled();
 });
 it.each([null, '*', 'https://*.lovable.app', 'https://desiheraldusa.lovable.app.evil.invalid', 'https://evil-desiheraldusa.lovable.app', 'https://desiherald.lovable.app', 'http://desiheraldusa.lovable.app', 'https://desiheraldusa.lovable.app/', 'http://localhost:8080'])('rejects missing/unknown/lookalike %s including preflight', async origin => {
  const { handler, ingest } = make();
  for (const method of ['OPTIONS','POST']) { const r = await handler(request(origin, undefined, method, { Referer: origins[1].origin })); expect(r.status).toBe(403); expect(r.headers.has('Access-Control-Allow-Origin')).toBe(false); expect(r.headers.get('Vary')).toBe('Origin'); }
  expect(ingest).not.toHaveBeenCalled();
 });
});

describe('H5.2 strict event schema', () => {
 it.each(['environment','origin','user_id','traffic_class','ip','route','referrer','query','title','metadata','owner_id'])('rejects event %s and unknown body key', async k => {
  const { handler, ingest } = make(true);
  expect(validEvent(event({ [k]: 'private' }))).toBe(false);
  expect((await handler(request(origins[0].origin, { events: [event()], [k]: 'private' }))).status).toBe(400);
  expect((await handler(request(origins[0].origin, { events: [event({ [k]: 'private' })] }))).status).toBe(400);
  expect(ingest).not.toHaveBeenCalled();
 });
 it('allows only impression/open; rejects UUID/enums/bounds/timestamp/type violations', () => {
  expect(validEvent(event())).toBe(true); expect(validEvent(event({ event_name: 'card_impression' }))).toBe(true);
  for (const patch of [{ event_name: 'save_set' },{ event_name: 'save_unset' },{ module: 'other' },{ surface: 'search_suggest' },{ slot: 200 },{ slot: -1 },{ slot: 1.5 },{ event_key: 'bad' },{ entity_id: null },{ request_id: 'bad' },{ session_id: 'bad' },{ client_ts: Date.now()-86400001 },{ client_ts: Date.now()+301000 },{ client_ts: '123' },{ schema_version: 2 },{ query_present: true },{ ranking_policy_version: 'private free text' },{ event_name: ['card_open'] }]) expect(validEvent(event(patch)), JSON.stringify(patch)).toBe(false);
  const missing = event() as Record<string,unknown>; delete missing.slot; expect(validEvent(missing)).toBe(false);
 });
 it('rejects non-array/empty/26 batches and bounded streamed body', async () => {
  const { handler, ingest } = make(true);
  for (const events of [null, {}, [], Array.from({length:26}, () => event())]) expect((await handler(request(origins[0].origin, { events }))).status).toBe(400);
  expect((await handler(request(origins[0].origin, { events: [event()], junk: 'x'.repeat(32769) }))).status).toBe(413);
  expect(ingest).not.toHaveBeenCalled();
 });
 it('passes only allowlist id, verified identity and heuristic; anonymous remains null', async () => {
  const { handler, ingest } = make(true);
  await handler(request(origins[0].origin)); expect(ingest.mock.calls[0]).toEqual([origins[0].id, null, false, [expect.objectContaining({ event_name:'card_open' })]]);
  await handler(request(origins[1].origin, undefined, 'POST', { Authorization: 'Bearer verified-test-token', 'User-Agent': 'curl' })); expect(ingest.mock.calls[1]).toEqual([origins[1].id, id, true, [expect.anything()]]);
  const invalid = await handler(request(origins[1].origin, undefined, 'POST', { Authorization: 'Bearer forged' })); expect(invalid.status).toBe(401); expect(ingest).toHaveBeenCalledTimes(2);
  await handler(request(origins[1].origin, undefined, 'POST', { Authorization:'Bearer anonymous-transport-key' })); expect(ingest.mock.calls[2][1]).toBeNull();
 });
 it('heuristic can be spoofed and grants no authorization; failed lookup fails closed', async () => {
  expect(botHeuristic('HeadlessChrome')).toBe(true); expect(botHeuristic('ordinary browser')).toBe(false);
  const h = createGateway({ origin: async () => { throw Error('offline'); }, user: async () => null, ingest: async () => { throw Error('must not run'); } });
  const r=await h(request(origins[0].origin)); expect(r.status).toBe(503); expect(r.headers.has('Access-Control-Allow-Origin')).toBe(false);
 });
 it('client uses Edge only, service credentials stay in function', () => {
  const client=readFileSync('src/lib/discovery/measurement.ts','utf8'); expect(client).toContain('supabase.functions.invoke("ingest-discovery-events"'); expect(client).not.toContain('discovery_track_v1'); expect(client).not.toContain('SERVICE_ROLE');
  const adapter=readFileSync('supabase/functions/ingest-discovery-events/index.ts','utf8'); expect(adapter).toContain('service.auth.getUser(token)'); expect(adapter).toContain('SUPABASE_SERVICE_ROLE_KEY');
 });
});

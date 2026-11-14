// H5.4b isolated readiness evidence. In-memory PGlite only: no network client,
// no managed credentials, no connected rows. Collection is enabled ONLY inside
// this throwaway database to exercise ingestion boundaries.
//
// Engine limitation: PGlite is single-connection, so "concurrent" attempts are
// released together by a deterministic barrier but executed serially by the
// engine. This proves idempotency of the statement logic (primary key +
// ON CONFLICT semantics), not managed-Postgres lock contention or throughput.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';

const db = new PGlite();
const origin = '52000000-0000-4000-8000-000000000001';
const biz = '54000000-0000-4000-8000-000000000001';
const owner = '54000000-0000-4000-8000-000000000002';
const userA = '54000000-0000-4000-8000-000000000003';
const userB = '54000000-0000-4000-8000-000000000004';
let seq = 0;
const uid = () => `54b00000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
const ev = (extra: Record<string, unknown> = {}) => ({ schema_version: 1, event_key: uid(), event_name: 'card_impression', module: 'directory', entity_id: biz, surface: 'home_rail', slot: 0, session_id: uid(), request_id: null, ranking_policy_version: null, location_scope: 'none', query_present: false, query_len_bucket: 'none', client_ts: Date.now(), ...extra });
type R = { accepted: number; rejected: number; duplicates: number; disabled: boolean };
const ingest = async (events: unknown, user: string | null = null) => (await db.query<{ r: R }>('select discovery_ingest_service_v1($1::uuid,$2::uuid,false,$3::jsonb) r', [origin, user, JSON.stringify(events)])).rows[0].r;
// Superuser read-back: service_role sees zero rows under RLS by design.
const asOwner = async <T,>(f: () => Promise<T>) => { const role = (await db.query<{ r: string }>('select current_user r')).rows[0].r; await db.exec('reset role'); try { return await f(); } finally { if (role === 'service_role') await db.exec('set role service_role'); } };
const count = () => asOwner(async () => (await db.query<{ n: number }>('select count(*)::int n from discovery_events_v1')).rows[0].n);
/** Deterministic barrier: every attempt is created before any is released. */
const race = async <T,>(n: number, attempt: (i: number) => Promise<T>) => {
  let release!: () => void; const gate = new Promise<void>(r => { release = r; });
  const all = Array.from({ length: n }, (_, i) => gate.then(() => attempt(i)));
  release(); return Promise.allSettled(all);
};
const fill = (n: number, session: string, user: string | null) => asOwner(() => db.query(`insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class,user_id,provenance_origin_id) select gen_random_uuid(),'card_open','directory',$1::uuid,'home_rail',0,$2::uuid,'preview','public',$3::uuid,$4::uuid from generate_series(1,$5::int)`, [biz, session, user, origin, n]));

beforeAll(async () => {
  for (const f of ['discoveryCanonical', 'savesCanonical', 'h5Canonical', 'mediaCanonical']) await db.exec(readFileSync(`src/test/fixtures/${f}.sql`, 'utf8'));
  const journal = JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json', 'utf8'));
  for (const e of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`, 'utf8'));
  await db.exec(`insert into businesses(id,owner_id,name,slug,status) values('${biz}','${owner}','Fixture','h54b','published'); set test.uid='';`);
}, 90000);
afterAll(() => db.close());

describe('grant drift (static regression, before synthetic enablement)', () => {
  const tables = ['discovery_events_v1', 'discovery_ingestion_origins_v1', 'analytics_settings', 'discovery_canary_runs_v1', 'discovery_canary_expectations_v1', 'discovery_canary_runner_v1', 'discovery_canary_runner_v2'];
  it.each(['anon', 'authenticated'])('%s has no direct SELECT/INSERT/UPDATE/DELETE on measurement, canary, origin or settings tables', async role => {
    for (const t of tables) for (const p of ['SELECT', 'INSERT', 'UPDATE', 'DELETE'])
      expect({ t, p, ok: (await db.query<{ ok: boolean }>(`select has_table_privilege('${role}','public.${t}','${p}') ok`)).rows[0].ok }).toEqual({ t, p, ok: false });
  });
  it('browser roles cannot execute any ingestion, canary, runner or retention function; service role keeps the ingestion boundary', async () => {
    const exposed = (await db.query<{ f: string }>(`select p.proname||'/'||r f from pg_proc p cross join unnest(array['anon','authenticated']) r where p.pronamespace='public'::regnamespace and (p.proname ~ '^discovery_(track|ingest|canary|events_retention)') and has_function_privilege(r,p.oid,'EXECUTE')`)).rows.map(r => r.f);
    // Only the staff-gated readiness RPC matches; it is read-only and checks staff internally.
    expect(exposed).toEqual(['discovery_ingestion_readiness_v1/authenticated']);
    const allBrowser = (await db.query<{ f: string }>(`select p.proname||'/'||r f from pg_proc p cross join unnest(array['anon','authenticated']) r where p.pronamespace='public'::regnamespace and p.proname ~ '^discovery_' and has_function_privilege(r,p.oid,'EXECUTE') order by 1`)).rows.map(r => r.f);
    expect(allBrowser).toEqual(['discovery_ingestion_readiness_v1/authenticated', 'discovery_lexical_v2/anon', 'discovery_lexical_v2/authenticated', 'discovery_measurement_summary_v1/authenticated', 'discovery_normalize_v2/anon', 'discovery_normalize_v2/authenticated', 'discovery_operational_monitoring_v1/authenticated', 'discovery_weekly_leads_v1/authenticated']);
    expect((await db.query<{ ok: boolean }>("select has_function_privilege('service_role','public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)','EXECUTE') ok")).rows[0].ok).toBe(true);
    const defs = (await db.query<{ ok: boolean }>("select bool_and(prosecdef and 'search_path=public, pg_temp'=any(proconfig)) ok from pg_proc where pronamespace='public'::regnamespace and proname ~ '^discovery_(ingest|canary)'")).rows[0].ok;
    expect(defs).toBe(true);
  });
});

describe('synthetic in-memory enablement', () => {
  beforeAll(async () => { await db.exec("update analytics_settings set ingest_enabled=true; update discovery_ingestion_origins_v1 set collection_allowed=true; set role service_role"); });
  afterAll(async () => { await db.exec('reset role; update analytics_settings set ingest_enabled=false; update discovery_ingestion_origins_v1 set collection_allowed=false'); });
  beforeEach(async () => { await db.exec('reset role; delete from discovery_events_v1; set role service_role'); });

  it.each([10, 50, 200])('%i barrier-released attempts of one event_key yield exactly one row', async n => {
    const e = ev();
    const results = await race(n, () => ingest([e]));
    const ok = results.map(r => { expect(r.status).toBe('fulfilled'); return (r as PromiseFulfilledResult<R>).value; });
    expect(ok.reduce((s, r) => s + r.accepted, 0)).toBe(1);
    expect(ok.reduce((s, r) => s + r.duplicates, 0)).toBe(n - 1);
    expect(await count()).toBe(1);
  });
  it.each([10, 50, 200])('%i barrier-released distinct events (distinct sessions) are each accepted once', async n => {
    const events = Array.from({ length: n }, () => ev());
    const results = await race(n, i => ingest([events[i]]));
    expect(results.every(r => r.status === 'fulfilled')).toBe(true);
    expect(await count()).toBe(n);
  });
  it('batch boundary: 25 accepted, 26 rejected with zero rows; in-batch repeats count as duplicates', async () => {
    const e = ev();
    expect(await ingest([e, ...Array.from({ length: 24 }, () => ev())])).toMatchObject({ accepted: 25, duplicates: 0 });
    await expect(ingest(Array.from({ length: 26 }, () => ev()))).rejects.toThrow();
    expect(await ingest([e, e])).toMatchObject({ accepted: 0, duplicates: 2 });
    expect(await count()).toBe(25);
  });
  it('ambiguous-timeout retry of the same batch never duplicates', async () => {
    const batch = Array.from({ length: 5 }, () => ev());
    expect(await ingest(batch)).toMatchObject({ accepted: 5 });
    const retries = await race(3, () => ingest(batch));
    for (const r of retries) expect((r as PromiseFulfilledResult<R>).value).toMatchObject({ accepted: 0, duplicates: 5 });
    expect(await count()).toBe(5);
  });
  it('session cap boundary: 198 prior accepts 1+1, then the 201st is refused', async () => {
    const s = uid(); await fill(198, s, null);
    expect(await ingest([ev({ session_id: s })])).toMatchObject({ accepted: 1 });
    expect(await ingest([ev({ session_id: s })])).toMatchObject({ accepted: 1 });
    expect(await ingest([ev({ session_id: s })])).toMatchObject({ accepted: 0, rejected: 1 });
    expect(await ingest([ev()])).toMatchObject({ accepted: 1 }); // other session bucket independent
  });
  it('verified-user cap boundary is independent of session rotation and of other users', async () => {
    await fill(499, uid(), userA);
    expect(await ingest([ev()], userA)).toMatchObject({ accepted: 1 });
    expect(await ingest([ev()], userA)).toMatchObject({ accepted: 0, rejected: 1 });
    expect(await ingest([ev()], userB)).toMatchObject({ accepted: 1 });
  });
  it('hourly window resets: aged rows no longer count toward the session cap', async () => {
    const s = uid(); await fill(200, s, null);
    expect(await ingest([ev({ session_id: s })])).toMatchObject({ accepted: 0, rejected: 1 });
    await db.exec("reset role; update discovery_events_v1 set received_at=now()-interval '61 minutes'; set role service_role");
    expect(await ingest([ev({ session_id: s })])).toMatchObject({ accepted: 1 });
  });
  it('database clock bounds: older than 24h rejected; just inside accepted', async () => {
    await expect(ingest([ev({ client_ts: Date.now() - 86400001 - 1000 })])).rejects.toThrow();
    expect(await ingest([ev({ client_ts: Date.now() - 86400000 + 60000 })])).toMatchObject({ accepted: 1 });
  });
});

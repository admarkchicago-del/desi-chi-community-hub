import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { operationalMonitoringSchema } from '@/lib/discovery/operationalMonitoring';
const db = new PGlite();
const staff = '54000000-0000-4000-8000-000000000099';
const rpc = async () => operationalMonitoringSchema.parse((await db.query<{ r: unknown }>('select discovery_operational_monitoring_v1() r')).rows[0].r);
beforeAll(async () => {
  for (const f of ['discoveryCanonical', 'savesCanonical', 'h5Canonical', 'mediaCanonical']) await db.exec(readFileSync(`src/test/fixtures/${f}.sql`, 'utf8'));
  for (const e of JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json', 'utf8')).entries) await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`, 'utf8'));
  await db.exec(`insert into user_roles(user_id,role) values('${staff}','admin');set test.uid='${staff}';`);
}, 90000);
afterAll(() => db.close());
it('only authenticated execution, staff check, fixed path and stable read-only declaration', async () => {
  const rows = (await db.query<{ r: string; ok: boolean }>("select r,has_function_privilege(r,'discovery_operational_monitoring_v1()','EXECUTE') ok from unnest(array['anon','authenticated','service_role']) r")).rows;
  expect(rows).toEqual([{ r: 'anon', ok: false }, { r: 'authenticated', ok: true }, { r: 'service_role', ok: false }]);
  const p = (await db.query<{ prosecdef: boolean; provolatile: string; proconfig: string[]; public_execute: boolean }>("select prosecdef,provolatile,proconfig,exists(select 1 from aclexplode(proacl) where grantee=0 and privilege_type='EXECUTE') public_execute from pg_proc where oid='discovery_operational_monitoring_v1()'::regprocedure")).rows[0];
  expect(p).toEqual({ prosecdef: true, provolatile: 's', proconfig: ['search_path=public, pg_temp'], public_execute: false });
  await db.exec('set role authenticated');
  expect((await rpc()).normal_volume).toEqual({ last_1h: 0, last_24h: 0, last_7d: 0, all_time: 0, latest_at: null });
  await db.exec("set test.uid=''"); await expect(rpc()).rejects.toThrow('Not authorized');
  await db.exec("set test.uid='54000000-0000-4000-8000-000000000098'"); await expect(rpc()).rejects.toThrow('Not authorized');
  await db.exec('set role anon'); await expect(rpc()).rejects.toThrow('permission denied');
  await db.exec(`reset role;set test.uid='${staff}'`);
});
it.each(['admin', 'super_admin', 'sales_admin'])('established measurement role %s can read', async role => {
  await db.query('update user_roles set role=$1 where user_id=$2', [role, staff]);
  await db.exec('set role authenticated'); expect((await rpc()).schema_version).toBe(1); await db.exec('reset role');
});
it.each(['editor', 'moderator', 'content_manager', 'user'])('non-measurement role %s cannot read', async role => {
  await db.query('update user_roles set role=$1 where user_id=$2', [role, staff]);
  await db.exec('set role authenticated'); await expect(rpc()).rejects.toThrow('Not authorized'); await db.exec('reset role');
});
it('correct windows, retention boundary, grouping, canary exclusion and immutable read snapshot', async () => {
  await db.exec(`update user_roles set role='admin';
    insert into discovery_canary_runs_v1(id,origin_id,expires_at,status,closed_at) select '54000000-0000-4000-8000-000000000001',id,now()+interval '5 minutes','completed',now() from discovery_ingestion_origins_v1 limit 1;
    update discovery_canary_runner_v1 set prepared=true,run_id='54000000-0000-4000-8000-000000000001',enabled=false,used_at=now(),disabled_at=now();
    update discovery_canary_runner_v2 set enabled=false,disabled_at=now();
    begin;
    insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class,received_at)
    select gen_random_uuid(),'card_open','directory',gen_random_uuid(),'home_rail',0,gen_random_uuid(),'preview','public',now()-age from unnest(array[interval '0 minutes',interval '1 hour',interval '24 hours',interval '7 days',interval '180 days',interval '181 days']) age;
    insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class,received_at,canary_run_id)
    select gen_random_uuid(),'card_impression','news',gen_random_uuid(),'home_rail',0,gen_random_uuid(),'preview','internal',now()-age,'54000000-0000-4000-8000-000000000001' from unnest(array[interval '0 minutes',interval '200 days']) age;`);
  const snapshot = async () => (await db.query("select (select jsonb_agg(to_jsonb(e)) from discovery_events_v1 e) events,(select jsonb_agg(to_jsonb(c)) from discovery_canary_runs_v1 c) audits,(select to_jsonb(a) from analytics_settings a) cfg")).rows;
  const before = await snapshot();
  const d = await rpc();
  expect(d.normal_volume).toMatchObject({ last_1h: 2, last_24h: 3, last_7d: 4, all_time: 6 });
  expect(d.counts_24h).toEqual([{ module: 'directory', event_name: 'card_open', events: 3 }]);
  expect(d.retained_canary_total).toBe(2); expect(d.retention_overdue_normal).toBe(1);
  expect(d.runners).toEqual({ configured: 2, consumed: 1, disabled: 2, enabled: 0 });
  expect(d.origins).toEqual({ configured: 2, enabled: 2, blocked: 2, open: 0, canary_pointers: 0 });
  expect(d.grants).toEqual({ browser_table_drift: 0, browser_boundary_drift: 0, service_ingestion_execute: true });
  expect(await snapshot()).toEqual(before);
  expect(JSON.stringify(d)).not.toMatch(/event_key|session_id|request_id|user_id|entity_id|run_id|title|payload|query_text/);
  await db.exec("rollback;update user_roles set role='admin'");
});
it('detects column-grant and boundary drift without exposing rows or granting activation', async () => {
  await db.exec('begin;grant select(event_key) on discovery_events_v1 to authenticated;grant execute on function discovery_track_v1(jsonb) to anon');
  expect((await rpc()).grants).toMatchObject({ browser_table_drift: 1, browser_boundary_drift: 1 });
  await db.exec('rollback');
});
it('strict field allowlist rejects extra identity fields and does not report unavailable SLIs as healthy', async () => {
  const d = await rpc();
  expect(() => operationalMonitoringSchema.parse({ ...d, user_id: staff })).toThrow();
  expect(() => operationalMonitoringSchema.parse({ ...d, origins: { ...d.origins, origin: 'private' } })).toThrow();
  expect(d.platform_slis).toEqual({ edge_latency: 'unavailable', edge_http_errors: 'unavailable', platform_log_redaction: 'not_certified', distributed_rate_limiting: 'not_certified' });
});
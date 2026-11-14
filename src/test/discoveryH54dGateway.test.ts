// Isolated synthetic requests only; no network or credentials.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createGateway } from '../../supabase/functions/ingest-discovery-events/gateway';

const origin = 'https://fixture.invalid';
const id = '54000000-0000-4000-8000-000000000001';
const event = () => ({ schema_version: 1, event_key: id, event_name: 'card_open', module: 'directory', entity_id: id, surface: 'home_rail', slot: 0, session_id: id, request_id: id, ranking_policy_version: null, location_scope: 'none', query_present: false, query_len_bucket: 'none', client_ts: Date.now() });
const setup = () => {
  const deps = {
    origin: vi.fn(async () => ({ id, origin, enabled: true, collection_allowed: true, environment: 'preview' })),
    user: vi.fn(async (token: string) => token === 'verified-fixture' ? { id } : null),
    ingest: vi.fn(async () => ({ accepted: 1 })),
  };
  return { deps, handler: createGateway(deps) };
};
const request = (headers: Record<string, string> = {}, body = JSON.stringify({ events: [event()] }), url = origin, method = 'POST') => new Request(url, { method, headers: { Origin: origin, ...headers }, ...(method === 'POST' ? { body } : {}) });
afterEach(() => vi.restoreAllMocks());

describe('H5.4d server privacy defense', () => {
  it.each(['{invalid', 'x'.repeat(40000), JSON.stringify({ events: [event()] })])('exact signal suppresses without reading body or calling dependencies', async body => {
    const { deps, handler } = setup();
    const req = request({ 'Sec-GPC': '1', Authorization: 'Bearer forged', 'content-length': '999999' }, body);
    Object.defineProperty(req, 'body', { get: () => { throw Error('body must remain untouched'); } });
    const logs = ['log', 'error', 'warn', 'info', 'debug', 'trace'] as const;
    const spies = logs.map(k => vi.spyOn(console, k).mockImplementation(() => {}));
    const response = await handler(req);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ disabled: true, accepted: 0, rejected: 0, duplicates: 0 });
    for (const dependency of Object.values(deps)) expect(dependency).not.toHaveBeenCalled();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.has('Access-Control-Allow-Credentials')).toBe(false);
  });
  it('suppression needs neither Origin nor working services', async () => {
    const { deps, handler } = setup();
    deps.origin.mockRejectedValue(Error('offline'));
    const response = await handler(new Request(origin, { method: 'POST', headers: { 'Sec-GPC': '1' } }));
    expect(await response.json()).toEqual({ disabled: true, accepted: 0, rejected: 0, duplicates: 0 });
    expect(deps.origin).not.toHaveBeenCalled();
  });
  it.each([undefined, '0', 'true', '01', '1, 0', '2', ''])('non-exact signal %s preserves forged-token rejection', async signal => {
    const { deps, handler } = setup();
    const response = await handler(request({ ...(signal === undefined ? {} : { 'Sec-GPC': signal }), Authorization: 'Bearer forged' }));
    expect(response.status).toBe(401);
    expect(deps.origin).toHaveBeenCalledOnce();
    expect(deps.user).toHaveBeenCalledWith('forged');
    expect(deps.ingest).not.toHaveBeenCalled();
  });
  it.each([undefined, '0', 'invalid'])('normal verified Auth unchanged with %s', async signal => {
    const { deps, handler } = setup();
    expect((await handler(request({ ...(signal === undefined ? {} : { 'Sec-GPC': signal }), Authorization: 'Bearer verified-fixture' }))).status).toBe(200);
    expect(deps.ingest).toHaveBeenCalledWith(id, id, false, [expect.objectContaining({ module: 'directory' })]);
  });
  it.each(['gpc', 'Sec-GPC', 'globalPrivacyControl'])('body/query %s cannot bypass security', async key => {
    const { deps, handler } = setup();
    expect((await handler(request({}, JSON.stringify({ events: [event()], [key]: 1 })))).status).toBe(400);
    expect((await handler(request({ Authorization: 'Bearer forged' }, undefined, `${origin}/?${key}=1`))).status).toBe(401);
    expect(deps.ingest).not.toHaveBeenCalled();
  });
  it('OPTIONS retains recognized-origin validation and allows Sec-GPC', async () => {
    const { deps, handler } = setup();
    const response = await handler(request({ 'Sec-GPC': '1' }, undefined, origin, 'OPTIONS'));
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('sec-gpc');
    expect(deps.origin).toHaveBeenCalledOnce();
    expect(deps.user).not.toHaveBeenCalled();
    expect(deps.ingest).not.toHaveBeenCalled();
    deps.origin.mockResolvedValue(null as never);
    expect((await handler(request({ 'Sec-GPC': '1' }, undefined, origin, 'OPTIONS'))).status).toBe(403);
  });
  it('GPC does not consume canary friction capacity', async () => {
    const { deps, handler } = setup();
    for (let i = 0; i < 65; i++) await handler(request({ 'Sec-GPC': '1' }));
    expect(deps.origin).not.toHaveBeenCalled();
    expect((await handler(request())).status).toBe(200);
    expect(deps.ingest).toHaveBeenCalledOnce();
  });
});

describe('temporary Edge sources retired; forensic database retained', () => {
  it.each(['prepare-discovery-canary', 'finish-discovery-canary'])('%s cannot be redeployed from source or config', name => {
    expect(existsSync(`supabase/functions/${name}/index.ts`)).toBe(false);
    expect(readFileSync('supabase/config.toml', 'utf8')).not.toContain(name);
  });
  it('ingest remains, endpoint-only shared helpers gone, historical migrations unchanged in scope', () => {
    expect(existsSync('supabase/functions/ingest-discovery-events/index.ts')).toBe(true);
    expect(existsSync('supabase/functions/_shared/canaryRunnerGateway.ts')).toBe(false);
    expect(existsSync('supabase/functions/_shared/canaryRunnerService.ts')).toBe(false);
    const migrations = readdirSync('drizzle/migrations');
    expect(migrations.some(n => n.startsWith('0026'))).toBe(true);
    expect(migrations.some(n => n.startsWith('0027'))).toBe(true);
  });
});
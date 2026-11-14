// H5.4b pure gateway/client evidence. Every dependency is an in-process stub;
// no fetch, Auth, database or managed credential is reachable.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGateway, validEvent, canaryOpen, type OriginConfig, type GatewayDependencies } from '../../supabase/functions/ingest-discovery-events/gateway';
import { createIngestionIdentity } from '../../supabase/functions/ingest-discovery-events/identity';
import { costModel } from '../../scripts/discovery/costModel';

const PREVIEW = 'https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app';
const id = '11111111-1111-4111-8111-111111111111';
const ev = (extra: Record<string, unknown> = {}) => ({ schema_version: 1, event_key: id, event_name: 'card_open', module: 'directory', entity_id: id, surface: 'home_rail', slot: 0, session_id: id, request_id: id, ranking_policy_version: null, location_scope: 'none', query_present: false, query_len_bucket: 'none', client_ts: Date.now(), ...extra });
const cfg = (extra: Partial<OriginConfig> = {}): OriginConfig => ({ id: 'o1', origin: PREVIEW, environment: 'preview', enabled: true, collection_allowed: true, ...extra });
const post = (body: unknown, headers: Record<string, string> = {}) => new Request('https://fn.local/ingest', { method: 'POST', headers: { Origin: PREVIEW, 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const deps = (over: Partial<GatewayDependencies> = {}): GatewayDependencies => ({ origin: async () => cfg(), user: async () => ({ id: null }), ingest: async (_o, _u, _b, e) => ({ accepted: e.length, rejected: 0, duplicates: 0 }), ...over });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('canary friction (per isolate, per origin; NOT DDoS protection)', () => {
  const open = () => cfg({ collection_allowed: false, canary_run_id: id, canary_expires_at: new Date(Date.now() + 120000).toISOString() });
  it('59 and 60 pass, 61 is 429; window resets after 60s', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-08T00:00:00Z'), toFake: ['Date'] });
    const gw = createGateway(deps({ origin: async () => open() }));
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) statuses.push((await gw(post({ events: [ev()] }))).status);
    expect(statuses.slice(0, 60).every(s => s === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
    vi.setSystemTime(new Date('2026-11-08T00:01:00Z'));
    expect((await gw(post({ events: [ev()] }))).status).toBe(200);
  });
  it('separate isolates have separate counters (documented multi-isolate limitation)', async () => {
    const a = createGateway(deps({ origin: async () => open() })), b = createGateway(deps({ origin: async () => open() }));
    for (let i = 0; i < 60; i++) await a(post({ events: [ev()] }));
    expect((await a(post({ events: [ev()] }))).status).toBe(429);
    expect((await b(post({ events: [ev()] }))).status).toBe(200);
  });
});

describe('expiry and clock skew', () => {
  const t = Date.parse('2026-11-08T00:00:00Z');
  const c = (exp: number) => cfg({ canary_run_id: id, canary_expires_at: new Date(exp).toISOString() });
  it('canary open before expiry, closed at and after expiry', () => {
    expect(canaryOpen(c(t + 1), t)).toBe(true);
    expect(canaryOpen(c(t), t)).toBe(false);
    expect(canaryOpen(c(t - 1), t)).toBe(false);
  });
  it('expired canary never falls through to live collection and never calls ingest', async () => {
    const ingest = vi.fn();
    const gw = createGateway(deps({ origin: async () => c(Date.now() - 1), ingest }));
    expect(await (await gw(post({ events: [ev()] }))).json()).toMatchObject({ disabled: true, accepted: 0 });
    expect(ingest).not.toHaveBeenCalled();
  });
  it('client_ts skew: +300000ms and -86400000ms accepted; one ms beyond either rejected', () => {
    expect(validEvent(ev({ client_ts: t + 300000 }), t)).toBe(true);
    expect(validEvent(ev({ client_ts: t + 300001 }), t)).toBe(false);
    expect(validEvent(ev({ client_ts: t - 86400000 }), t)).toBe(true);
    expect(validEvent(ev({ client_ts: t - 86400001 }), t)).toBe(false);
  });
});

describe('partial failure and malformed input', () => {
  it('Auth outage fails closed with 503 and no guessed identity reaches ingest', async () => {
    const ingest = vi.fn();
    const gw = createGateway(deps({ user: async () => { throw new Error('auth down'); }, ingest }));
    expect((await gw(post({ events: [ev()] }, { Authorization: 'Bearer user-token' }))).status).toBe(503);
    expect(ingest).not.toHaveBeenCalled();
  });
  it('Auth rejection is 401 and never downgrades to anonymous', async () => {
    const ingest = vi.fn();
    const gw = createGateway(deps({ user: async () => null, ingest }));
    expect((await gw(post({ events: [ev()] }, { Authorization: 'Bearer expired' }))).status).toBe(401);
    expect(ingest).not.toHaveBeenCalled();
  });
  it('database outage returns generic 503', async () => {
    const gw = createGateway(deps({ ingest: async () => { throw new Error('db down'); } }));
    expect((await gw(post({ events: [ev()] }))).status).toBe(503);
  });
  it.each([
    ['not JSON', '{', 400], ['extra key', { events: [ev()], x: 1 }, 400], ['empty', { events: [] }, 400],
    ['26 events', { events: Array.from({ length: 26 }, () => ev()) }, 400], ['save event', { events: [ev({ event_name: 'save_set' })] }, 400],
    ['oversized', { events: [ev({ pad: 'x'.repeat(40000) })] }, 413],
  ])('%s is rejected', async (_n, body, status) => {
    const ingest = vi.fn();
    expect((await createGateway(deps({ ingest }))(post(body))).status).toBe(status);
    expect(ingest).not.toHaveBeenCalled();
  });
});

describe('public-key rotation and identity', () => {
  const OLD = 'public-old', NEW = 'public-new';
  const verify = vi.fn(async (t: string) => (t === 'real-user-token' ? { id } : null));
  it('bounded overlap: old and new trusted keys are anonymous, never identities', async () => {
    const during = createIngestionIdentity([OLD, NEW], verify);
    expect(await during(OLD)).toEqual({ id: null });
    expect(await during(NEW)).toEqual({ id: null });
    expect(verify).not.toHaveBeenCalled();
  });
  it('after rotation the removed key goes to Auth and is rejected', async () => {
    const after = createIngestionIdentity([NEW, undefined, ''], verify);
    expect(await after(OLD)).toBeNull();
    expect(await after('')).toBeNull();
  });
  it('arbitrary, forged-role, matching-apikey and expired bearers are rejected; real user preserved', async () => {
    const identity = createIngestionIdentity([NEW], verify);
    const forged = `x.${btoa(JSON.stringify({ role: 'anon' }))}.y`;
    for (const t of ['arbitrary', forged, 'sb_publishable_attacker', 'expired']) expect(await identity(t)).toBeNull();
    const ingest = vi.fn(async () => ({ accepted: 1 }));
    const gw = createGateway(deps({ user: identity, ingest }));
    expect((await gw(post({ events: [ev()] }, { Authorization: 'Bearer attacker', apikey: 'attacker' }))).status).toBe(401);
    expect((await gw(post({ events: [ev()] }, { Authorization: `Bearer ${NEW}`, apikey: NEW }))).status).toBe(200);
    expect(ingest).toHaveBeenLastCalledWith('o1', null, false, expect.any(Array));
    expect((await gw(post({ events: [ev()] }, { Authorization: 'Bearer real-user-token' }))).status).toBe(200);
    expect(ingest).toHaveBeenLastCalledWith('o1', id, false, expect.any(Array));
  });
});

describe('logging and redaction', () => {
  const secrets = ['Bearer sk-secret-token', 'apikey-SECRET', id, '203.0.113.7', 'Private Biz Title', 'raw query text', 'session-xyz'];
  it.each(['user', 'ingest', 'origin'] as const)('thrown %s errors with sensitive values produce no logs and an enumerated body', async which => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map(m => vi.spyOn(console, m).mockImplementation(() => {}));
    const boom = async () => { throw new Error(secrets.join(' | ')); };
    const gw = createGateway(deps({ [which]: boom }));
    const res = await gw(post({ events: [ev()] }, { Authorization: 'Bearer sk-secret-token', apikey: 'apikey-SECRET', 'X-Forwarded-For': '203.0.113.7' }));
    const text = await res.text();
    for (const s of secrets) expect(text).not.toContain(s);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(['disabled', 'error']);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
  it('success responses echo only ingest counts, never the payload', async () => {
    const res = await createGateway(deps())(post({ events: [ev()] }));
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(['accepted', 'duplicates', 'rejected']);
    expect(JSON.stringify(body)).not.toContain(id);
  });
});

describe('cost/capacity model (assumption-driven, no real prices)', () => {
  it('batch 25 with configured rates', () => {
    const m = costModel({ pageViews: 1000, impressionsPerView: 8, opensPerView: 0.5, batchSize: 25, optOutRate: 0.1, flushesPerView: 1 });
    expect(m.events).toBe(7650);
    expect(m.rows).toBe(7650);
    expect(m.invocations).toBe(900); // >= one flush per contributing view
    expect(costModel({ pageViews: 1000, impressionsPerView: 60, opensPerView: 0, batchSize: 25, optOutRate: 0, flushesPerView: 1 }).invocations).toBe(3000);
  });
  it('budget thresholds alert at 70/80/90% of an owner-supplied ceiling', () => {
    const m = costModel({ pageViews: 1000, impressionsPerView: 8, opensPerView: 0.5, batchSize: 25, optOutRate: 0.1, flushesPerView: 1, invocationCeiling: 1000 });
    expect(m.alerts).toEqual({ warn70: 700, warn80: 800, stop90: 900, level: 'stop90' });
  });
});

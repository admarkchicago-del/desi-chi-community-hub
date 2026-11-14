// H5.4b client partial-failure evidence. Sender is stubbed; no network.
import { describe, it, expect, beforeEach } from 'vitest';
import { trackDiscovery, flushDiscoveryEvents, __test } from '@/lib/discovery/measurement';

const ID = '11111111-1111-4111-8111-111111111111';
const track = (slot: number) => trackDiscovery({ name: 'card_open', module: 'directory', entityId: ID, surface: 'home_rail', slot });

describe('best-effort client under outages', () => {
  beforeEach(() => { __test.reset(); __test.setForceEnabled(true); });
  it('5xx/thrown sender drops the batch, never throws, never retries the same batch', async () => {
    let calls = 0;
    __test.setSender(async () => { calls++; throw new Error('503'); });
    expect(() => track(0)).not.toThrow();
    await expect(flushDiscoveryEvents()).resolves.toBeUndefined();
    expect(calls).toBe(1);
    expect(__test.queue()).toHaveLength(0);
    await flushDiscoveryEvents();
    expect(calls).toBe(1);
  });
  it('a hanging sender does not block tracking calls (navigation path stays synchronous)', () => {
    __test.setSender(() => new Promise(() => {}));
    const start = performance.now();
    for (let i = 0; i < 30; i++) expect(() => track(i % 200)).not.toThrow();
    expect(performance.now() - start).toBeLessThan(250);
  });
  it('disabled response stops further sends for the page lifetime', async () => {
    let calls = 0;
    __test.setSender(async () => { calls++; return { disabled: true }; });
    track(1); await flushDiscoveryEvents(); track(2); await flushDiscoveryEvents();
    expect(calls).toBe(1); expect(__test.isDisabled()).toBe(true);
  });
});

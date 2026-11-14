/** Bounded tab-memory cache. No URLs or tokens are persisted in navigation state. */
export function createSignedMediaCache(sign: (path: string, ttl: number) => Promise<string | null>) {
  const cache = new Map<string, { url: string; expires: number }>();
  const inflight = new Map<string, Promise<string | null>>();
  const versions = new Map<string, number>();
  return {
    invalidate(path: string) { cache.delete(path); versions.set(path, (versions.get(path) ?? 0) + 1); inflight.delete(path); },
    async resolve(path: string, ttl = 600, force = false): Promise<string | null> {
      if (force) this.invalidate(path);
      const existing = cache.get(path);
      if (existing && existing.expires - 60_000 > Date.now()) return existing.url;
      const pending = inflight.get(path);
      if (pending) return pending;
      const version = versions.get(path) ?? 0;
      const request = sign(path, ttl).catch(() => null).then(url => {
        if ((versions.get(path) ?? 0) !== version) return null;
        if (url) {
          for (const [key, entry] of cache) if (entry.expires <= Date.now()) cache.delete(key);
          cache.set(path, { url, expires: Date.now() + ttl * 1000 });
          if (cache.size > 64) { const oldest = cache.keys().next().value; if (oldest) cache.delete(oldest); }
        }
        return url;
      }).finally(() => { if (inflight.get(path) === request) inflight.delete(path); });
      inflight.set(path, request);
      return request;
    },
  };
}
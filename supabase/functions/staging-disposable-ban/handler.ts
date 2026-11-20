// TEMPORARY STAGING ONLY. Never promote. No credentials or provider errors logged.
export const DISPOSABLE_UID = "4d9375f8-35de-45cd-acc0-137868397de4";
export const PREVIEW_ORIGIN = "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
export const BACKEND_ORIGIN = "https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud";
export const BACKEND_REF = "aixgvkpakcwjudcrofxb";

type User = { id: string; banned_until?: string | null };
type UserResult = { data: { user: User | null }; error: unknown };
export type BanDependencies = {
  backendUrl: string | undefined;
  backendRef?: string;
  configured: boolean;
  verify: (token: string) => Promise<UserResult>;
  read: (uid: string) => Promise<UserResult>;
  update: (uid: string, attributes: { ban_duration: "5m" }) => Promise<UserResult>;
  now?: () => number;
};

export function createBanHandler(deps: BanDependencies, sdkCors: Record<string, string>) {
  return async (req: Request): Promise<Response> => {
    const originAllowed = req.headers.get("origin") === PREVIEW_ORIGIN;
    const headers = { ...sdkCors, "Access-Control-Allow-Origin": PREVIEW_ORIGIN, "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin" };
    const reply = (status: number, body: object = { ok: false }) => new Response(JSON.stringify(body), { status, headers });
    if (!originAllowed) return reply(403);
    // Both are exact identities of this one staging backend, not a suffix allowlist.
    if (!deps.configured || ![BACKEND_ORIGIN, `https://${BACKEND_REF}.supabase.co`].includes(deps.backendUrl ?? "") || (deps.backendRef !== undefined && deps.backendRef !== BACKEND_REF)) return reply(503);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "POST, OPTIONS" } });
    if (req.method !== "POST") return reply(405);
    if (new URL(req.url).search) return reply(400);
    // Reject even {}: there is no user/action/duration/body input contract.
    if (req.headers.get("content-length") && req.headers.get("content-length") !== "0") return reply(400);
    // Hosted transport represents a zero-byte POST as a readable stream, not null.
    // Read at most its first chunk; any content is invalid, never parse/store it.
    if (req.body) {
      const reader = req.body.getReader();
      try {
        const first = await reader.read();
        if (!first.done) { await reader.cancel(); return reply(400); }
      } catch { return reply(400); }
      finally { reader.releaseLock(); }
    }
    const authorization = req.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ") || !authorization.slice(7)) return reply(401);
    try {
      // getUser(token) validates this caller against the provider, not decoded claims.
      const verified = await deps.verify(authorization.slice(7));
      if (verified.error || verified.data.user?.id !== DISPOSABLE_UID) return reply(403);
      const current = await deps.read(DISPOSABLE_UID);
      if (current.error || current.data.user?.id !== DISPOSABLE_UID) return reply(503);
      const until = current.data.user.banned_until;
      if (until != null) {
        const expiry = Date.parse(until);
        if (!Number.isFinite(expiry) || expiry > (deps.now?.() ?? Date.now())) return reply(409);
      }
      const updated = await deps.update(DISPOSABLE_UID, { ban_duration: "5m" });
      if (updated.error || updated.data.user?.id !== DISPOSABLE_UID) return reply(503);
      return reply(200, { ok: true, duration_seconds: 300 });
    } catch { return reply(503); }
  };
}
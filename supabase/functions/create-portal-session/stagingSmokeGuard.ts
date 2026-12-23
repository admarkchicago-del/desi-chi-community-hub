// STAGING-ONLY: this fixture gate is for the separately authorized portal smoke test.
import { authorizePortal, parsePortalRequest, PORTAL_UNAVAILABLE, type RpcClient } from "./authorize.ts";
import { requireStagingPortalBackend, STAGING_RETURN_URL } from "./hfrudPortal.ts";

const WINDOW_MS = 15 * 60 * 1_000;
const UTC_START = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const STAGING_ORIGIN = new URL(STAGING_RETURN_URL).origin;
const FIXTURE_BUSINESS_ID = "e3e8f54e-5bab-452a-86e3-231a4c6d6a94";
const FIXTURE_CUSTOMER_ID = "cus_VrcdQr6mOOKSOi";
const ORIGINAL_PAYER_ID = "a5be84c9-24a0-42da-8031-a14e488cd510";
const FIXTURE_USERS = new Set([
  ORIGINAL_PAYER_ID,
  "ebff238e-b415-4ff1-bb5d-232c67307043", // Current owner, non-payer
]);

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": STAGING_ORIGIN,
};

function json(body: unknown, status: number, headers: Record<string, string> = corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function disabled(req: Request) {
  const headers = {
    ...corsHeaders,
    "Access-Control-Allow-Origin": "*",
    "X-Staging-Guard": "disabled",
    "Cache-Control": "no-store",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  return json({
    error: "staging_disabled",
    detail: "This function is disabled in the isolated security staging copy.",
  }, 503, headers);
}

interface StagingBackend extends RpcClient {
  getUserId(token: string): Promise<string | null>;
}

interface SmokeGuardOptions {
  authorizedStartUtc: string | undefined;
  backendUrl: string | undefined;
  backendRef: string | undefined;
  connectBackend(url: string): StagingBackend;
  openPortal(customer: string, beforeCreate: () => void): Promise<string>;
  now?: () => number;
}

export function createStagingPortalSmokeHandler({
  authorizedStartUtc,
  backendUrl,
  backendRef,
  connectBackend,
  openPortal,
  now = Date.now,
}: SmokeGuardOptions): (req: Request) => Promise<Response> {
  const startsAt = Date.parse(authorizedStartUtc ?? "");
  const validStart = authorizedStartUtc !== undefined && UTC_START.test(authorizedStartUtc) &&
    Number.isFinite(startsAt) && new Date(startsAt).toISOString() === authorizedStartUtc;
  const isOpen = () => {
    const time = now();
    return validStart && time >= startsAt && time < startsAt + WINDOW_MS;
  };

  return async (req) => {
    if (!isOpen() || req.headers.get("Origin") !== STAGING_ORIGIN) return disabled(req);

    let backend: string;
    try {
      backend = requireStagingPortalBackend(backendUrl, backendRef);
    } catch {
      return disabled(req);
    }

    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return disabled(req);

    const token = /^Bearer (\S+)$/.exec(req.headers.get("Authorization") ?? "")?.[1];
    if (!token) return json({ error: "Unauthorized" }, 401);

    const request = parsePortalRequest(await req.json().catch(() => ({})));
    if (!isOpen() || !request.ok || request.businessId !== FIXTURE_BUSINESS_ID ||
      request.providerEnv !== "sandbox") return disabled(req);

    try {
      const admin = connectBackend(backend);
      const userId = await admin.getUserId(token);
      if (!isOpen()) return disabled(req);
      if (!userId) return json({ error: "Unauthorized" }, 401);
      if (!FIXTURE_USERS.has(userId)) return disabled(req);

      // Both fixture users reach the original-payer decision. The current owner's role confers nothing.
      const authz = await authorizePortal(admin, {
        userId,
        businessId: request.businessId,
        billingEnv: request.billingEnv,
      });
      if (!isOpen()) return disabled(req);
      if (!authz.ok) return json({ error: PORTAL_UNAVAILABLE }, 403);
      if (userId !== ORIGINAL_PAYER_ID || authz.customerId !== FIXTURE_CUSTOMER_ID) return disabled(req);

      const url = await openPortal(authz.customerId, () => {
        if (!isOpen()) throw new Error("Staging portal window closed");
      });
      if (!isOpen()) return disabled(req);
      return json({ url }, 200);
    } catch {
      // Never expose provider errors, customer IDs, or expired-window session URLs.
      return isOpen() ? json({ error: PORTAL_UNAVAILABLE }, 400) : disabled(req);
    }
  };
}

import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { authorizeWorkerRequest, type WorkerAuthDeps } from "../../supabase/functions/news-campaign-worker/auth";

const ISS = "https://staging.example/auth/v1";
const NOW = 1_800_000_000;
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const forged = (claims: Record<string, unknown>) => `${b64({ alg: "none", typ: "JWT" })}.${b64(claims)}.`;
const forgedSigned = (claims: Record<string, unknown>) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.c2ln`;

function deps(over: Partial<WorkerAuthDeps> = {}) {
  const verifyToken = vi.fn(async () => null as Record<string, unknown> | null);
  const isStaff = vi.fn(async () => false);
  return { serviceKey: "server-secret-value", expectedIssuer: ISS, verifyToken, isStaff, nowSeconds: () => NOW, ...over };
}

describe("news-campaign-worker caller authentication", () => {
  it("denies an empty or malformed Authorization header without any verification or staff call", async () => {
    for (const h of [null, "", "Bearer ", "Basic abc", "Bearer a b"]) {
      const d = deps();
      expect(await authorizeWorkerRequest(h, d)).toEqual({ kind: "deny", status: 401 });
      expect(d.verifyToken).not.toHaveBeenCalled();
      expect(d.isStaff).not.toHaveBeenCalled();
    }
  });

  it("never trusts an unsigned/forged service_role payload (the previous atob decode)", async () => {
    for (const tok of [forged({ role: "service_role", iss: ISS, exp: NOW + 600 }), forgedSigned({ role: "service_role", iss: ISS, exp: NOW + 600 })]) {
      const d = deps();
      expect(await authorizeWorkerRequest(`Bearer ${tok}`, d)).toEqual({ kind: "deny", status: 403 });
      expect(d.verifyToken).toHaveBeenCalledTimes(1);
    }
  });

  it("denies verified service_role claims with wrong issuer, expired or missing exp", async () => {
    for (const claims of [{ role: "service_role", iss: "https://other/auth/v1", exp: NOW + 600 }, { role: "service_role", iss: ISS, exp: NOW - 1 }, { role: "service_role", iss: ISS }]) {
      const d = deps({ verifyToken: vi.fn(async () => claims) });
      expect(await authorizeWorkerRequest(`Bearer ${forgedSigned(claims)}`, d)).toEqual({ kind: "deny", status: 403 });
    }
  });

  it("denies when signature verification throws (fail closed)", async () => {
    const d = deps({ verifyToken: vi.fn(async () => { throw new Error("jwks unavailable"); }) });
    expect(await authorizeWorkerRequest(`Bearer ${forgedSigned({ role: "service_role" })}`, d)).toEqual({ kind: "deny", status: 403 });
  });

  it("accepts the exact configured server credential and verified unexpired service_role claims", async () => {
    const d = deps();
    expect(await authorizeWorkerRequest("Bearer server-secret-value", d)).toEqual({ kind: "service" });
    expect(d.isStaff).not.toHaveBeenCalled();
    const claims = { role: "service_role", iss: ISS, exp: NOW + 600 };
    const d2 = deps({ verifyToken: vi.fn(async () => claims) });
    expect(await authorizeWorkerRequest(`Bearer ${forgedSigned(claims)}`, d2)).toEqual({ kind: "service" });
  });

  it("does not accept a prefix/near-match of the server credential or an empty configured key", async () => {
    expect((await authorizeWorkerRequest("Bearer server-secret-valu", deps())).kind).toBe("deny");
    expect((await authorizeWorkerRequest("Bearer x", deps({ serviceKey: "" }))).kind).toBe("deny");
  });

  it("authorizes staff only via the server-checked staff RPC and denies ordinary users", async () => {
    const staff = deps({ verifyToken: vi.fn(async () => ({ role: "authenticated", iss: ISS, exp: NOW + 600 })), isStaff: vi.fn(async () => true) });
    expect(await authorizeWorkerRequest(`Bearer ${forgedSigned({ role: "authenticated" })}`, staff)).toEqual({ kind: "staff" });
    const user = deps({ verifyToken: vi.fn(async () => ({ role: "authenticated", iss: ISS, exp: NOW + 600 })), isStaff: vi.fn(async () => false) });
    expect(await authorizeWorkerRequest(`Bearer ${forgedSigned({ role: "authenticated" })}`, user)).toEqual({ kind: "deny", status: 403 });
    const throwing = deps({ isStaff: vi.fn(async () => { throw new Error("network"); }) });
    expect((await authorizeWorkerRequest("Bearer opaque", throwing)).kind).toBe("deny");
  });
});

describe("news-campaign-worker handler ordering (source contract)", () => {
  const src = readFileSync("supabase/functions/news-campaign-worker/index.ts", "utf8");
  it("keeps the staging guard as the first import", () => {
    expect(src.split("\n")[0]).toMatch(/^import "\.\.\/_shared\/staging_guard\.ts";/);
  });
  it("no longer decodes JWT payloads itself", () => {
    expect(src).not.toMatch(/atob\(/);
    expect(src).not.toMatch(/claims\.role\s*===\s*'service_role'/);
  });
  it("creates the service client and calls RPC/mail only after authorization denies are returned", () => {
    const handler = src.slice(src.indexOf("Deno.serve("));
    const auth = handler.indexOf("authorizeWorkerRequest(");
    const deny = handler.indexOf("if (auth.kind === 'deny')");
    const admin = handler.indexOf("createClient(url, serviceKey)");
    const firstAdminRpc = handler.indexOf("admin.rpc(");
    expect(auth).toBeGreaterThan(-1);
    expect(deny).toBeGreaterThan(auth);
    expect(admin).toBeGreaterThan(deny);
    expect(firstAdminRpc).toBeGreaterThan(admin);
  });
});

describe("newsletter delivery-state callers (source contract)", () => {
  it("news-subscribe calls news_delivery_state only through the server client, behind the staging guard", () => {
    const src = readFileSync("supabase/functions/news-subscribe/index.ts", "utf8");
    expect(src.split("\n")[0]).toMatch(/^import "\.\.\/_shared\/staging_guard\.ts";/);
    expect(src).toMatch(/const admin = createClient\(url, serviceKey\)/);
    expect(src).toMatch(/admin\.rpc\('news_delivery_state'\)/);
  });
});

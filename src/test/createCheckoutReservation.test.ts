import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { authorizeCheckout, NATIVE_NOT_AUTHORIZED, type CheckoutRequest, type RpcClient } from "../../supabase/functions/create-checkout/authorize";
import { openReservedCheckout } from "../../supabase/functions/create-checkout/reservation";

const db = new PGlite();
const owner: CheckoutRequest = {
  userId: "70000000-0000-4000-8000-000000000001",
  businessId: "70000000-0000-4000-8000-000000000010",
  environment: "test",
  planCode: "premium",
  interval: "monthly",
};
const delegate = { ...owner, userId: "70000000-0000-4000-8000-000000000002" };
const price = "price_checkout";
const reservations: Record<string, string> = {
  billing_reserve_directory_checkout_v1:
    "SELECT public.billing_reserve_directory_checkout_v1($1,$2,$3,$4,$5,$6) AS result",
  billing_finish_directory_checkout_v1:
    "SELECT public.billing_finish_directory_checkout_v1($1,$2,$3) AS result",
  billing_abandon_directory_checkout_v1:
    "SELECT public.billing_abandon_directory_checkout_v1($1) AS result",
};
const admin: RpcClient = {
  async rpc(name, args) {
    const query = reservations[name];
    if (!query) throw new Error("Unexpected database call " + name);
    const result = await db.query<{ result: unknown }>(query, Object.values(args));
    return { data: result.rows[0].result, error: null };
  },
};

type Provider = Parameters<typeof openReservedCheckout>[3];
const session = { id: "cs_fake", status: "open", client_secret: "payer-only-test-secret" };

function fakeProvider(onCreate?: (expiry: number, key: string) => Promise<void>) {
  const calls = { creates: 0, retrieves: 0 };
  const provider: Provider = {
    async retrieve() {
      calls.retrieves++;
      return session;
    },
    async prepare() {
      return {
        customerId: "cus_fake",
        async create(expiry, key) {
          calls.creates++;
          await onCreate?.(expiry, key);
          return session;
        },
      };
    },
  };
  return { calls, provider };
}

async function requestCheckout(request: CheckoutRequest, provider: Provider, service = admin) {
  const native: RpcClient = {
    rpc: async () => request.userId === owner.userId
      ? { data: { provider_price_id: price }, error: null }
      : { data: null, error: { message: NATIVE_NOT_AUTHORIZED } },
  };
  const currentCaller: RpcClient = {
    rpc: async () => ({
      data: {
        business_id: request.businessId,
        plan_code: request.planCode,
        billing_interval: request.interval,
        environment: request.environment,
        provider_price_id: price,
      },
      error: null,
    }),
  };
  const auth = await authorizeCheckout(native, () => currentCaller, request);
  if (!auth.ok) throw new Error("Expected authorized fixture");
  return openReservedCheckout(service, request, auth.providerPriceId, provider);
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;
    CREATE TYPE public.billing_environment AS ENUM ('test', 'live');
    CREATE TYPE public.billing_interval AS ENUM ('monthly', 'annual');
    CREATE TABLE public.directory_checkout_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL, user_id uuid NOT NULL,
      environment public.billing_environment NOT NULL, plan_code text NOT NULL,
      billing_interval public.billing_interval NOT NULL, provider text NOT NULL DEFAULT 'stripe',
      provider_price_id text NOT NULL, provider_session_id text, provider_customer_id text,
      status text NOT NULL, expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE public.directory_subscriptions (
      business_id uuid NOT NULL, environment public.billing_environment NOT NULL, billing_status text NOT NULL
    );
  `);
  await db.exec(readFileSync("drizzle/migrations/0041_p5_directory_checkout_reservations.sql", "utf8"));
}, 30000);

beforeEach(async () => db.exec("TRUNCATE public.directory_checkout_sessions, public.directory_subscriptions"));
afterAll(async () => db.close());

it.each([
  ["owner", owner, delegate],
  ["delegate", delegate, owner],
] as const)("allows only one provider session when the %s wins a concurrent checkout", async (_name, winner, loser) => {
  let start!: () => void;
  let finish!: () => void;
  const started = new Promise<void>((resolve) => { start = resolve; });
  const complete = new Promise<void>((resolve) => { finish = resolve; });
  const first = fakeProvider(async (expiry, key) => {
    const { rows } = await db.query<{ id: string; expires: number }>(
      "SELECT id, extract(epoch FROM provider_expires_at)::int AS expires FROM public.directory_checkout_sessions",
    );
    expect(rows).toEqual([{ id: key, expires: expiry }]);
    start();
    await complete;
  });
  const other = fakeProvider();
  const opening = requestCheckout(winner, first.provider);
  await Promise.race([started, opening]);
  try {
    expect(await requestCheckout(loser, other.provider)).toEqual({ kind: "busy" });
    expect(await requestCheckout(winner, other.provider)).toEqual({ kind: "busy" });
  } finally {
    finish();
  }
  expect(await opening).toEqual({ kind: "open", clientSecret: session.client_secret, reused: false });
  expect(await requestCheckout(loser, other.provider)).toEqual({ kind: "busy" });
  expect(await requestCheckout({ ...winner, interval: "annual" }, other.provider)).toEqual({ kind: "busy" });
  expect(other.calls).toEqual({ creates: 0, retrieves: 0 });
  expect(await requestCheckout(winner, first.provider)).toEqual({ kind: "open", clientSecret: session.client_secret, reused: true });
  expect(first.calls).toEqual({ creates: 1, retrieves: 1 });
});

it("allows a different provider environment for the same business", async () => {
  const test = fakeProvider();
  const live = fakeProvider();
  const results = await Promise.all([
    requestCheckout(owner, test.provider),
    requestCheckout({ ...delegate, environment: "live" }, live.provider),
  ]);
  expect(results.map((r) => r.kind)).toEqual(["open", "open"]);
  expect([test.calls.creates, live.calls.creates]).toEqual([1, 1]);
});

it("releases the slot when preparation fails before provider creation", async () => {
  const retry = fakeProvider();
  const provider = { ...retry.provider, async prepare() { throw new Error("Preparation failed"); } };
  await expect(requestCheckout(owner, provider)).rejects.toThrow("Preparation failed");
  expect((await requestCheckout(delegate, retry.provider)).kind).toBe("open");
  expect(retry.calls.creates).toBe(1);
});

it("fails closed after an ambiguous provider response and recovers after provider expiry", async () => {
  const timedOut = fakeProvider(async () => { throw new Error("Provider timeout"); });
  const retry = fakeProvider();
  await expect(requestCheckout(owner, timedOut.provider)).rejects.toThrow("Provider timeout");
  expect(await requestCheckout(delegate, retry.provider)).toEqual({ kind: "busy" });
  await db.exec("UPDATE public.directory_checkout_sessions SET provider_expires_at=now()-interval '2 minutes'");
  expect((await requestCheckout(delegate, retry.provider)).kind).toBe("open");
  expect(retry.calls.creates).toBe(1);
});

it("keeps the slot and withholds the secret if recording a provider session fails", async () => {
  const provider = fakeProvider();
  const badWriter: RpcClient = {
    rpc: (name, args) => name === "billing_finish_directory_checkout_v1"
      ? Promise.resolve({ data: null, error: { message: "Database write failed" } })
      : admin.rpc(name, args),
  };
  await expect(requestCheckout(owner, provider.provider, badWriter)).rejects.toThrow("Could not record checkout");
  expect(await requestCheckout(delegate, provider.provider)).toEqual({ kind: "busy" });
  expect(provider.calls).toEqual({ creates: 1, retrieves: 0 });
});

it("protects previously created sessions when their local expiry is earlier than the provider limit", async () => {
  const { provider, calls } = fakeProvider();
  await db.query(`
    INSERT INTO public.directory_checkout_sessions (
      business_id,user_id,environment,plan_code,billing_interval,provider_price_id,provider_session_id,status,expires_at
    ) VALUES ($1,$2,'test','premium','monthly',$3,'cs_legacy','expired',now()-interval '1 minute')
  `, [owner.businessId, owner.userId, price]);
  expect(await requestCheckout(delegate, provider)).toEqual({ kind: "busy" });
  expect(calls).toEqual({ creates: 0, retrieves: 0 });
});

it("blocks a replacement when a current subscription appeared after authorization", async () => {
  const { provider, calls } = fakeProvider();
  await db.query("INSERT INTO public.directory_subscriptions VALUES ($1,'test','active')", [owner.businessId]);
  expect(await requestCheckout(delegate, provider)).toEqual({ kind: "busy" });
  expect(calls).toEqual({ creates: 0, retrieves: 0 });
});

it("makes reservation RPCs service-only and enforces an open-slot unique index", async () => {
  const { rows } = await db.query<{ anon: boolean; authenticated: boolean; service: boolean }>(`
    SELECT has_function_privilege('anon', f.oid, 'EXECUTE') AS anon,
           has_function_privilege('authenticated', f.oid, 'EXECUTE') AS authenticated,
           has_function_privilege('service_role', f.oid, 'EXECUTE') AS service
    FROM pg_proc f WHERE f.proname IN (
      'billing_reserve_directory_checkout_v1','billing_finish_directory_checkout_v1','billing_abandon_directory_checkout_v1'
    )
  `);
  expect(rows).toEqual(Array(3).fill({ anon: false, authenticated: false, service: true }));
  await requestCheckout(owner, fakeProvider().provider);
  await expect(db.exec(`
    INSERT INTO public.directory_checkout_sessions (
      business_id,user_id,environment,plan_code,billing_interval,provider_price_id,status,expires_at,provider_expires_at
    ) SELECT business_id,user_id,environment,plan_code,billing_interval,provider_price_id,status,expires_at,provider_expires_at
    FROM public.directory_checkout_sessions
  `)).rejects.toMatchObject({ code: "23505" });
});

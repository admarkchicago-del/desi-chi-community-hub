import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";

// Regression for the Prompt 5 reservation defect: a checkout Stripe has already reported expired
// kept the business's single checkout slot busy until its original one-hour deadline.
const dir = "drizzle/migrations";
function migration(suffix: string, override?: string) {
  if (override) return readFileSync(override, "utf8");
  const file = readdirSync(dir).find((name) => name.endsWith(suffix));
  if (!file) throw new Error("Missing migration ending in " + suffix);
  return readFileSync(`${dir}/${file}`, "utf8");
}

const db = new PGlite();
const business = "70000000-0000-4000-8000-000000000010";
const payer = "70000000-0000-4000-8000-000000000001";
const other = "70000000-0000-4000-8000-000000000002";
const price = "price_checkout";
const session = "cs_test_expired_one";

async function reserve(user = payer, environment = "test") {
  const { rows } = await db.query<{ result: { kind: string } }>(
    "SELECT public.billing_reserve_directory_checkout_v1($1,$2,$3,'premium','monthly',$4) AS result",
    [user, business, environment, price],
  );
  return rows[0].result.kind;
}

/** A recorded checkout whose original provider deadline is still well in the future. */
async function recorded(status: string, opts: { user?: string; session?: string | null; environment?: string } = {}) {
  await db.query(
    `INSERT INTO public.directory_checkout_sessions
       (business_id, user_id, environment, plan_code, billing_interval, provider_price_id,
        provider_session_id, status, expires_at, provider_expires_at)
     VALUES ($1,$2,$3,'premium','monthly',$4,$5,$6, now() + interval '50 minutes', now() + interval '50 minutes')`,
    [business, opts.user ?? payer, opts.environment ?? "test", price,
      opts.session === undefined ? session : opts.session, status],
  );
}

async function ledger(event: {
  id?: string; type?: string; environment?: string; object?: string | null;
  status?: string; error?: string | null; processed?: boolean;
} = {}) {
  await db.query(
    `INSERT INTO public.billing_webhook_events
       (provider_event_id, event_type, environment, object_id, processing_status, error, processed_at, attempt_count)
     VALUES ($1,$2,$3,$4,$5,$6, CASE WHEN $7 THEN now() END, 1)`,
    [event.id ?? "evt_one", event.type ?? "checkout.session.expired", event.environment ?? "test",
      event.object === undefined ? session : event.object, event.status ?? "processed",
      event.error ?? null, event.processed ?? true],
  );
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
    CREATE TABLE public.billing_webhook_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider text NOT NULL DEFAULT 'stripe',
      provider_event_id text NOT NULL, event_type text NOT NULL,
      environment public.billing_environment NOT NULL DEFAULT 'test', object_id text,
      event_created_at timestamptz, received_at timestamptz NOT NULL DEFAULT now(), processed_at timestamptz,
      processing_status text NOT NULL DEFAULT 'received', attempt_count integer NOT NULL DEFAULT 0, error text,
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (provider, provider_event_id)
    );
  `);
  await db.exec(migration("_p5_directory_checkout_reservations.sql"));
  await db.exec(migration("_p5_checkout_signed_expiry_release.sql", process.env.P5_EXPIRY_MIGRATION));
}, 30000);

beforeEach(async () => db.exec(
  "TRUNCATE public.directory_checkout_sessions, public.directory_subscriptions, public.billing_webhook_events",
));
afterAll(async () => db.close());

it("frees the slot at once when Stripe's processed expiry is on record, keeping the original deadline", async () => {
  await recorded("expired");
  await ledger();
  const before = await db.query("SELECT expires_at, provider_expires_at, status FROM public.directory_checkout_sessions");
  expect(await reserve(other)).toBe("reserved");
  const after = await db.query(
    "SELECT expires_at, provider_expires_at, status FROM public.directory_checkout_sessions WHERE provider_session_id = $1",
    [session],
  );
  expect(after.rows).toEqual(before.rows);
});

it("keeps the slot busy when a locally expired checkout has no recorded Stripe expiry", async () => {
  await recorded("expired");
  expect(await reserve(other)).toBe("busy");
  expect(await reserve(payer)).toBe("busy");
});

it.each([
  ["failed", { status: "failed", error: "boom", processed: false }],
  ["still processing", { status: "processing", processed: false }],
  ["only received", { status: "received", processed: false }],
  ["ignored", { status: "ignored", processed: false }],
  ["processed but carrying an error", { error: "boom" }],
  ["processed without a processed time", { processed: false }],
  ["for the other environment", { environment: "live" }],
  ["an async payment failure", { type: "checkout.session.async_payment_failed" }],
  ["a completed session", { type: "checkout.session.completed" }],
  ["for another session", { object: "cs_test_someone_else" }],
  ["without a session", { object: null }],
] as const)("does not release on an expiry event that is %s", async (_name, event) => {
  await recorded("expired");
  await ledger(event);
  expect(await reserve(other)).toBe("busy");
});

it("does not release when the expiry was processed but the checkout row never became expired", async () => {
  await recorded("open");
  await ledger();
  expect(await reserve(other)).toBe("busy");
  expect(await reserve(payer)).toBe("reuse");
});

it("does not release a recorded checkout that has no provider session", async () => {
  await recorded("expired", { session: null });
  await ledger({ object: null });
  expect(await reserve(other)).toBe("busy");
});

it("still refuses while the business has an active subscription", async () => {
  await recorded("expired");
  await ledger();
  await db.query("INSERT INTO public.directory_subscriptions VALUES ($1,'test','active')", [business]);
  expect(await reserve(other)).toBe("busy");
});

it("lets only one replacement in after a proven expiry", async () => {
  await recorded("expired");
  await ledger();
  expect(await reserve(other)).toBe("reserved");
  expect(await reserve(payer)).toBe("busy");
  expect(await reserve(other)).toBe("busy"); // no provider session yet, so not reusable
  const { rows } = await db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM public.directory_checkout_sessions WHERE status = 'open'",
  );
  expect(rows[0].n).toBe(1);
});

it("keeps a competing open checkout blocking next to a proven expiry", async () => {
  await recorded("expired");
  await ledger();
  await recorded("open", { user: other, session: "cs_test_open_two" });
  expect(await reserve(payer)).toBe("busy");
  expect(await reserve(other)).toBe("reuse");
});

it("keeps the safety margin and the legacy fallback for unproven rows", async () => {
  await db.query(
    `INSERT INTO public.directory_checkout_sessions
       (business_id, user_id, environment, plan_code, billing_interval, provider_price_id,
        provider_session_id, status, expires_at, provider_expires_at)
     VALUES ($1,$2,'test','premium','monthly',$3,'cs_test_margin','open', now() - interval '30 seconds', now() - interval '30 seconds')`,
    [business, payer, price],
  );
  expect(await reserve(other)).toBe("busy");
  await db.exec("TRUNCATE public.directory_checkout_sessions");
  await db.query(
    `INSERT INTO public.directory_checkout_sessions
       (business_id, user_id, environment, plan_code, billing_interval, provider_price_id,
        provider_session_id, status, expires_at, provider_expires_at)
     VALUES ($1,$2,'test','premium','monthly',$3,'cs_test_legacy','expired', now() - interval '1 hour', NULL)`,
    [business, payer, price],
  );
  expect(await reserve(other)).toBe("busy");
});

import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";

// Local fixtures supply Auth and the legacy Directory table. The identity engine
// and Directory adapters are the actual SQL. No hosted credentials are involved.
const db = new PGlite();
const id = (n: number) => `a6100000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [owner, delegate, otherOwner, analyst, listing, otherListing] = [1, 2, 3, 4, 11, 12].map(id);

interface EditorListing {
  id: string;
  name: string;
  status: string;
  description: string | null;
  hours: Record<string, string>;
  revision: string;
}

async function asUser<T>(user: string, sql: string, args: unknown[] = [], verified = true) {
  return db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.jwt.claims',$1,true), set_config('test.session_valid',$2,true), set_config('test.fresh','on',true)", [
      JSON.stringify({ sub: user, role: "authenticated", session_id: user }), verified ? "on" : "off",
    ]);
    await tx.exec("SET LOCAL ROLE authenticated");
    return (await tx.query<T>(sql, args)).rows;
  });
}

const read = async (user: string, business = listing, verified = true) =>
  (await asUser<{ listing: EditorListing }>(user, "SELECT public.directory_listing_read_v1($1) AS listing", [business], verified))[0].listing;
const update = async (user: string, business: string, revision: string, patch: Record<string, unknown>) =>
  (await asUser<{ listing: EditorListing }>(user, "SELECT public.directory_listing_update_v1($1,$2,$3) AS listing", [business, revision, JSON.stringify(patch)]))[0].listing;

async function invite(user: string, role: string) {
  const [{ invite }] = await asUser<{ invite: string }>(owner,
    "SELECT public.identity_invite_create_v1('business',$1,$2,$3) AS invite", [listing, role, `${user}@example.test`]);
  const { rows: [{ token }] } = await db.query<{ token: string }>(
    "SELECT token FROM private.identity_invite_test_sink WHERE invitation_id=$1", [invite]);
  await asUser(user, "SELECT public.identity_invite_accept_v1($1)", [token]);
}

beforeAll(async () => {
  await db.exec(readFileSync("scripts/staging/m5_local/stub.sql", "utf8"));
  await db.exec(`
    ALTER TABLE public.businesses ADD COLUMN description text, ADD COLUMN hours jsonb DEFAULT '{}',
      ADD COLUMN status text NOT NULL DEFAULT 'pending', ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
      ADD COLUMN email text, ADD COLUMN logo text, ADD COLUMN plan text DEFAULT 'free';
    CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
    CREATE TRIGGER trg_businesses_updated BEFORE UPDATE ON public.businesses
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
    CREATE FUNCTION public.business_entitlement_int(uuid, text, integer) RETURNS integer LANGUAGE sql STABLE AS $$ SELECT $3 $$;
    ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, UPDATE ON public.businesses TO authenticated;
    CREATE POLICY own_listing_read ON public.businesses FOR SELECT TO authenticated USING (owner_id=auth.uid());
    CREATE POLICY own_listing_update ON public.businesses FOR UPDATE TO authenticated
      USING (owner_id=auth.uid()) WITH CHECK (owner_id=auth.uid());
  `);
  for (const migration of [
    "0027_p4_entity_registry_and_owner_sync.sql",
    "0030_p4_closeout_facet_revocation_and_grant_provenance.sql",
    "0031_p5_governed_entity_transfer.sql",
    "0032_p5_permission_engine_invites_actors_bootstrap.sql",
    "0033_p5_suspended_invites_effective_access.sql",
  ]) await db.exec(readFileSync(`drizzle/migrations/${migration}`, "utf8"));
  await db.exec(`
    INSERT INTO auth.users(id,email,email_confirmed_at) SELECT u, u::text||'@example.test', now()
      FROM unnest(ARRAY['${owner}', '${delegate}', '${otherOwner}', '${analyst}']::uuid[]) AS u;
    INSERT INTO public.profiles(user_id) SELECT id FROM auth.users;
    INSERT INTO public.businesses(id,name,slug,category,owner_id,description,email,logo) VALUES
      ('${listing}','Business A','a','test','${owner}','Starting description','private@example.test','private-media-reference'),
      ('${otherListing}','Business B','b','test','${otherOwner}',NULL,NULL,NULL);
  `);
  await db.exec(readFileSync("scripts/staging/p6_directory_listing_access.sql", "utf8"));
}, 30000);

afterAll(async () => { await db.close(); });

it("preserves canonical-owner read and edit while professional access is off", async () => {
  const before = await read(owner);
  expect(Object.keys(before).sort()).toEqual(["description", "hours", "id", "name", "revision", "status"]);
  expect(before.description).toBe("Starting description");
  expect(await update(owner, listing, before.revision, { description: "Owner edit" }))
    .toMatchObject({ id: listing, description: "Owner edit", status: "pending" });
  await expect(read(delegate)).rejects.toMatchObject({ code: "42501" });
  await expect(read(owner, listing, false)).rejects.toMatchObject({ code: "42501" });
});

it("grants the invited editor only the permitted listing operations and revokes both in the same session", async () => {
  await db.exec("UPDATE private.identity_launch_flags SET enabled=true WHERE flag='professional_workspaces'");
  try {
    await invite(delegate, "content_editor");
    await invite(analyst, "analyst");
    const before = await read(delegate);
    await expect(read(analyst)).rejects.toMatchObject({ code: "42501" });
    await expect(read(otherOwner)).rejects.toMatchObject({ code: "42501" });
    await expect(read(delegate, otherListing)).rejects.toMatchObject({ code: "42501" });
    await expect(update(delegate, otherListing, before.revision, { description: "Wrong business" }))
      .rejects.toMatchObject({ code: "42501" });
    expect(await asUser(delegate, "UPDATE public.businesses SET description='Direct update' WHERE id=$1 RETURNING id", [listing])).toEqual([]);
    await expect(update(delegate, listing, before.revision, { owner_id: delegate, description: "Mixed patch" }))
      .rejects.toMatchObject({ code: "22023" });
    await expect(update(delegate, listing, before.revision, { logo: "private-media-reference" }))
      .rejects.toMatchObject({ code: "22023" });
    await expect(update(delegate, listing, before.revision, { description: "a".repeat(801) }))
      .rejects.toMatchObject({ code: "23514" });
    await expect(update(delegate, listing, before.revision, { hours: { monday: "9:00 AM - 8:00 AM" } }))
      .rejects.toMatchObject({ code: "22023" });
    const saved = await update(delegate, listing, before.revision, {
      description: "Delegate edit", hours: { monday: "9:00 AM - 5:00 PM", sunday: "Closed" },
    });
    expect(saved).toMatchObject({ description: "Delegate edit", hours: { monday: "9:00 AM - 5:00 PM", sunday: "Closed" } });
    await expect(update(delegate, listing, before.revision, { description: "Stale edit" }))
      .rejects.toMatchObject({ code: "PT409" });
    const { rows: [{ member_id }] } = await db.query<{ member_id: string }>(
      "SELECT m.id AS member_id FROM public.entity_members m JOIN public.businesses b ON b.entity_id=m.entity_id WHERE b.id=$1 AND m.user_id=$2", [listing, delegate]);
    await asUser(owner, "SELECT public.identity_member_revoke_v1($1,'business',$2)", [member_id, listing]);
    await expect(read(delegate)).rejects.toMatchObject({ code: "42501" });
    await expect(update(delegate, listing, saved.revision, { description: "Revoked edit" }))
      .rejects.toMatchObject({ code: "42501" });
    expect(await read(owner)).toEqual(saved);
    expect((await read(otherOwner, otherListing)).description).toBeNull();
  } finally {
    await db.exec("UPDATE private.identity_launch_flags SET enabled=false WHERE flag='professional_workspaces'");
  }
});

it("does not expose the public adapters to anonymous callers or the private helpers to browser roles", async () => {
  const { rows } = await db.query(`SELECT
    has_function_privilege('anon','public.directory_listing_read_v1(uuid)','execute') AS anonymous_read,
    has_function_privilege('anon','public.directory_listing_update_v1(uuid,timestamptz,jsonb)','execute') AS anonymous_write,
    has_function_privilege('authenticated','private.directory_listing_require_editor_v1(uuid,public.businesses)','execute') AS private_authority,
    private.identity_flag('professional_workspaces') AS professional_enabled`);
  expect(rows).toEqual([{ anonymous_read: false, anonymous_write: false, private_authority: false, professional_enabled: false }]);
});

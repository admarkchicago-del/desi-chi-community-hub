import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
// TEMPORARY QA utility — resets test-mode QA account passwords so the
// automated Stripe E2E runners can sign in. Deleted after the D8 run.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  const { token, password } = await req.json().catch(() => ({}));
  if (token !== Deno.env.get("QA_RESET_TOKEN")) {
    return new Response("forbidden", { status: 403 });
  }
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (error) return new Response(error.message, { status: 500 });
  const out: Record<string, string> = {};
  for (const u of data.users) {
    if (!u.email?.startsWith("qa-")) continue;
    const { error: e } = await admin.auth.admin.updateUserById(u.id, {
      password,
      email_confirm: true,
    });
    out[u.email] = e ? `error: ${e.message}` : u.id;
  }
  return new Response(JSON.stringify(out), {
    headers: { "Content-Type": "application/json" },
  });
});

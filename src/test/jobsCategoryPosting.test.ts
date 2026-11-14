/**
 * Regression test for the P1 live posting defect:
 * `null value in column "category_slug" of relation "jobs" violates not-null constraint`
 *
 * The job-draft creation path is server-authoritative: `jobs_save_draft` must
 * resolve the submitted category against the canonical `job_categories` table
 * and persist that slug on INSERT. Missing/invalid categories must be rejected
 * cleanly (never reaching the NOT NULL constraint).
 *
 * Runs only when a real authenticated session is available in the environment
 * (sandbox / CI with LOVABLE_BROWSER_SUPABASE_* injected); otherwise skipped.
 */
import { beforeAll, describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;
const session = process.env.LOVABLE_BROWSER_SUPABASE_SESSION_JSON;

const live = Boolean(url && key && session);

let hasEmployer = false;

describe.skipIf(!live)("jobs_save_draft category resolution", () => {
  const client = () => {
    const sb = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = JSON.parse(session!);
    return { sb, token: s.access_token as string, refresh: s.refresh_token as string };
  };

  /* The posting path is employer-gated. We never provision QA supply here —
     when the session account has no employer profile the live assertions skip. */
  beforeAll(async () => {
    const { sb, token, refresh } = client();
    await sb.auth.setSession({ access_token: token, refresh_token: refresh });
    const { data } = await sb.rpc("jobs_my_employer");
    hasEmployer = Array.isArray(data) ? data.length > 0 : Boolean(data);
  });

  const draft = async (payload: Record<string, unknown>) => {
    const { sb, token, refresh } = client();
    await sb.auth.setSession({ access_token: token, refresh_token: refresh });
    return sb.rpc("jobs_save_draft", { _job_id: null, _payload: payload });
  };

  it("rejects a draft with no category before any row is created", async () => {
    if (!hasEmployer) return;
    const { error } = await draft({ title: "Regression No Category" });
    expect(error?.message ?? "").toMatch(/category/i);
    expect(error?.message ?? "").not.toMatch(/not-null|null value/i);
  });

  it("rejects a category outside the canonical Jobs taxonomy", async () => {
    if (!hasEmployer) return;
    // "restaurants" is a Directory business category, not a Jobs category.
    const { error } = await draft({ title: "Regression Bad Category", category_slug: "restaurants" });
    expect(error?.message ?? "").toMatch(/valid job category/i);
  });

  it("persists the canonical slug for a valid Jobs category", async () => {
    if (!hasEmployer) return;
    const { sb, token, refresh } = client();
    await sb.auth.setSession({ access_token: token, refresh_token: refresh });
    const { data, error } = await sb.rpc("jobs_save_draft", {
      _job_id: null,
      _payload: {
        title: `Regression Line Cook ${Date.now()}`,
        category_slug: "restaurant-food",
        city: "Chicago",
        state: "IL",
        description: "Regression coverage for category persistence.",
      },
    });
    expect(error).toBeNull();
    expect(data).toBeTruthy();

    const { data: row } = await sb.rpc("jobs_get_draft", { _job_id: data });
    const record = Array.isArray(row) ? row[0] : row;
    expect((record as { category_slug?: string } | null)?.category_slug).toBe("restaurant-food");
  });
});

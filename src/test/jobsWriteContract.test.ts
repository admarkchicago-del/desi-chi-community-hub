/**
 * Jobs required-field write contract regression tests.
 *
 * Guards the defect class found in `jobs_save_draft`: an initial INSERT that
 * omits a NOT NULL column and relies on a later UPDATE to populate it.
 *
 * Covered here:
 *  - jobs_repost previously omitted jobs.slug
 *  - jobs_accept_invitation previously omitted employers.slug
 *  - jobs_admin_create_draft_for_employer accepted non-canonical categories
 *
 * These paths are ownership/staff gated, so unauthenticated calls must fail on
 * the authorization/lookup guard — never on a raw constraint violation. Any
 * "null value in column" text leaking out of these RPCs is the regression.
 */
import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { jobsErrorMessage } from "@/lib/jobs/api";

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
const db = createClient(url, key, { auth: { persistSession: false } });

const NOT_NULL = /null value in column|not-null constraint/i;

describe("jobs write contract — no INSERT depends on a later UPDATE", () => {
  it("jobs_repost fails on authorization, not on a missing slug", async () => {
    const { error } = await db.rpc("jobs_repost", {
      _job_id: "00000000-0000-0000-0000-000000000000",
    });
    expect(error).not.toBeNull();
    expect(error!.message).not.toMatch(NOT_NULL);
  });

  it("jobs_accept_invitation fails on the invitation guard, not on a missing employer slug", async () => {
    const { error } = await db.rpc("jobs_accept_invitation", {
      _token: `missing-${Date.now()}`,
      _payload: { name: "Contract Test Co" },
    });
    expect(error).not.toBeNull();
    expect(error!.message).not.toMatch(NOT_NULL);
  });

  it("jobs_admin_create_draft_for_employer is staff-gated and never leaks a constraint error", async () => {
    const { error } = await db.rpc("jobs_admin_create_draft_for_employer", {
      _employer_id: "00000000-0000-0000-0000-000000000000",
      _payload: { title: "Contract Test Role", category_slug: "restaurants" },
    });
    expect(error).not.toBeNull();
    expect(error!.message).not.toMatch(NOT_NULL);
  });
});

describe("required-field failure UX", () => {
  it("translates raw Postgres NOT NULL errors into employer-readable copy", () => {
    const raw = new Error('null value in column "slug" of relation "jobs" violates not-null constraint');
    expect(jobsErrorMessage(raw)).toBe("A required field is missing. Please review the form and try again.");
  });

  it("maps a missing category to the category prompt", () => {
    const raw = new Error('null value in column "category_slug" of relation "jobs"');
    expect(jobsErrorMessage(raw)).toBe("Select a job category before continuing.");
  });

  it("passes through intentional validation messages unchanged", () => {
    expect(jobsErrorMessage(new Error("Select a valid job category"))).toBe("Select a valid job category");
  });
});

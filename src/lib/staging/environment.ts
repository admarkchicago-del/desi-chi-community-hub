// STAGING-ONLY: identity security staging copy. Strip from any portable patch.
export const STAGING_BACKEND_REF = "aixgvkpakcwjudcrofxb";
export const STAGING_BACKEND_ORIGIN = "https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud";
export const FORBIDDEN_BACKEND_REFS = ["bcimdzwqgpkrfexutmoo"];
// Backend/telemetry families that must never be reached except the approved origin.
const GUARDED_HOST_SUFFIXES = [".supabase.co", ".supabase.in", ".lovable.cloud", "google-analytics.com", "googletagmanager.com", "posthog.com", "sentry.io", "js.stripe.com", "api.stripe.com"];

export const isStagingCopy = () => import.meta.env.VITE_SUPABASE_PROJECT_ID === STAGING_BACKEND_REF;

export function configuredBackendError(url = import.meta.env.VITE_SUPABASE_URL, ref = import.meta.env.VITE_SUPABASE_PROJECT_ID): string | null {
  if (ref !== STAGING_BACKEND_REF) return "backend ref is not the approved staging ref";
  let u: URL;
  try { u = new URL(String(url)); } catch { return "backend URL unparseable"; }
  if (u.username || u.password) return "backend URL has userinfo";
  if (u.origin !== STAGING_BACKEND_ORIGIN) return "backend origin is not the approved staging origin";
  return null;
}

/** Returns a reason when a request target is not allowed in staging, else null. */
export function blockedTargetReason(target: string, base = "http://localhost"): string | null {
  let u: URL;
  try { u = new URL(target, base); } catch { return null; }
  if (FORBIDDEN_BACKEND_REFS.some((r) => u.href.includes(r))) return "forbidden source backend";
  if (u.origin === STAGING_BACKEND_ORIGIN) return null;
  const host = u.hostname;
  if (GUARDED_HOST_SUFFIXES.some((s) => host === s.replace(/^\./, "") || host.endsWith(s))) return `blocked staging egress: ${host}`;
  return null;
}

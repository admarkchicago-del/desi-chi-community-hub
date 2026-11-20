// STAGING-ONLY display: a fixed reason label shown on the reset page so a tester can report WHY a
// recovery link closed without sharing links, codes or account details. Nothing is logged or sent.
// Outside the isolated staging backend this renders nothing; the labels themselves carry no secrets.
const STAGING = import.meta.env.VITE_SUPABASE_PROJECT_ID === "aixgvkpakcwjudcrofxb";
const SAFE = /^[a-z][a-z0-9_]{0,63}$/;
export function recoveryReference(ref: string | null | undefined): string {
  return STAGING && ref && SAFE.test(ref) ? ` Staging reference: ${ref}.` : "";
}

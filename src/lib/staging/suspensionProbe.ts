// TEMPORARY STAGING ONLY. No recovery, refresh, signout, retry or telemetry.
import { probeGate, PROBE_USER_ID, type ProbeClient } from "./assuranceProbe";
export const SUSPENSION_ORIGIN = "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
export type SuspensionClient = ProbeClient & { functions: { invoke: (name: string) => Promise<{ data: unknown; error: unknown }> } };
export type SuspensionResult = { pass: boolean; message: string };

// Synchronous latch survives page remounts in this tab. No automatic retry after uncertain outcomes.
export function createSuspensionAttempt() {
  let attempted = false;
  return async (client: SuspensionClient, origin = window.location.origin): Promise<SuspensionResult> => {
    if (attempted) return { pass: false, message: "This page already attempted the test. Do not retry; wait five minutes." };
    attempted = true;
    try {
      const { data } = await client.auth.getUser();
      const gate = probeGate(data.user?.id);
      if (gate || origin !== SUSPENSION_ORIGIN || data.user?.id !== PROBE_USER_ID) return { pass: false, message: gate ?? "Open the approved staging preview to run this test." };
      const mutation = await client.functions.invoke("staging-disposable-ban");
      const value = mutation.data as { ok?: unknown; duration_seconds?: unknown } | null;
      if (mutation.error || value?.ok !== true || value.duration_seconds !== 300) return { pass: false, message: "Suspension was not confirmed. Do not retry; wait five minutes before trying to sign in." };
      const denied = await client.rpc("account_security_require_v1");
      const pass = denied.error?.code === "42501";
      return { pass, message: pass
        ? "PASS — the protected check refused the existing sign-in (42501). This alone cannot distinguish suspension from expired authenticator freshness. Manually refresh, then try signing in. This is not proof all sessions were revoked."
        : "FAIL — suspension was confirmed, but the app did not return the expected denial (42501). Wait five minutes; do not repeat the suspension." };
    } catch { return { pass: false, message: "The result is unknown. A suspension may have started. Do not retry; wait five minutes." }; }
  };
}
export const runSuspensionProbe = createSuspensionAttempt();
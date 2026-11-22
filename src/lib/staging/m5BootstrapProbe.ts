// STAGING-ONLY: one operator attempt, never also invoke via bridge.
import { probeGate, type ProbeClient } from "./assuranceProbe";
import { configuredBackendError, isStagingCopy } from "./environment";
import { M5_PREVIEW_ORIGIN } from "./m5ReadProbe";

export const BOOTSTRAP_ATTEMPT_KEY = "staging-m5-bootstrap-once-2026-11-22";
export type BootstrapOutcome = { status: "PASS" | "BLOCKED" | "INDETERMINATE"; label: string };
export type AttemptStore = Pick<Storage, "getItem" | "setItem">;
export type AttemptLock = { request<T>(name: string, callback: () => Promise<T>): Promise<T> };
const object = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

export function validPersonalBootstrap(v: unknown): boolean {
  return object(v) && v.professional_enabled === false && object(v.user) && v.user.has_profile === true
    && typeof v.user.display_name === "string" && Array.isArray(v.workspaces) && v.workspaces.length === 1
    && object(v.workspaces[0]) && v.workspaces[0].kind === "personal"
    && Array.isArray(v.actors) && v.actors.length === 1 && object(v.actors[0])
    && v.actors[0].kind === "profile" && uuid(v.actors[0].actor_id)
    && Array.isArray(v.assignments) && v.assignments.length === 0;
}

export function bootstrapAttemptAvailable(store: AttemptStore): boolean {
  try { return store.getItem(BOOTSTRAP_ATTEMPT_KEY) === null; } catch { return false; }
}

export async function runBootstrapOnce(client: ProbeClient, store: AttemptStore, lock: AttemptLock | undefined,
  origin = globalThis.location?.origin, stillMounted: () => boolean = () => true): Promise<BootstrapOutcome> {
  const blocked = (label: string): BootstrapOutcome => ({ status: "BLOCKED", label });
  if (origin !== M5_PREVIEW_ORIGIN || !isStagingCopy() || configuredBackendError()) return blocked("Approved staging origin and backend required; no bootstrap call.");
  if (!lock) return blocked("Browser attempt lock unavailable; no bootstrap call.");
  try {
    return await lock.request(BOOTSTRAP_ATTEMPT_KEY, async () => {
      if (!bootstrapAttemptAvailable(store)) return blocked("Attempt already reserved or used; do not retry. Operator review required.");
      // Persist before any await. No reset path, even for errors or pre-dispatch cancellation.
      store.setItem(BOOTSTRAP_ATTEMPT_KEY, "reserved");
      if (store.getItem(BOOTSTRAP_ATTEMPT_KEY) !== "reserved") return blocked("Attempt could not be durably reserved; no bootstrap call.");
      const before = await client.auth.getUser();
      if ((before as { error?: unknown }).error || probeGate(before.data.user?.id) || !stillMounted()) return blocked("Current disposable account or active page not verified; no bootstrap call. Attempt closed.");
      // No caller identity arguments and no retry: canonical server gate binds the current caller.
      const r = await client.rpc("identity_bootstrap_v1");
      const after = await client.auth.getUser();
      if ((after as { error?: unknown }).error || probeGate(after.data.user?.id) || r.error || !validPersonalBootstrap(r.data)) {
        return { status: "INDETERMINATE", label: "Bootstrap dispatched but outcome not verified; do not retry. Actor creation indeterminate." };
      }
      return { status: "PASS", label: "Bootstrap: caller-scoped personal response; professional access off. Actor creation indeterminate pending authoritative read-back. Attempt closed." };
    });
  } catch {
    return { status: "INDETERMINATE", label: "Attempt could not finish; do not retry. Dispatch and actor creation may be indeterminate." };
  }
}
import type { CheckoutRequest, RpcClient } from "./authorize.ts";

export const CHECKOUT_BUSY = "A checkout is already in progress or temporarily unavailable for this business.";

type Session = { id: string; status: string | null; client_secret: string | null };
type CheckoutProvider = {
  retrieve(sessionId: string): Promise<Session>;
  prepare(): Promise<{
    customerId: string;
    create(expiresAt: number, idempotencyKey: string): Promise<Session>;
  }>;
};

type CheckoutResult =
  | { kind: "busy" }
  | { kind: "open"; clientSecret: string; reused: boolean };

/** Called only after either native or delegated checkout authorization succeeds. */
export async function openReservedCheckout(
  admin: RpcClient,
  request: CheckoutRequest,
  providerPriceId: string,
  provider: CheckoutProvider,
): Promise<CheckoutResult> {
  const reservation = await admin.rpc("billing_reserve_directory_checkout_v1", {
    _user_id: request.userId,
    _business_id: request.businessId,
    _environment: request.environment,
    _plan_code: request.planCode,
    _billing_interval: request.interval,
    _provider_price_id: providerPriceId,
  });
  if (reservation.error) throw new Error("Could not reserve checkout");
  const slot = reservation.data;
  if (slot?.kind === "busy") return { kind: "busy" };
  if (slot?.kind === "reuse" && typeof slot.provider_session_id === "string" && slot.provider_session_id) {
    const session = await provider.retrieve(slot.provider_session_id);
    if (session.status === "open" && session.client_secret) {
      return { kind: "open", clientSecret: session.client_secret, reused: true };
    }
    return { kind: "busy" };
  }

  if (slot?.kind !== "reserved" || typeof slot.id !== "string" || !slot.id ||
      !Number.isSafeInteger(slot.expires_at)) {
    throw new Error("Invalid checkout reservation");
  }

  let prepared: Awaited<ReturnType<CheckoutProvider["prepare"]>>;
  try {
    prepared = await provider.prepare();
  } catch (error) {
    // No session create was attempted. If the release fails, the reservation still expires.
    await admin.rpc("billing_abandon_directory_checkout_v1", { _id: slot.id }).then(
      () => undefined,
      () => undefined,
    );
    throw error;
  }

  // After a create attempt, keep the slot on any failure. A timeout or an unsuccessful
  // database write can leave a real session open at the provider.
  const session = await prepared.create(slot.expires_at, slot.id);
  const saved = await admin.rpc("billing_finish_directory_checkout_v1", {
    _id: slot.id,
    _provider_session_id: session.id,
    _provider_customer_id: prepared.customerId,
  });
  if (saved.error || saved.data !== true) throw new Error("Could not record checkout");
  if (session.status !== "open" || !session.client_secret) return { kind: "busy" };
  return { kind: "open", clientSecret: session.client_secret, reused: false };
}

/**
 * Billing funnel telemetry (D8).
 *
 * Kept separate from the D6 directory analytics pipeline on purpose: the
 * `directory_event_type` enum is a public-discovery vocabulary, and billing
 * intent is commercial data with a different retention and access story.
 *
 * Until the billing warehouse table lands, these events are buffered in the
 * session only. Nothing here is authoritative — revenue reporting always reads
 * provider-verified subscription state, never client funnel pings.
 */

export type BillingFunnelEvent =
  | "plan_viewed"
  | "upgrade_started"
  | "checkout_started"
  | "checkout_completed"
  | "checkout_abandoned"
  | "payment_failed"
  | "subscription_cancelled"
  | "portal_opened";

export interface BillingFunnelPayload {
  businessId: string;
  plan?: string;
  interval?: string;
  [k: string]: unknown;
}

const KEY = "dh:billing:funnel";
const MAX = 50;

export function trackBillingFunnel(event: BillingFunnelEvent, payload: BillingFunnelPayload): void {
  try {
    if (typeof window === "undefined") return;
    const row = { event, ...payload, at: new Date().toISOString() };
    const raw = window.sessionStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown[]) : [];
    list.push(row);
    window.sessionStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
    if (import.meta.env.DEV) console.debug("[billing:funnel]", row);
  } catch {
    /* telemetry must never break checkout */
  }
}

export function readBillingFunnel(): unknown[] {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as unknown[]) : [];
  } catch {
    return [];
  }
}

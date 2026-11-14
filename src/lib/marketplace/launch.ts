import { supabase } from "@/integrations/supabase/client";

/**
 * Marketplace M10 — launch gate (client side).
 *
 * The browser never decides whether Marketplace is open. It reads one
 * server-authoritative payload (`marketplace_launch_status`) and renders
 * honest messaging. Every gate is also enforced in the database, so a
 * stale tab or a direct API call cannot bypass a paused switch.
 */

export type MarketplaceLaunchState =
  | "development"
  | "internal_testing"
  | "pilot"
  | "live"
  | "paused";

export type MarketplaceLaunchStatus = {
  state: MarketplaceLaunchState;
  public_enabled: boolean;
  viewer_is_staff: boolean;
  submissions_enabled: boolean;
  inquiries_enabled: boolean;
  checkout_enabled: boolean;
  live_billing_enabled: boolean;
  /** Guests may contact sellers without an account. Off during a controlled pilot. */
  guest_inquiries_enabled: boolean;
  /** Empty array = no scope restriction. */
  pilot_category_slugs: string[];
  pilot_cities: string[];
  /** Server-authoritative list of states reachable from the current one. */
  allowed_transitions: MarketplaceLaunchState[];
  status_message: string | null;
  pause_reason: string | null;
  went_live_at: string | null;
  updated_at: string | null;
};

export type MarketplaceReadiness = MarketplaceLaunchStatus & {
  live_listings: number;
  seed_listings: number;
  unclassified_seed: number;
  real_sellers: number;
  pilot_category_supply: Record<string, number>;
  pending_review: number;
  stale_pending: number;
  expired_not_cleaned: number;
  categories_active: number;
  markets_sellable: number;
  promotions_active: number;
  stuck_reservations: number;
  open_inquiries: number;
  unanswered_48h: number;
  open_reports: number;
  listings_missing_media: number;
  events_last_24h: number;
  /** Live privilege probes — the real gate, not a UI flag. */
  anon_can_read_listings: boolean;
  anon_can_read_sellers: boolean;
  anon_can_write_listings: boolean;
  public_detail_rpc_present: boolean;
  reason_required: boolean;
  ordered_transitions: boolean;
  products_total: number;
  products_production_ready: number;
  placement_inventory_rows: number;
};

export type MarketplaceSwitchKey =
  | "submissions_enabled"
  | "inquiries_enabled"
  | "checkout_enabled"
  | "live_billing_enabled"
  | "guest_inquiries_enabled";


export const LAUNCH_STATE_LABEL: Record<MarketplaceLaunchState, string> = {
  development: "Development",
  internal_testing: "Internal testing",
  pilot: "Pilot",
  live: "Live",
  paused: "Paused",
};

export const LAUNCH_STATE_HELP: Record<MarketplaceLaunchState, string> = {
  development: "Hidden from the public. Only staff can see listings or search results.",
  internal_testing: "Hidden from the public. Staff can rehearse the full journey end to end.",
  pilot: "Publicly reachable for a controlled launch. Buyer contact and checkout follow their own switches.",
  live: "Fully open to the public.",
  paused: "Emergency stop. Public access, submissions, inquiries and checkout are all held.",
};

const FALLBACK: MarketplaceLaunchStatus = {
  state: "development",
  public_enabled: false,
  viewer_is_staff: false,
  submissions_enabled: false,
  inquiries_enabled: false,
  checkout_enabled: false,
  live_billing_enabled: false,
  guest_inquiries_enabled: false,
  pilot_category_slugs: [],
  pilot_cities: [],
  allowed_transitions: [],

  status_message: null,
  pause_reason: null,
  went_live_at: null,
  updated_at: null,
};

/** Public, launch-aware status for the storefront. Never throws. */
export async function fetchMarketplaceLaunchStatus(opts: { throwOnError?: boolean } = {}): Promise<MarketplaceLaunchStatus> {
  const { data, error } = await supabase.rpc("marketplace_launch_status" as any);
  if (opts.throwOnError && (error || !data)) throw new Error("Unable to check Marketplace availability.");
  if (error || !data) return FALLBACK;
  return { ...FALLBACK, ...(data as unknown as MarketplaceLaunchStatus) };
}

/** Staff-only readiness snapshot used by the admin launch console. */
export async function fetchMarketplaceReadiness(): Promise<MarketplaceReadiness> {
  const { data, error } = await supabase.rpc("admin_marketplace_launch_readiness" as any);
  if (error) throw error;
  return data as unknown as MarketplaceReadiness;
}

export async function setMarketplaceLaunchState(
  state: MarketplaceLaunchState,
  reason?: string,
): Promise<MarketplaceLaunchStatus> {
  const { data, error } = await supabase.rpc("admin_marketplace_set_launch_state" as any, {
    _state: state,
    _reason: reason ?? null,
  });
  if (error) throw error;
  return data as unknown as MarketplaceLaunchStatus;
}

export async function setMarketplaceLaunchSwitch(
  key: MarketplaceSwitchKey,
  value: boolean,
  reason?: string,
): Promise<MarketplaceLaunchStatus> {
  const { data, error } = await supabase.rpc("admin_marketplace_set_launch_switch" as any, {
    _key: key,
    _value: value,
    _reason: reason ?? null,
  });
  if (error) throw error;
  return data as unknown as MarketplaceLaunchStatus;
}

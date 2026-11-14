/**
 * D10 — Production launch control (client-side contracts).
 *
 * The browser holds no launch authority. Every switch, approval and market
 * activation below is executed by an audited SECURITY DEFINER function, and
 * live checkout is refused server-side until the checklist is complete and the
 * live price book is fully mapped. This module only carries shared types and
 * the copy staff read while making those decisions.
 */

export type ChecklistStatus = "pending" | "approved" | "blocked" | "not_applicable";

export interface LaunchChecklistItem {
  key: string;
  category: string;
  title: string;
  detail: string | null;
  required: boolean;
  status: ChecklistStatus;
  approved_by_name: string | null;
  approved_at: string | null;
  notes: string | null;
  sort_order: number;
}

export interface LaunchSettings {
  live_billing_enabled: boolean;
  premium_checkout_enabled: boolean;
  featured_checkout_enabled: boolean;
  commercial_pause: boolean;
  soft_launch_only: boolean;
  pause_reason: string | null;
  updated_at: string;
}

export interface LaunchOverview {
  settings: LaunchSettings;
  checklist: LaunchChecklistItem[];
  blockers: string[];
  required_total: number;
  required_approved: number;
  blocked: number;
  may_activate: boolean;
  live_price_book_ready: boolean;
}

export interface PriceBookRow {
  plan_code: string;
  billing_interval: string;
  required_live: boolean;
  test: { price_id: string | null; amount_cents: number | null; currency: string | null; active: boolean | null; purchasable: boolean | null } | null;
  live: { price_id: string | null; amount_cents: number | null; currency: string | null; active: boolean | null; purchasable: boolean | null } | null;
}

export interface MarketReadinessRow {
  city_id: string;
  category_id: string;
  city: string;
  state: string;
  category: string;
  commercial_market_active: boolean;
  published: number;
  claimed: number;
  searches: number;
  zero_results: number;
  profile_views: number;
  customer_actions: number;
  leads: number;
  capacity: number;
  sellable: boolean;
  active_campaigns: number;
  available_slots: number;
}

export interface LaunchHealth {
  environment: "test" | "live";
  marketplace: { published: number; claimed: number; commercial_markets: number };
  commercial: {
    premium_active: number; featured_campaigns: number; annual_subscriptions: number;
    mrr_cents: number; founding_members: number;
  };
  pipeline: { contacted: number; interested: number; converted: number; follow_up_due: number };
  billing_health: {
    payment_failures: number; grace: number; webhook_sync_failed: number;
    reconciliation_issues: number; live_prices_missing: number;
  };
  featured_inventory: {
    sellable_markets: number; sold_out_markets: number; expiring_7d: number;
    expired_still_flagged: number; paid_without_placement: number;
  };
  analytics: { events_24h: number; ingestion_stalled: boolean };
  claims: { pending: number; stale_7d: number };
  support: { open: number; urgent: number };
}

export interface LaunchTarget {
  key: string; category: string; label: string;
  target_value: number; unit: string; period_days: number; notes: string | null;
}

export interface LaunchSnapshot {
  window_days: number;
  sessions: number; searches: number; profile_views: number; customer_actions: number;
  leads: number; published_businesses: number; claimed_businesses: number;
  premium_active: number; featured_campaigns: number;
}

export interface LaunchReport {
  baseline: { label: string; captured_at: string; window_days: number; metrics: LaunchSnapshot } | null;
  current: LaunchSnapshot;
  targets: LaunchTarget[];
}

export type SupportKind =
  | "billing_question" | "failed_payment" | "cancellation" | "plan_issue"
  | "featured_placement" | "claim_issue" | "ownership_transfer"
  | "missing_analytics" | "service_recovery" | "other";

export const SUPPORT_KINDS: { value: SupportKind; label: string }[] = [
  { value: "billing_question", label: "Billing question" },
  { value: "failed_payment", label: "Failed payment" },
  { value: "cancellation", label: "Cancellation request" },
  { value: "plan_issue", label: "Plan or entitlement issue" },
  { value: "featured_placement", label: "Featured placement" },
  { value: "claim_issue", label: "Claim dispute" },
  { value: "ownership_transfer", label: "Ownership transfer" },
  { value: "missing_analytics", label: "Missing analytics" },
  { value: "service_recovery", label: "Service recovery" },
  { value: "other", label: "Other" },
];

export interface SupportTicket {
  id: string;
  business_id: string | null;
  business_name: string | null;
  kind: SupportKind;
  subject: string;
  detail: string | null;
  status: "open" | "in_progress" | "waiting" | "resolved" | "closed";
  priority: "low" | "normal" | "high" | "urgent";
  resolution: string | null;
  created_at: string;
  resolved_at: string | null;
}

export const CHECKLIST_STATUS_LABELS: Record<ChecklistStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  blocked: "Blocked",
  not_applicable: "Not applicable",
};

export const CHECKLIST_STATUS_STYLES: Record<ChecklistStatus, string> = {
  pending: "bg-muted text-muted-foreground border-border",
  approved: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  blocked: "bg-rose-500/15 text-rose-700 border-rose-500/30",
  not_applicable: "bg-sky-500/10 text-sky-700 border-sky-500/30",
};

/**
 * The four switches staff can operate. `live_billing_enabled` is deliberately
 * described as an approval outcome, not a configuration toggle.
 */
export const LAUNCH_SWITCHES: {
  key: "live_billing_enabled" | "premium_checkout_enabled" | "featured_checkout_enabled" | "commercial_pause" | "soft_launch_only";
  label: string;
  description: string;
  danger?: boolean;
  invert?: boolean;
}[] = [
  {
    key: "live_billing_enabled",
    label: "Live billing",
    description: "Turns real money on. Refused until every required approval is recorded and every required live price is mapped.",
    danger: true,
  },
  {
    key: "premium_checkout_enabled",
    label: "Premium checkout",
    description: "Sell Premium subscriptions. Turning this off never removes access from a business that already pays.",
  },
  {
    key: "featured_checkout_enabled",
    label: "Featured checkout",
    description: "Sell Featured campaigns. Existing campaigns keep running for their paid window.",
  },
  {
    key: "commercial_pause",
    label: "Pause all new purchases",
    description: "Emergency stop for every paid path. Public directory access is unaffected.",
    danger: true,
    invert: true,
  },
  {
    key: "soft_launch_only",
    label: "Soft launch",
    description: "Records that commerce is intentionally limited to invited businesses and selected markets.",
  },
];

export function money(cents?: number | null): string {
  if (cents == null) return "—";
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** A market is worth selling in when there is supply AND measured demand. */
export function marketVerdict(m: MarketReadinessRow): { label: string; tone: string; why: string } {
  if (m.published < 3) {
    return { label: "Too thin", tone: "bg-muted text-muted-foreground border-border", why: "Not enough published listings to make a paid position credible." };
  }
  if (m.searches === 0 && m.profile_views === 0) {
    return { label: "No demand yet", tone: "bg-amber-500/15 text-amber-700 border-amber-500/30", why: "No measured customer activity in this window." };
  }
  if (m.customer_actions + m.leads === 0) {
    return { label: "Watch", tone: "bg-amber-500/15 text-amber-700 border-amber-500/30", why: "People look, but no calls, directions or inquiries yet." };
  }
  return { label: "Ready", tone: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30", why: "Real supply and real customer actions in this market." };
}

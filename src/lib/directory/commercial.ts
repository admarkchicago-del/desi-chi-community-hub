/**
 * D9 — Commercial launch layer (client-side contracts and copy).
 *
 * Everything money- or inventory-related is decided by the database:
 * prices live in `directory_offers`, Featured capacity lives in
 * `featured_markets`, and reservations go through `reserve_featured_campaign`
 * which locks the market before it counts positions. This module only holds
 * shared types, labels and the honest customer-facing wording so the same
 * promise is made everywhere.
 */

export type UpgradeTier = "HOT" | "WARM" | "COLD";

export type OpportunityStatus =
  | "new" | "contacted" | "interested" | "not_interested"
  | "follow_up" | "converted" | "lost" | "do_not_contact";

export const OPPORTUNITY_STATUS_LABELS: Record<OpportunityStatus, string> = {
  new: "New",
  contacted: "Contacted",
  interested: "Interested",
  not_interested: "Not interested",
  follow_up: "Follow up",
  converted: "Converted",
  lost: "Lost",
  do_not_contact: "Do not contact",
};

export const ACTIVITY_KINDS = [
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "visit", label: "In-person visit" },
  { value: "note", label: "Note" },
] as const;

export const TIER_STYLES: Record<UpgradeTier, string> = {
  HOT: "bg-rose-500/15 text-rose-700 border-rose-500/30",
  WARM: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  COLD: "bg-muted text-muted-foreground border-border",
};

/** What the 0–100 upgrade score is actually made of. Shown to staff verbatim. */
export const SCORE_GROUPS: { key: string; label: string; max: number; why: string }[] = [
  { key: "audience", label: "Audience demand", max: 30, why: "How often this listing is actually being surfaced and opened." },
  { key: "intent", label: "Customer intent", max: 30, why: "Calls, directions, website clicks and inquiries — real buying signals." },
  { key: "engagement", label: "Business engagement", max: 25, why: "Claimed, complete, recently maintained." },
  { key: "commercial", label: "Commercial fit", max: 15, why: "On Free today, with Featured inventory available in their market." },
];

export interface UpgradeScore {
  score: number;
  tier: UpgradeTier;
  drivers: string[];
  groups: Record<string, number>;
  metrics: {
    impressions: number; profile_views: number; customer_actions: number;
    leads: number; completeness: number; category_demand: number;
  };
  featured_inventory?: FeaturedInventory | null;
}

export interface Opportunity extends UpgradeScore {
  id: string;
  name: string;
  slug: string | null;
  city: string | null;
  state: string | null;
  category: string | null;
  verified: boolean;
  owner_id: string | null;
  plan: string;
  featured: boolean;
  founding: boolean;
  status: OpportunityStatus;
  assigned_to: string | null;
  last_contact_at: string | null;
  next_follow_up_at: string | null;
}

export interface FeaturedInventory {
  market_exists: boolean;
  sellable: boolean;
  capacity: number;
  committed: number;
  available: number;
  next_availability: string | null;
  city_id?: string;
  category_id?: string;
  city?: string;
  category?: string;
}

export interface FeaturedMarketRow {
  city_id: string; category_id: string;
  city: string; state: string; category: string;
  demand: number; supply: number;
  capacity: number; sellable: boolean;
  active: number; available: number;
  next_opening: string | null;
}

export interface RetentionRow {
  subscription_id: string; business_id: string; business_name: string;
  city: string | null; category: string | null;
  plan_code: string; billing_interval: string; billing_status: string;
  renews_at: string | null; cancel_at_period_end: boolean;
  days_to_renewal: number | null;
  profile_views_30d: number; profile_views_prev_30d: number;
  [k: string]: unknown;
}

export interface CommercialKpis {
  days: number;
  acquisition: { published: number; claimed: number; claim_rate: number; avg_completeness: number; free: number; paid: number };
  monetization: { premium_active: number; featured_subscriptions: number; annual_share: number; mrr_cents: number; arr_cents: number; arpa_cents: number; past_due: number; canceled_in_period: number };
  inventory: { campaigns_total: number; campaigns_live: number; campaigns_sold: number; campaigns_comp: number; repeat_businesses: number; sellable_markets: number; sold_out_markets: number };
  pipeline: { hot: number; contacted: number; interested: number; converted: number; follow_up: number; total: number };
  marketplace_value: { premium_impressions: number; premium_profile_views: number; premium_customer_actions: number; premium_leads: number };
  founding: { enabled: boolean; target_slots: number; enrolled: number; converted: number } | null;
}

export const money = (cents?: number | null) =>
  `$${(((cents ?? 0) / 100)).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export const dateOnly = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : "—");

/**
 * Customer- and staff-facing promises. These are commitments, not marketing:
 * every one of them is enforced in the database.
 */
export const COMMERCIAL_POLICY = {
  featuredScope:
    "Featured is sold per city and category for a fixed 30-day campaign — never as a permanent position.",
  featuredCapacity:
    "Each city × category market holds a maximum of 3 Featured positions. The database locks the market during reservation, so the limit cannot be oversold even under simultaneous purchases.",
  featuredLabelling:
    "Featured placements are always visibly labelled as paid promotion.",
  organicIndependence:
    "Featured never changes organic search ranking, review scores or verification. It adds labelled visibility only.",
  soldOut:
    "When a market is sold out we say so and show the next opening date. We never quietly sell a position that does not exist.",
  founding:
    "Founding pricing is honoured for its agreed term. When it ends the business moves to standard pricing with advance notice — the Founding badge is kept.",
  complimentary:
    "Complimentary and service-recovery access is time-boxed, reason-stamped and audited. It consumes real inventory just like a paid campaign.",
} as const;

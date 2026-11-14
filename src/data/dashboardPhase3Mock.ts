// Phase 3 mock data — News, Reels, Videos, Messaging, Billing, Settings, Support.
// Shapes mirror future Supabase tables.
import { ago } from "./dashboardTime";

/* ---------------- News ---------------- */
export interface NewsSubmission {
  id: string;
  title: string;
  category: string;
  status: "draft" | "pending" | "live" | "needs_changes" | "rejected";
  submitted_at: string;
  published_at?: string;
  views: number;
  reactions: number;
  comments: number;
  cover?: string;
}
export interface SavedArticle {
  id: string;
  title: string;
  category: string;
  source: string;
  saved_at: string;
  read_minutes: number;
}
export interface ReadingHistoryItem {
  id: string;
  title: string;
  category: string;
  read_at: string;
  progress: number; // 0-100
}

export const mockNewsSubmissions: NewsSubmission[] = [
  { id: "n1", title: "New Indian consulate opens in Houston", category: "Community", status: "live",          submitted_at: ago(8, "d"), published_at: ago(7, "d"), views: 4820, reactions: 132, comments: 24 },
  { id: "n2", title: "Diwali parade route 2026 announced",     category: "Events",    status: "pending",       submitted_at: ago(2, "d"),                          views: 0,    reactions: 0,   comments: 0 },
  { id: "n3", title: "Op-ed: H-1B caps revisited",             category: "Opinion",   status: "needs_changes", submitted_at: ago(4, "d"),                          views: 0,    reactions: 0,   comments: 0 },
  { id: "n4", title: "Draft: Cricket league finals coverage",  category: "Sports",    status: "draft",         submitted_at: ago(1, "d"),                          views: 0,    reactions: 0,   comments: 0 },
];
export const mockSavedArticles: SavedArticle[] = [
  { id: "sa1", title: "Top 10 desi restaurants in Edison, NJ", category: "Food",      source: "DesiHerald", saved_at: ago(3, "d"), read_minutes: 6 },
  { id: "sa2", title: "Bollywood concert tour 2026 dates",     category: "Entertainment", source: "DesiHerald", saved_at: ago(1, "d"), read_minutes: 4 },
  { id: "sa3", title: "Visa updates for OCI holders",          category: "Immigration", source: "DesiHerald", saved_at: ago(10, "d"), read_minutes: 8 },
];
export const mockReadingHistory: ReadingHistoryItem[] = [
  { id: "rh1", title: "Garba night attracts 5,000 in Dallas",   category: "Community", read_at: ago(2, "h"),  progress: 100 },
  { id: "rh2", title: "Indian American mayor wins re-election", category: "Politics",  read_at: ago(8, "h"),  progress: 78 },
  { id: "rh3", title: "Recipe: Authentic Hyderabadi biryani",   category: "Food",      read_at: ago(1, "d"),  progress: 100 },
];

/* ---------------- Reels ---------------- */
export interface ReelRecord {
  id: string;
  caption: string;
  status: "draft" | "pending" | "live" | "needs_changes" | "rejected";
  uploaded_at: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  duration_s: number;
  thumb?: string;
}
export const mockReels: ReelRecord[] = [
  { id: "r1", caption: "Diwali fireworks @ Edison",   status: "live",          uploaded_at: ago(3, "d"), views: 22400, likes: 1820, comments: 134, shares: 412, duration_s: 32 },
  { id: "r2", caption: "Quick chai recipe",           status: "live",          uploaded_at: ago(7, "d"), views: 8910,  likes: 540,  comments: 38,  shares: 91,  duration_s: 41 },
  { id: "r3", caption: "Garba dance moves",           status: "pending",       uploaded_at: ago(12, "h"), views: 0,    likes: 0,    comments: 0,   shares: 0,   duration_s: 28 },
  { id: "r4", caption: "Failed audio sync take",      status: "needs_changes", uploaded_at: ago(2, "d"), views: 0,    likes: 0,    comments: 0,   shares: 0,   duration_s: 51 },
];

/* ---------------- Videos / TV ---------------- */
export interface VideoRecord {
  id: string;
  title: string;
  status: "draft" | "pending" | "live" | "needs_changes" | "rejected";
  uploaded_at: string;
  duration_min: number;
  views: number;
  watch_time_min: number;
  thumb?: string;
}
export interface WatchlistItem {
  id: string;
  title: string;
  channel: string;
  added_at: string;
  duration_min: number;
}
export const mockVideos: VideoRecord[] = [
  { id: "v1", title: "DesiHerald TV: Independence Day Special", status: "live",    uploaded_at: ago(20, "d"), duration_min: 28, views: 14200, watch_time_min: 9400 },
  { id: "v2", title: "Interview: Founder of NRI Tax Service",   status: "pending", uploaded_at: ago(2, "d"),  duration_min: 18, views: 0,     watch_time_min: 0 },
];
export const mockWatchlist: WatchlistItem[] = [
  { id: "wl1", title: "Bollywood at 100: A retrospective",       channel: "DesiHerald TV", added_at: ago(2, "d"), duration_min: 45 },
  { id: "wl2", title: "How to file taxes as an OCI",             channel: "Money Matters", added_at: ago(5, "d"), duration_min: 22 },
];

/* ---------------- Messages ---------------- */
export interface MessageThread {
  id: string;
  participant: string;
  participant_avatar?: string;
  context_kind: "business" | "marketplace" | "job" | "event" | "deal" | "general";
  context_label: string;
  last_message: string;
  last_at: string;
  unread: number;
  archived?: boolean;
}
export const mockThreads: MessageThread[] = [
  { id: "t1", participant: "Anita Sharma",     context_kind: "marketplace", context_label: "Re: iPhone 15 Pro listing", last_message: "Is this still available?", last_at: ago(15, "m"), unread: 2 },
  { id: "t2", participant: "Vikram Patel",     context_kind: "business",    context_label: "Spice Garden — inquiry",     last_message: "Do you cater for 200 guests?", last_at: ago(2, "h"), unread: 1 },
  { id: "t3", participant: "DesiHerald Jobs",  context_kind: "job",         context_label: "Application: Senior Engineer", last_message: "Your application moved to shortlist.", last_at: ago(1, "d"), unread: 0 },
  { id: "t4", participant: "Ravi Kumar",       context_kind: "event",       context_label: "Diwali Mela 2026",           last_message: "Thanks for the tickets!", last_at: ago(3, "d"), unread: 0 },
  { id: "t5", participant: "Bombay Chaat",     context_kind: "deal",        context_label: "Coupon redemption",          last_message: "Coupon redeemed successfully.", last_at: ago(6, "d"), unread: 0, archived: true },
];

/* ---------------- Billing ---------------- */
export interface SubscriptionRecord {
  id: string;
  product: string;
  plan: string;
  status: "active" | "paused" | "cancelled" | "expired";
  renews_at?: string;
  amount: number;
  interval: "monthly" | "yearly" | "one_time";
}
export interface InvoiceRecord {
  id: string;
  number: string;
  date: string;
  amount: number;
  status: "paid" | "open" | "failed" | "refunded";
  product: string;
}
export interface PromotionRecord {
  id: string;
  target_kind: "business" | "marketplace" | "event" | "deal" | "job";
  target_label: string;
  status: "active" | "scheduled" | "completed" | "paused";
  starts_at: string;
  ends_at: string;
  spend: number;
  impressions: number;
  clicks: number;
}
export interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  exp: string;
  default?: boolean;
}

export const mockSubscriptions: SubscriptionRecord[] = [
  { id: "s1", product: "Business Listing — Spice Garden", plan: "Verified Pro", status: "active", renews_at: ago(-12, "d"), amount: 29, interval: "monthly" },
  { id: "s2", product: "Job Posting Bundle (5)",          plan: "Starter",      status: "active", renews_at: ago(-45, "d"), amount: 199, interval: "one_time" },
];
export const mockInvoices: InvoiceRecord[] = [
  { id: "i1", number: "INV-20261101", date: ago(20, "d"), amount: 29,  status: "paid",   product: "Verified Pro" },
  { id: "i2", number: "INV-20261015", date: ago(36, "d"), amount: 199, status: "paid",   product: "Job Bundle" },
  { id: "i3", number: "INV-20260920", date: ago(72, "d"), amount: 29,  status: "paid",   product: "Verified Pro" },
  { id: "i4", number: "INV-20261118", date: ago(3, "d"),  amount: 49,  status: "open",   product: "Boost: Diwali Mela" },
];
export const mockPromotions: PromotionRecord[] = [
  { id: "p1", target_kind: "event", target_label: "Diwali Mela 2026", status: "active",    starts_at: ago(2, "d"),  ends_at: ago(-12, "d"), spend: 49, impressions: 18420, clicks: 612 },
  { id: "p2", target_kind: "deal",  target_label: "Bombay Chaat 20% off", status: "scheduled", starts_at: ago(-5, "d"), ends_at: ago(-15, "d"), spend: 0, impressions: 0, clicks: 0 },
  { id: "p3", target_kind: "business", target_label: "Spice Garden", status: "completed",  starts_at: ago(40, "d"), ends_at: ago(10, "d"), spend: 99, impressions: 41200, clicks: 1340 },
];
export const mockPaymentMethods: PaymentMethod[] = [
  { id: "pm1", brand: "Visa",       last4: "4242", exp: "08/29", default: true },
  { id: "pm2", brand: "Mastercard", last4: "5641", exp: "02/27" },
];

/* ---------------- Support ---------------- */
export interface SupportTicket {
  id: string;
  subject: string;
  category: "billing" | "moderation" | "technical" | "account" | "other";
  status: "open" | "waiting" | "resolved" | "closed";
  created_at: string;
  updated_at: string;
  messages: number;
}
export const mockTickets: SupportTicket[] = [
  { id: "tk1", subject: "Charged twice for Verified Pro", category: "billing",    status: "waiting", created_at: ago(3, "d"), updated_at: ago(1, "d"), messages: 4 },
  { id: "tk2", subject: "Reel rejected without reason",   category: "moderation", status: "open",    created_at: ago(8, "h"), updated_at: ago(8, "h"), messages: 1 },
  { id: "tk3", subject: "Cannot upload event photo",      category: "technical",  status: "resolved",created_at: ago(20, "d"), updated_at: ago(18, "d"), messages: 6 },
];

export const helpArticles = [
  { id: "h1", title: "How to verify your business listing", category: "Listings" },
  { id: "h2", title: "Posting policies & moderation",       category: "Policies" },
  { id: "h3", title: "Refund policy for boosts",            category: "Billing" },
  { id: "h4", title: "Two-factor authentication setup",     category: "Security" },
  { id: "h5", title: "How rankings & promotions work",      category: "Discovery" },
];

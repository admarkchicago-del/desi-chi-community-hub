import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/admin/StatusBadge";
import {
  Newspaper, CalendarDays, Store, Tag, Briefcase, ShoppingBag, Film,
  AlertTriangle, DollarSign, Clock, Upload, Plus, ShieldCheck, FileWarning,
  ArrowRight, Activity, Sparkles, Pin, Inbox, TrendingUp, Wrench, Users,
  CreditCard, Crown, Star, Megaphone, CalendarClock, PhoneCall, Database,
} from "lucide-react";

type Stat = { label: string; value: number | string; icon: any; to?: string; tone?: "default" | "warning" | "good" };

const tones: Record<string, string> = {
  default: "text-foreground",
  warning: "text-amber-600 dark:text-amber-400",
  good: "text-emerald-600 dark:text-emerald-400",
};

function StatCard({ s, loading, pinned, onTogglePin }: { s: Stat; loading?: boolean; pinned?: boolean; onTogglePin?: (label: string) => void }) {
  const inner = (
    <Card className="p-4 hover:shadow-sm hover:border-primary/30 transition-all h-full relative group">
      {onTogglePin && (
        <button
          type="button"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onTogglePin(s.label); }}
          className={`absolute top-2 right-2 h-6 w-6 rounded-md flex items-center justify-center transition-opacity ${pinned ? "opacity-100 text-primary" : "opacity-0 group-hover:opacity-100 text-muted-foreground hover:bg-muted"}`}
          aria-label={pinned ? "Unpin tile" : "Pin tile"}
          title={pinned ? "Unpin tile" : "Pin tile"}
        >
          <Pin className={`h-3.5 w-3.5 ${pinned ? "fill-current" : ""}`} />
        </button>
      )}
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground truncate">{s.label}</div>
          <div className={`mt-1.5 text-2xl font-semibold tabular-nums ${tones[s.tone || "default"]}`}>
            {loading ? <span className="inline-block h-7 w-12 bg-muted rounded animate-pulse" /> : s.value}
          </div>
        </div>
        <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center text-muted-foreground shrink-0">
          <s.icon className="h-4 w-4" />
        </div>
      </div>
    </Card>
  );
  return s.to ? <Link to={s.to}>{inner}</Link> : inner;
}

const PINS_KEY = "admin.home.pinnedKPIs";
function loadPins(): string[] {
  try { return JSON.parse(localStorage.getItem(PINS_KEY) || "[]"); } catch { return []; }
}
function savePins(pins: string[]) {
  try { localStorage.setItem(PINS_KEY, JSON.stringify(pins)); } catch {}
}

async function countWhere(table: string, build: (q: any) => any) {
  try {
    const q = build(supabase.from(table as any).select("id", { count: "exact", head: true }));
    const { count } = await q;
    return count ?? 0;
  } catch { return 0; }
}

/* --------------------------- Role-aware views --------------------------- */

type Role = "all" | "editor" | "salesperson" | "moderator" | "listings" | "data" | "owner";

const ROLE_VIEWS: { id: Role; label: string }[] = [
  { id: "all", label: "All" },
  { id: "owner", label: "Owner" },
  { id: "editor", label: "Editor" },
  { id: "salesperson", label: "Salesperson" },
  { id: "moderator", label: "Moderator" },
  { id: "listings", label: "Listings" },
  { id: "data", label: "Data ops" },
];

/** Which KPI labels appear for each role view. Empty array = show all. */
const ROLE_KPIS: Record<Role, string[]> = {
  all: [],
  owner: [],
  editor: ["Pending approvals", "New submissions today", "Published articles", "Reported content"],
  salesperson: ["Revenue (MTD)", "Expiring paid placements", "Active businesses", "Active deals"],
  moderator: ["Pending approvals", "New submissions today", "Reported content"],
  listings: ["Pending approvals", "Active businesses", "Marketplace listings", "Active deals", "Active jobs"],
  data: ["Failed imports", "New submissions today", "Pending approvals"],
};

/** Which panel keys appear for each role view. Empty = show all. */
const ROLE_PANELS: Record<Role, string[]> = {
  all: [],
  owner: [],
  editor: ["needsReview", "scheduled", "recentNews", "teamActivity"],
  salesperson: ["followups", "expiring", "revenueOpps", "highValue", "recentPayments"],
  moderator: ["needsReview", "scheduled", "teamActivity"],
  listings: ["needsReview", "broken", "expiring", "highValue"],
  data: ["recentUploads", "broken", "needsReview", "teamActivity"],
};

const ROLE_KEY = "admin.home.role";

type PanelRow = { id: string; title: string; meta?: string; status?: string; to?: string };

function Panel({ title, description, icon: Icon, rows, loading, emptyText, footerTo, footerLabel }: {
  title: string; description?: string; icon: any; rows: PanelRow[]; loading?: boolean;
  emptyText: string; footerTo?: string; footerLabel?: string;
}) {
  return (
    <Card className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Icon className="h-4 w-4 text-muted-foreground" /> {title}
          </div>
          {description && <p className="text-[11px] text-muted-foreground mt-0.5">{description}</p>}
        </div>
        {footerTo && (
          <Button asChild size="sm" variant="ghost" className="text-xs h-7 -mr-2">
            <Link to={footerTo}>{footerLabel || "View all"} <ArrowRight className="h-3 w-3" /></Link>
          </Button>
        )}
      </div>
      <div className="flex-1 divide-y divide-border min-h-[180px]">
        {loading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-8 bg-muted/60 rounded animate-pulse" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">{emptyText}</div>
        ) : rows.map((r) => (
          <Link
            key={r.id}
            to={r.to || "#"}
            className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 text-sm"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{r.title}</div>
              {r.meta && <div className="text-[11px] text-muted-foreground truncate">{r.meta}</div>}
            </div>
            {r.status && <StatusBadge status={r.status} />}
          </Link>
        ))}
      </div>
    </Card>
  );
}

export default function AdminHome() {
  const [stats, setStats] = useState<Stat[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsReview, setNeedsReview] = useState<PanelRow[]>([]);
  const [expiring, setExpiring] = useState<PanelRow[]>([]);
  const [recentNews, setRecentNews] = useState<PanelRow[]>([]);
  const [revenueOpps, setRevenueOpps] = useState<PanelRow[]>([]);
  const [brokenListings, setBrokenListings] = useState<PanelRow[]>([]);
  const [teamActivity, setTeamActivity] = useState<PanelRow[]>([]);
  const [recentPayments, setRecentPayments] = useState<PanelRow[]>([]);
  const [highValue, setHighValue] = useState<PanelRow[]>([]);
  const [scheduled, setScheduled] = useState<PanelRow[]>([]);
  const [recentUploads, setRecentUploads] = useState<PanelRow[]>([]);
  const [followups, setFollowups] = useState<PanelRow[]>([]);
  const [panelsLoading, setPanelsLoading] = useState(true);
  const [pins, setPins] = useState<string[]>(() => loadPins());
  const [role, setRole] = useState<Role>(() => {
    try { return (localStorage.getItem(ROLE_KEY) as Role) || "all"; } catch { return "all"; }
  });
  const setRolePersist = (r: Role) => {
    setRole(r);
    try { localStorage.setItem(ROLE_KEY, r); } catch {}
  };

  const togglePin = (label: string) => {
    setPins((prev) => {
      const next = prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label];
      savePins(next);
      return next;
    });
  };
  const pinnedStats = stats.filter((s) => pins.includes(s.label));

  useEffect(() => {
    (async () => {
      const now = new Date();
      const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
      const monthIso = monthStart.toISOString();
      const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
      const todayIso = todayStart.toISOString();
      const in7d = new Date(Date.now() + 7 * 86400000).toISOString();

      const [
        pendingBiz, pendingEvents, pendingJobs, pendingClass, pendingReels, pendingNews, pendingDeals,
        publishedNews, activeEvents, activeDeals, activeJobs, activeBiz, activeClass,
        reports, expiringClass, expiringPaidDeals, failedImports, orderRev, jobRev,
        newToday,
      ] = await Promise.all([
        countWhere("businesses", (q) => q.in("status", ["pending_review","submitted"])),
        countWhere("events", (q) => q.eq("status", "pending")),
        countWhere("jobs", (q) => q.eq("status", "pending")),
        countWhere("classifieds_listings", (q) => q.eq("status", "pending")),
        countWhere("reels", (q) => q.eq("status", "pending")),
        countWhere("news_articles", (q) => q.is("published_at", null)),
        countWhere("deals", (q) => q.eq("status", "pending")),
        countWhere("news_articles", (q) => q.not("published_at", "is", null)),
        countWhere("events", (q) => q.eq("status", "approved").gte("starts_at", now.toISOString())),
        countWhere("deals", (q) => q.in("status", ["active", "approved", "featured", "sponsored"])),
        countWhere("jobs", (q) => q.eq("status", "approved")),
        countWhere("businesses", (q) => q.in("status", ["published","approved"])),
        countWhere("classifieds_listings", (q) => q.eq("status", "active")),
        Promise.all([
          countWhere("deal_reports", (q) => q),
          countWhere("event_reports", (q) => q),
          countWhere("job_reports", (q) => q),
          countWhere("reel_reports", (q) => q),
          countWhere("video_reports", (q) => q),
        ]).then((arr) => arr.reduce((a, b) => a + b, 0)),
        countWhere("classifieds_listings", (q) =>
          q.eq("status", "active").not("expires_at", "is", null).lte("expires_at", in7d)
        ),
        countWhere("deals", (q) =>
          q.in("status", ["featured", "sponsored"]).not("ends_at", "is", null).lte("ends_at", in7d)
        ),
        countWhere("import_jobs", (q) => q.in("status", ["failed", "completed_with_errors"])),
        supabase.from("event_orders").select("total_cents,payment_status,created_at").gte("created_at", monthIso).then((r) =>
          ((r.data as any[]) || []).filter((x) => ["paid", "succeeded", "completed", "captured"].includes((x.payment_status || "").toLowerCase())).reduce((s, x) => s + (x.total_cents || 0), 0)
        ),
        supabase.from("job_payments").select("amount_cents,status,created_at").gte("created_at", monthIso).then((r) =>
          ((r.data as any[]) || []).filter((x) => ["paid", "succeeded", "completed", "captured"].includes((x.status || "").toLowerCase())).reduce((s, x) => s + (x.amount_cents || 0), 0)
        ),
        Promise.all([
          countWhere("businesses", (q) => q.gte("created_at", todayIso)),
          countWhere("events", (q) => q.gte("created_at", todayIso)),
          countWhere("jobs", (q) => q.gte("created_at", todayIso)),
          countWhere("classifieds_listings", (q) => q.gte("created_at", todayIso)),
          countWhere("deals", (q) => q.gte("created_at", todayIso)),
          countWhere("reels", (q) => q.gte("created_at", todayIso)),
        ]).then((arr) => arr.reduce((a, b) => a + b, 0)),
      ]);

      const pendingTotal = pendingBiz + pendingEvents + pendingJobs + pendingClass + pendingReels + pendingNews + pendingDeals;
      const mtdCents = (orderRev as number) + (jobRev as number);
      const mtd = mtdCents > 0 ? `$${Math.round(mtdCents / 100).toLocaleString()}` : "$0";

      setStats([
        { label: "Pending approvals", value: pendingTotal, icon: ShieldCheck, to: "/admin/moderation", tone: pendingTotal > 0 ? "warning" : "good" },
        { label: "New submissions today", value: newToday, icon: Inbox, to: "/admin/moderation", tone: newToday > 0 ? "default" : "default" },
        { label: "Reported content", value: reports, icon: AlertTriangle, to: "/admin/moderation", tone: reports > 0 ? "warning" : "default" },
        { label: "Failed imports", value: failedImports, icon: FileWarning, to: "/admin/uploads", tone: failedImports > 0 ? "warning" : "default" },
        { label: "Expiring paid placements", value: expiringPaidDeals, icon: Clock, to: "/admin/deals", tone: expiringPaidDeals > 0 ? "warning" : "default" },
        { label: "Revenue (MTD)", value: mtd, icon: DollarSign, to: "/admin/revenue", tone: mtdCents > 0 ? "good" : "default" },
        { label: "Published articles", value: publishedNews, icon: Newspaper, to: "/admin/news" },
        { label: "Active businesses", value: activeBiz, icon: Store, to: "/admin/directory" },
        { label: "Active events", value: activeEvents, icon: CalendarDays, to: "/admin/events" },
        { label: "Active deals", value: activeDeals, icon: Tag, to: "/admin/deals" },
        { label: "Active jobs", value: activeJobs, icon: Briefcase, to: "/admin/jobs" },
        { label: "Marketplace listings", value: activeClass, icon: ShoppingBag, to: "/admin/marketplace" },
      ]);
      setLoading(false);
    })();

    (async () => {
      const in7d = new Date(Date.now() + 7 * 86400000).toISOString();
      const [biz, events, jobs, classifieds, news, expiringDeals, brokenBiz, recentPays, sponsors] = await Promise.all([
        (supabase.from("businesses") as any).select("id, name, status, created_at").in("status", ["pending_review","submitted"]).order("created_at", { ascending: false }).limit(3),
        (supabase.from("events") as any).select("id, title, status, created_at, starts_at").eq("status", "pending").order("created_at", { ascending: false }).limit(3),
        (supabase.from("jobs") as any).select("id, title, status, created_at").eq("status", "pending").order("created_at", { ascending: false }).limit(3),
        (supabase.from("classifieds_listings") as any).select("id, title, expires_at").eq("status", "active").not("expires_at", "is", null).lte("expires_at", in7d).order("expires_at", { ascending: true }).limit(6),
        (supabase.from("news_articles") as any).select("id, title, published_at, category").not("published_at", "is", null).order("published_at", { ascending: false }).limit(6),
        (supabase.from("deals") as any).select("id, title, ends_at, status").in("status", ["featured", "sponsored"]).not("ends_at", "is", null).lte("ends_at", in7d).order("ends_at", { ascending: true }).limit(6),
        (supabase.from("businesses") as any).select("id, name, phone, address, description, logo").in("status", ["published","approved"]).limit(20),
        (supabase.from("event_orders") as any).select("id, total_cents, payment_status, created_at, buyer_email").in("payment_status", ["paid", "succeeded", "completed", "captured"]).order("created_at", { ascending: false }).limit(6),
        (supabase.from("businesses") as any).select("id, name, status, plan, created_at").in("plan", ["premium", "featured", "sponsored", "pro"]).limit(6),
      ]);

      const review: PanelRow[] = [
        ...((biz.data as any[]) || []).map((r) => ({ id: `b-${r.id}`, title: r.name, meta: "Business · awaiting review", status: r.status, to: "/admin/moderation" })),
        ...((events.data as any[]) || []).map((r) => ({ id: `e-${r.id}`, title: r.title, meta: `Event · ${r.starts_at ? new Date(r.starts_at).toLocaleDateString() : "no date"}`, status: r.status, to: "/admin/moderation" })),
        ...((jobs.data as any[]) || []).map((r) => ({ id: `j-${r.id}`, title: r.title, meta: "Job · awaiting review", status: r.status, to: "/admin/moderation" })),
      ].slice(0, 6);
      setNeedsReview(review);

      const expRows: PanelRow[] = [
        ...((expiringDeals.data as any[]) || []).map((r) => ({
          id: `d-${r.id}`, title: r.title,
          meta: `Paid deal · expires ${new Date(r.ends_at).toLocaleDateString()}`,
          status: r.status, to: "/admin/deals",
        })),
        ...((classifieds.data as any[]) || []).map((r) => ({
          id: `c-${r.id}`, title: r.title,
          meta: r.expires_at ? `Listing · expires ${new Date(r.expires_at).toLocaleDateString()}` : undefined,
          status: "expiring", to: "/admin/marketplace",
        })),
      ].slice(0, 6);
      setExpiring(expRows);

      setRecentNews(((news.data as any[]) || []).map((r) => ({
        id: r.id, title: r.title,
        meta: `${r.category || "News"} · ${r.published_at ? new Date(r.published_at).toLocaleDateString() : ""}`,
        status: "published", to: "/admin/news",
      })));

      // Revenue opportunities: active businesses on free/basic plan with strong activity, or classifieds eligible for upgrade.
      // Heuristic: pick from broken/active businesses without a premium plan.
      setRevenueOpps(((brokenBiz.data as any[]) || [])
        .filter((b: any) => !b.logo || !b.description)
        .slice(0, 5)
        .map((b: any) => ({
          id: `ro-${b.id}`, title: b.name,
          meta: "Active business · upsell to Premium / Featured",
          status: "opportunity", to: "/admin/sponsors",
        })));

      // Broken / Incomplete: missing phone, address, or description
      setBrokenListings(((brokenBiz.data as any[]) || [])
        .filter((b: any) => !b.phone || !b.address || !b.description || !b.logo)
        .slice(0, 6)
        .map((b: any) => {
          const missing: string[] = [];
          if (!b.phone) missing.push("phone");
          if (!b.address) missing.push("address");
          if (!b.description) missing.push("description");
          if (!b.logo) missing.push("logo");
          return {
            id: `br-${b.id}`, title: b.name,
            meta: `Missing: ${missing.join(", ")}`,
            status: "incomplete", to: "/admin/directory",
          };
        }));

      setRecentPayments(((recentPays.data as any[]) || []).map((r: any) => ({
        id: r.id,
        title: `$${Math.round((r.total_cents || 0) / 100).toLocaleString()} · ${r.buyer_email || "Anonymous"}`,
        meta: `${r.payment_status} · ${new Date(r.created_at).toLocaleString()}`,
        status: r.payment_status,
        to: "/admin/revenue",
      })));

      setHighValue(((sponsors.data as any[]) || []).map((b: any) => ({
        id: b.id, title: b.name,
        meta: `${b.plan} plan · since ${new Date(b.created_at).toLocaleDateString()}`,
        status: b.plan, to: "/admin/directory",
      })));

      setPanelsLoading(false);
    })();

    (async () => {
      const auditRes = await (supabase.from("admin_audit_log") as any)
        .select("id, action, module, created_at, actor_id")
        .order("created_at", { ascending: false }).limit(8);
      const actorIds = Array.from(new Set(((auditRes.data as any[]) || []).map((r) => r.actor_id).filter(Boolean)));
      const { data: profs } = actorIds.length
        ? await (supabase.from("profiles") as any).select("user_id, display_name").in("user_id", actorIds)
        : { data: [] as any[] };
      const nameMap = new Map(((profs as any[]) || []).map((p) => [p.user_id, p.display_name]));

      setTeamActivity(((auditRes.data as any[]) || []).map((r) => ({
        id: r.id,
        title: `${r.action.replace(/_/g, " ")} · ${r.module}`,
        meta: `${nameMap.get(r.actor_id) || "Unknown"} · ${new Date(r.created_at).toLocaleString()}`,
        to: "/admin/activity",
      })));
    })();

    // Scheduled content: future news + upcoming events (next 14 days)
    (async () => {
      const nowIso = new Date().toISOString();
      const in14d = new Date(Date.now() + 14 * 86400000).toISOString();
      const [futureNews, upcomingEvents] = await Promise.all([
        (supabase.from("news_articles") as any).select("id, title, scheduled_at, published_at").gt("scheduled_at", nowIso).order("scheduled_at", { ascending: true }).limit(4).then((r: any) => r).catch(() => ({ data: [] })),
        (supabase.from("events") as any).select("id, title, starts_at, status").eq("status", "approved").gte("starts_at", nowIso).lte("starts_at", in14d).order("starts_at", { ascending: true }).limit(6),
      ]);
      const rows: PanelRow[] = [
        ...((futureNews.data as any[]) || []).map((r: any) => ({
          id: `sn-${r.id}`, title: r.title,
          meta: `Article · scheduled ${new Date(r.scheduled_at).toLocaleString()}`,
          status: "scheduled", to: "/admin/news",
        })),
        ...((upcomingEvents.data as any[]) || []).map((r: any) => ({
          id: `se-${r.id}`, title: r.title,
          meta: `Event · ${new Date(r.starts_at).toLocaleString()}`,
          status: "scheduled", to: "/admin/events",
        })),
      ].slice(0, 6);
      setScheduled(rows);
    })();

    // Recent data uploads from import_jobs
    (async () => {
      const { data } = await (supabase.from("import_jobs") as any)
        .select("id, module, source, mapping, status, total_rows, created_at")
        .order("created_at", { ascending: false }).limit(6);
      setRecentUploads(((data as any[]) || []).map((r: any) => ({
        id: r.id,
        title: r.mapping?.file_name || `${r.module} import`,
        meta: `${r.module} · ${r.total_rows || 0} rows · ${new Date(r.created_at).toLocaleString()}`,
        status: r.status,
        to: "/admin/uploads",
      })));
    })();

    // Follow-ups due: CRM contacts whose next_followup_at <= today
    (async () => {
      const todayIso = new Date().toISOString();
      const { data } = await (supabase.from("crm_contacts") as any)
        .select("id, organization, contact_name, next_followup_at, sales_stage, last_contacted_at")
        .not("next_followup_at", "is", null)
        .lte("next_followup_at", todayIso)
        .order("next_followup_at", { ascending: true })
        .limit(6);
      setFollowups(((data as any[]) || []).map((r: any) => ({
        id: r.id,
        title: r.organization || r.contact_name || "Unnamed contact",
        meta: `${r.sales_stage || "—"} · due ${new Date(r.next_followup_at).toLocaleDateString()}`,
        status: "follow-up",
        to: "/admin/crm",
      })));
    })();

  }, []);

  const actions = [
    { label: "Add Article", to: "/admin/news", icon: Newspaper },
    { label: "Add Business", to: "/admin/directory", icon: Store },
    { label: "Add Event", to: "/admin/events", icon: CalendarDays },
    { label: "Add Deal", to: "/admin/deals", icon: Tag },
    { label: "Add Job", to: "/admin/jobs", icon: Briefcase },
    { label: "Upload CSV", to: "/admin/uploads", icon: Upload },
    { label: "Review Pending", to: "/admin/moderation", icon: ShieldCheck },
    { label: "Add Sponsor", to: "/admin/sponsors", icon: Megaphone },
    { label: "Create Featured Placement", to: "/admin/packages", icon: Star },
  ];

  const allowedKpis = ROLE_KPIS[role];
  const visibleStats = allowedKpis.length === 0 ? stats : stats.filter((s) => allowedKpis.includes(s.label));
  const allowedPanels = ROLE_PANELS[role];
  const showPanel = (key: string) => allowedPanels.length === 0 || allowedPanels.includes(key);

  const allPanels: Array<{ key: string; node: JSX.Element }> = [
    {
      key: "needsReview", node: (
        <Panel title="Needs review" description="Submissions waiting for a moderator"
          icon={ShieldCheck} rows={needsReview} loading={panelsLoading}
          emptyText="Inbox zero — nothing pending review."
          footerTo="/admin/moderation" footerLabel="Open queue" />
      )
    },
    {
      key: "scheduled", node: (
        <Panel title="Scheduled content" description="Articles and events going live in the next 14 days"
          icon={CalendarClock} rows={scheduled} loading={panelsLoading}
          emptyText="Nothing scheduled. Plan ahead by scheduling articles or approving upcoming events."
          footerTo="/admin/news" footerLabel="Schedule article" />
      )
    },
    {
      key: "expiring", node: (
        <Panel title="Expiring soon" description="Paid placements & active listings ending in 7 days"
          icon={Clock} rows={expiring} loading={panelsLoading}
          emptyText="No listings expiring this week."
          footerTo="/admin/deals" />
      )
    },
    {
      key: "followups", node: (
        <Panel title="Follow-ups due" description="CRM contacts whose next follow-up date has arrived"
          icon={PhoneCall} rows={followups} loading={panelsLoading}
          emptyText="No follow-ups due. Open CRM to schedule outreach."
          footerTo="/admin/crm" footerLabel="Open CRM" />
      )
    },
    {
      key: "recentUploads", node: (
        <Panel title="Recent uploads" description="Latest CSV imports and bulk loads"
          icon={Database} rows={recentUploads} loading={panelsLoading}
          emptyText="No uploads recorded. Import CSV to bulk-add records."
          footerTo="/admin/uploads" footerLabel="Open uploads" />
      )
    },
    {
      key: "recentNews", node: (
        <Panel title="Recently published" description="Latest live news articles"
          icon={Sparkles} rows={recentNews} loading={panelsLoading}
          emptyText="No articles published yet. Write your first article to get started."
          footerTo="/admin/news" />
      )
    },
    {
      key: "revenueOpps", node: (
        <Panel title="Revenue opportunities" description="Active accounts ripe for upgrade or upsell"
          icon={TrendingUp} rows={revenueOpps} loading={panelsLoading}
          emptyText="No upsell opportunities surfaced."
          footerTo="/admin/sponsors" />
      )
    },
    {
      key: "broken", node: (
        <Panel title="Broken / incomplete listings" description="Active businesses missing key fields"
          icon={Wrench} rows={brokenListings} loading={panelsLoading}
          emptyText="All active listings are complete."
          footerTo="/admin/directory" />
      )
    },
    {
      key: "teamActivity", node: (
        <Panel title="Team activity" description="Who changed what across the workspace"
          icon={Users} rows={teamActivity} loading={panelsLoading}
          emptyText="No recent activity."
          footerTo="/admin/activity" footerLabel="Full audit log" />
      )
    },
    {
      key: "recentPayments", node: (
        <Panel title="Recent payments" description="Latest captured orders & job payments"
          icon={CreditCard} rows={recentPayments} loading={panelsLoading}
          emptyText="No recent payments."
          footerTo="/admin/revenue" />
      )
    },
    {
      key: "highValue", node: (
        <Panel title="High-value accounts" description="Sponsored & premium-tier businesses"
          icon={Crown} rows={highValue} loading={panelsLoading}
          emptyText="No premium accounts yet. Promote a business to a paid plan."
          footerTo="/admin/sponsors" />
      )
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Command Center</h1>
          <p className="text-sm text-muted-foreground">What needs your attention across DesiHerald today.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {actions.map((a) => (
            <Button key={a.label} asChild size="sm" variant="outline" className="h-8 text-xs">
              <Link to={a.to}><a.icon className="h-3.5 w-3.5" /> {a.label}</Link>
            </Button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap border-b border-border pb-3">
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground mr-2">View as</span>
        {ROLE_VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => setRolePersist(v.id)}
            className={`px-2.5 h-7 text-xs rounded-md border transition ${
              role === v.id
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:text-foreground hover:bg-muted/40"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {pinnedStats.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
            <Pin className="h-3 w-3 fill-current text-primary" /> Pinned
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {pinnedStats.map((s, i) => (
              <StatCard key={`p-${i}`} s={s} loading={loading} pinned onTogglePin={togglePin} />
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {(loading ? Array.from({ length: 12 }).map((_, i) => ({ label: "Loading", value: 0, icon: Clock } as Stat)) : visibleStats).map((s, i) => (
          <StatCard key={i} s={s} loading={loading} pinned={pins.includes(s.label)} onTogglePin={togglePin} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {allPanels.filter((p) => showPanel(p.key)).map((p) => (
          <div key={p.key}>{p.node}</div>
        ))}
      </div>
    </div>
  );
}

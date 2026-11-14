import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import {
  DollarSign,
  TrendingUp,
  Receipt,
  AlertCircle,
  Package,
  Clock,
  Star,
  Sparkles,
  Briefcase,
  Calendar,
  Tag,
  Megaphone,
  Newspaper,
  Image as ImageIcon,
  ShoppingBag,
} from "lucide-react";

const money = (cents: number, ccy = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: ccy,
    maximumFractionDigits: 0,
  }).format((cents || 0) / 100);

// ------------------------------------------------------------
// Types
// ------------------------------------------------------------
type PaymentStatus =
  | "unpaid"
  | "paid"
  | "failed"
  | "refunded"
  | "comped"
  | "pending"
  | "expired";

type Module =
  | "deals"
  | "jobs"
  | "events"
  | "directory"
  | "classifieds"
  | "marketplace"
  | "banner"
  | "newsletter";

type Tx = {
  id: string;
  module: Module;
  amount_cents: number;
  currency: string;
  status: PaymentStatus;
  raw_status: string;
  created_at: string;
  label: string;
  ref_id: string | null;
  package_kind: string | null;
  city: string | null;
  salesperson_id: string | null;
};

// ------------------------------------------------------------
// Status mapping → 7-state model
// ------------------------------------------------------------
function normalizeStatus(s: string | null | undefined): PaymentStatus {
  const v = (s || "").toLowerCase();
  if (["paid", "succeeded", "completed", "captured"].includes(v)) return "paid";
  if (["pending", "processing", "requires_action"].includes(v)) return "pending";
  if (["failed", "canceled", "cancelled", "declined"].includes(v)) return "failed";
  if (["refunded", "chargeback"].includes(v)) return "refunded";
  if (["comped", "complimentary", "free", "mock"].includes(v)) return "comped";
  if (["expired"].includes(v)) return "expired";
  return "unpaid";
}

const statusTone: Record<PaymentStatus, string> = {
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  failed: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30",
  refunded: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30",
  comped: "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30",
  expired: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30",
  unpaid: "bg-muted text-muted-foreground border-muted-foreground/20",
};

function StatusPill({ s }: { s: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${statusTone[s]}`}
    >
      {s}
    </span>
  );
}

// ------------------------------------------------------------
// Sparkline
// ------------------------------------------------------------
function Sparkline({ data, color = "hsl(var(--primary))" }: { data: number[]; color?: string }) {
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const w = 800,
    h = 80,
    step = w / Math.max(data.length - 1, 1);
  const pts = data.map((v, i) => `${i * step},${h - (v / max) * (h - 4) - 2}`).join(" ");
  const area = `0,${h} ${pts} ${w},${h}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-20 overflow-visible">
      <polygon points={area} fill={color} opacity={0.12} />
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ------------------------------------------------------------
// Component
// ------------------------------------------------------------
export default function AdminRevenue() {
  const [range, setRange] = useState<"7" | "30" | "90" | "365">("30");
  const [moduleFilter, setModuleFilter] = useState<string>("all");
  const [pkgFilter, setPkgFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [salesFilter, setSalesFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [loading, setLoading] = useState(true);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [counts, setCounts] = useState({
    activePaidPackages: 0,
    expiringSoon: 0,
    featuredPlacements: 0,
    sponsoredContent: 0,
    classifiedBoosts: 0,
    marketplaceBoosts: 0,
  });
  const [salespeople, setSalespeople] = useState<Map<string, string>>(new Map());
  const [packageNames, setPackageNames] = useState<string[]>([]);
  const [cityOptions, setCityOptions] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const since = new Date(Date.now() - parseInt(range) * 86400_000).toISOString();
      const in30 = new Date(Date.now() + 30 * 86400_000).toISOString();
      const now = new Date().toISOString();

      const [
        orders,
        jobPays,
        payments,
        bizActive,
        bizExpiring,
        bizFeatured,
        dealsSp,
        classBoost,
        pkgs,
        assignments,
        profiles,
        cities,
      ] = await Promise.all([
        supabase
          .from("event_orders")
          .select(
            "id,event_id,total_cents,currency,payment_status,created_at,buyer_email,events!inner(title,city,submitter_id)"
          )
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(1000),
        supabase
          .from("job_payments")
          .select(
            "id,job_id,package_id,amount_cents,currency,status,created_at,jobs(title,city),packages(name,kind)"
          )
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(1000),
        supabase
          .from("payments")
          .select(
            "id,business_id,subscription_id,amount_cents,currency,status,created_at,businesses(name,city)"
          )
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(1000),
        supabase
          .from("businesses")
          .select("id", { count: "exact", head: true })
          .neq("plan", "free"),
        supabase
          .from("businesses")
          .select("id", { count: "exact", head: true })
          .neq("plan", "free")
          .lte("plan_expires_at", in30)
          .gte("plan_expires_at", now),
        supabase
          .from("businesses")
          .select("id", { count: "exact", head: true })
          .eq("featured", true),
        supabase
          .from("deals")
          .select("id,is_sponsored,is_featured", { count: "exact" })
          .or("is_sponsored.eq.true,is_featured.eq.true"),
        supabase
          .from("classifieds_listings")
          .select("id", { count: "exact", head: true })
          .neq("featured_tier", "free"),
        supabase.from("packages").select("kind,name").eq("active", true),
        supabase.from("admin_assignments").select("record_table,record_id,assignee_id"),
        supabase.from("profiles").select("user_id,display_name"),
        supabase.from("businesses").select("city").not("city", "is", null).limit(1000),
      ]);

      // Salesperson map
      const profMap = new Map<string, string>();
      (profiles.data || []).forEach((p: any) =>
        profMap.set(p.user_id, p.display_name || "Unnamed")
      );
      const assignByRecord = new Map<string, string>();
      (assignments.data || []).forEach((a: any) => {
        if (a.assignee_id) assignByRecord.set(`${a.record_table}:${a.record_id}`, a.assignee_id);
      });
      setSalespeople(profMap);

      // Package names
      const names = Array.from(
        new Set((pkgs.data || []).map((p: any) => p.kind || p.name).filter(Boolean))
      ) as string[];
      setPackageNames(names);

      // Cities
      const citySet = new Set<string>();
      (cities.data || []).forEach((b: any) => b.city && citySet.add(b.city));
      setCityOptions(Array.from(citySet).sort());

      // Build unified tx list
      const all: Tx[] = [
        ...((orders.data as any[]) || []).map((o) => ({
          id: o.id,
          module: "events" as const,
          amount_cents: o.total_cents || 0,
          currency: o.currency || "USD",
          status: normalizeStatus(o.payment_status),
          raw_status: o.payment_status,
          created_at: o.created_at,
          label: o.events?.title ? `${o.events.title} — ${o.buyer_email}` : o.buyer_email || "Event order",
          ref_id: o.event_id,
          package_kind: "event_promotion",
          city: o.events?.city || null,
          salesperson_id: assignByRecord.get(`events:${o.event_id}`) || null,
        })),
        ...((jobPays.data as any[]) || []).map((j) => ({
          id: j.id,
          module: "jobs" as const,
          amount_cents: j.amount_cents || 0,
          currency: j.currency || "USD",
          status: normalizeStatus(j.status),
          raw_status: j.status,
          created_at: j.created_at,
          label: j.jobs?.title ? `${j.jobs.title}` : "Job posting",
          ref_id: j.job_id,
          package_kind: j.packages?.kind || j.packages?.name || null,
          city: j.jobs?.city || null,
          salesperson_id: assignByRecord.get(`jobs:${j.job_id}`) || null,
        })),
        ...((payments.data as any[]) || []).map((p) => ({
          id: p.id,
          module: "directory" as const,
          amount_cents: p.amount_cents || 0,
          currency: p.currency || "USD",
          status: normalizeStatus(p.status),
          raw_status: p.status,
          created_at: p.created_at,
          label: p.businesses?.name || "Directory subscription",
          ref_id: p.business_id,
          package_kind: "directory_plan",
          city: p.businesses?.city || null,
          salesperson_id: assignByRecord.get(`businesses:${p.business_id}`) || null,
        })),
      ].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));

      setTxs(all);

      const featuredDeals = (dealsSp.data || []).filter((d: any) => d.is_featured).length;
      const sponsoredDeals = (dealsSp.data || []).filter((d: any) => d.is_sponsored).length;

      setCounts({
        activePaidPackages: bizActive.count || 0,
        expiringSoon: bizExpiring.count || 0,
        featuredPlacements: (bizFeatured.count || 0) + featuredDeals,
        sponsoredContent: sponsoredDeals,
        classifiedBoosts: classBoost.count || 0,
        marketplaceBoosts: classBoost.count || 0,
      });

      setLoading(false);
    })();
  }, [range]);

  // ----- Filtered data -----
  const filteredTx = useMemo(() => {
    return txs.filter((t) => {
      if (moduleFilter !== "all" && t.module !== moduleFilter) return false;
      if (pkgFilter !== "all" && t.package_kind !== pkgFilter) return false;
      if (cityFilter !== "all" && t.city !== cityFilter) return false;
      if (salesFilter !== "all" && t.salesperson_id !== salesFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      return true;
    });
  }, [txs, moduleFilter, pkgFilter, cityFilter, salesFilter, statusFilter]);

  // ----- Stats -----
  const stats = useMemo(() => {
    const byStatus = (s: PaymentStatus) => filteredTx.filter((t) => t.status === s);
    const sumOf = (arr: Tx[]) => arr.reduce((s, t) => s + t.amount_cents, 0);
    const byModule = (m: Module) =>
      sumOf(filteredTx.filter((t) => t.module === m && t.status === "paid"));

    const days = parseInt(range);
    const series: number[] = Array.from({ length: days }, () => 0);
    const startDay = new Date();
    startDay.setHours(0, 0, 0, 0);
    byStatus("paid").forEach((t) => {
      const d = new Date(t.created_at);
      d.setHours(0, 0, 0, 0);
      const idx = days - 1 - Math.floor((+startDay - +d) / 86400_000);
      if (idx >= 0 && idx < days) series[idx] += t.amount_cents;
    });

    return {
      monthly: sumOf(byStatus("paid")),
      pending: sumOf(byStatus("pending")) + sumOf(byStatus("unpaid")),
      failed: sumOf(byStatus("failed")),
      refunded: sumOf(byStatus("refunded")),
      paidCount: byStatus("paid").length,
      pendingCount: byStatus("pending").length + byStatus("unpaid").length,
      failedCount: byStatus("failed").length,
      refundedCount: byStatus("refunded").length,
      compedCount: byStatus("comped").length,
      expiredCount: byStatus("expired").length,
      deals: byModule("deals"),
      jobs: byModule("jobs"),
      events: byModule("events"),
      directory: byModule("directory"),
      classifieds: byModule("classifieds"),
      marketplace: byModule("marketplace"),
      banner: byModule("banner"),
      newsletter: byModule("newsletter"),
      series,
      totalCount: filteredTx.length,
    };
  }, [filteredTx, range]);

  // ----- Columns -----
  const columns: Column<Tx>[] = [
    { key: "created_at", label: "Date", render: (r) => new Date(r.created_at).toLocaleDateString() },
    {
      key: "module",
      label: "Module",
      render: (r) => (
        <Badge variant="outline" className="capitalize">
          {r.module}
        </Badge>
      ),
    },
    { key: "label", label: "Reference", render: (r) => <span className="font-medium truncate max-w-[260px] inline-block">{r.label}</span> },
    {
      key: "package_kind",
      label: "Package",
      render: (r) =>
        r.package_kind ? (
          <span className="text-xs text-muted-foreground">{r.package_kind}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "city",
      label: "City",
      render: (r) =>
        r.city ? <span className="text-xs">{r.city}</span> : <span className="text-muted-foreground">—</span>,
    },
    {
      key: "salesperson_id",
      label: "Salesperson",
      render: (r) =>
        r.salesperson_id ? (
          <span className="text-xs">{salespeople.get(r.salesperson_id) || "Assigned"}</span>
        ) : (
          <span className="text-muted-foreground text-xs">Unassigned</span>
        ),
    },
    {
      key: "amount_cents",
      label: "Amount",
      render: (r) => <span className="font-mono">{money(r.amount_cents, r.currency)}</span>,
    },
    { key: "status", label: "Status", render: (r) => <StatusPill s={r.status} /> },
  ];

  // ----- KPI grid -----
  const headlineKpis = [
    {
      label: "Revenue (period)",
      value: money(stats.monthly),
      icon: DollarSign,
      tint: "text-emerald-600",
      sub: `${stats.paidCount} paid`,
    },
    {
      label: "Pending",
      value: money(stats.pending),
      icon: Clock,
      tint: "text-amber-600",
      sub: `${stats.pendingCount} txn`,
    },
    {
      label: "Failed",
      value: money(stats.failed),
      icon: AlertCircle,
      tint: "text-rose-600",
      sub: `${stats.failedCount} txn`,
    },
    {
      label: "Refunded",
      value: money(stats.refunded),
      icon: Receipt,
      tint: "text-orange-600",
      sub: `${stats.refundedCount} txn`,
    },
  ];

  const packageKpis = [
    { label: "Active paid packages", value: counts.activePaidPackages, icon: Package, tint: "text-sky-600" },
    {
      label: "Expiring (30d)",
      value: counts.expiringSoon,
      icon: Clock,
      tint: counts.expiringSoon > 0 ? "text-amber-600" : "text-muted-foreground",
    },
    { label: "Featured placements", value: counts.featuredPlacements, icon: Star, tint: "text-amber-500" },
    { label: "Sponsored content", value: counts.sponsoredContent, icon: Sparkles, tint: "text-purple-600" },
  ];

  const moduleKpis = [
    { label: "Deals revenue", value: money(stats.deals), icon: Tag, tint: "text-rose-500" },
    { label: "Jobs revenue", value: money(stats.jobs), icon: Briefcase, tint: "text-sky-600" },
    { label: "Events revenue", value: money(stats.events), icon: Calendar, tint: "text-purple-600" },
    { label: "Directory revenue", value: money(stats.directory), icon: Package, tint: "text-emerald-600" },
    {
      label: "Classified boosts",
      value: counts.classifiedBoosts,
      icon: TrendingUp,
      tint: "text-amber-600",
      sub: "Active boosted listings",
    },
    {
      label: "Marketplace boosts",
      value: counts.marketplaceBoosts,
      icon: ShoppingBag,
      tint: "text-amber-600",
      sub: "Active boosted listings",
    },
    { label: "Banner ads", value: "—", icon: ImageIcon, tint: "text-muted-foreground", sub: "Module not yet wired" },
    { label: "Newsletter sponsorships", value: "—", icon: Newspaper, tint: "text-muted-foreground", sub: "Module not yet wired" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Revenue Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Unified view of paid packages, transactions, placements, and module revenue.
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mr-1">Filters</div>

          <Select value={range} onValueChange={(v: any) => setRange(v)}>
            <SelectTrigger className="w-36 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last 12 months</SelectItem>
            </SelectContent>
          </Select>

          <Select value={moduleFilter} onValueChange={setModuleFilter}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue placeholder="Module" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modules</SelectItem>
              <SelectItem value="directory">Directory</SelectItem>
              <SelectItem value="deals">Deals</SelectItem>
              <SelectItem value="jobs">Jobs</SelectItem>
              <SelectItem value="events">Events</SelectItem>
              <SelectItem value="classifieds">Classifieds</SelectItem>
              <SelectItem value="marketplace">Marketplace</SelectItem>
              <SelectItem value="banner">Banner ads</SelectItem>
              <SelectItem value="newsletter">Newsletter</SelectItem>
            </SelectContent>
          </Select>

          <Select value={pkgFilter} onValueChange={setPkgFilter}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue placeholder="Package" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All packages</SelectItem>
              {packageNames.map((n) => (
                <SelectItem key={n} value={n}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={cityFilter} onValueChange={setCityFilter}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue placeholder="City" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">All cities</SelectItem>
              {cityOptions.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={salesFilter} onValueChange={setSalesFilter}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue placeholder="Salesperson" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">All salespeople</SelectItem>
              {Array.from(salespeople.entries()).map(([id, name]) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-9">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
              <SelectItem value="comped">Comped</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>

          {(moduleFilter !== "all" ||
            pkgFilter !== "all" ||
            cityFilter !== "all" ||
            salesFilter !== "all" ||
            statusFilter !== "all") && (
            <button
              className="text-xs text-primary underline-offset-2 hover:underline"
              onClick={() => {
                setModuleFilter("all");
                setPkgFilter("all");
                setCityFilter("all");
                setSalesFilter("all");
                setStatusFilter("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </Card>

      {/* Headline KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {headlineKpis.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{k.label}</div>
              <k.icon className={`h-4 w-4 ${k.tint}`} />
            </div>
            <div className="mt-2 text-2xl font-semibold">{k.value}</div>
            {k.sub && <div className="text-[11px] text-muted-foreground mt-0.5">{k.sub}</div>}
          </Card>
        ))}
      </div>

      {/* Trend */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-1">
          <div>
            <div className="text-sm font-medium">Collected revenue trend</div>
            <div className="text-xs text-muted-foreground">Sum of paid transactions per day</div>
          </div>
          <div className="text-xs text-muted-foreground">{range}-day window</div>
        </div>
        <Sparkline data={stats.series} />
      </Card>

      {/* Package KPIs */}
      <div>
        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Packages & placements</div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {packageKpis.map((k) => (
            <Card key={k.label} className="p-4">
              <div className="flex items-center justify-between">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">{k.label}</div>
                <k.icon className={`h-4 w-4 ${k.tint}`} />
              </div>
              <div className="mt-2 text-2xl font-semibold">{k.value}</div>
            </Card>
          ))}
        </div>
      </div>

      {/* Module breakdown */}
      <div>
        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Revenue by module</div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {moduleKpis.map((k) => (
            <Card key={k.label} className="p-4">
              <div className="flex items-center justify-between">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">{k.label}</div>
                <k.icon className={`h-4 w-4 ${k.tint}`} />
              </div>
              <div className="mt-2 text-2xl font-semibold">{k.value}</div>
              {k.sub && <div className="text-[11px] text-muted-foreground mt-0.5">{k.sub}</div>}
            </Card>
          ))}
        </div>
      </div>

      {/* Status breakdown */}
      <Card className="p-4">
        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Payment status breakdown</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-sm">
          {(
            [
              ["paid", stats.paidCount],
              ["pending", stats.pendingCount],
              ["unpaid", filteredTx.filter((t) => t.status === "unpaid").length],
              ["failed", stats.failedCount],
              ["refunded", stats.refundedCount],
              ["comped", stats.compedCount],
              ["expired", stats.expiredCount],
            ] as [PaymentStatus, number][]
          ).map(([s, n]) => (
            <div key={s} className="flex items-center justify-between">
              <StatusPill s={s} />
              <span className="font-mono">{n}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Transactions */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-sm font-medium">Transactions ({filteredTx.length})</div>
          <a
            href="/admin/packages"
            className="text-xs text-primary underline-offset-2 hover:underline inline-flex items-center gap-1"
          >
            <Megaphone className="h-3 w-3" />
            Manage packages
          </a>
        </div>
        <AdminDataTable
          rows={filteredTx}
          columns={columns}
          loading={loading}
          searchKeys={["label", "raw_status", "module", "city", "package_kind"] as any}
          empty="No transactions match the current filters."
        />
      </div>
    </div>
  );
}

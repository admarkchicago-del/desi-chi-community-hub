import { useEffect, useState } from "react";
import { Loader2, AlertTriangle, Search, Eye, MessageSquare, Timer, MousePointerClick } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  fetchAdminMarketplaceOverview, fetchCategoryPerformance, fetchSearchTerms,
  fetchLocationPerformance, fetchSellerResponsiveness, formatMinutes, rate,
  type AdminMarketplaceOverview, type CategoryPerformance, type SearchTerm,
  type LocationPerformance, type SellerResponsiveness,
} from "@/lib/marketplace/analytics";

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function Kpi({ icon: Icon, label, value, hint }: { icon: any; label: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground flex items-center gap-1"><Icon className="h-3 w-3" />{label}</div>
        <div className="text-xl font-bold">{value}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}

export default function MarketplaceAnalyticsTab() {
  const [days, setDays] = useState("30");
  const [zeroOnly, setZeroOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminMarketplaceOverview | null>(null);
  const [categories, setCategories] = useState<CategoryPerformance[]>([]);
  const [terms, setTerms] = useState<SearchTerm[]>([]);
  const [locations, setLocations] = useState<LocationPerformance[]>([]);
  const [sellers, setSellers] = useState<SellerResponsiveness[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const d = Number(days);
    Promise.all([
      fetchAdminMarketplaceOverview(d),
      fetchCategoryPerformance(d),
      fetchSearchTerms(d, zeroOnly),
      fetchLocationPerformance(d),
      fetchSellerResponsiveness(d),
    ])
      .then(([o, c, t, l, s]) => {
        if (cancelled) return;
        setOverview(o); setCategories(c); setTerms(t); setLocations(l); setSellers(s);
      })
      .catch((e: any) => !cancelled && setError(e?.message || "Could not load Marketplace analytics."))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [days, zeroOnly]);

  if (loading) return <div className="py-16 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (error) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        <AlertTriangle className="h-5 w-5 mx-auto mb-2 text-amber-600" />{error}
      </div>
    );
  }

  const viewRate = overview ? rate(overview.listing_views, overview.impressions) : null;
  const inquiryRate = overview ? rate(overview.inquiries, overview.listing_views) : null;
  const zeroRate = overview ? rate(overview.zero_result_searches, overview.searches) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Discovery → inquiry funnel from the Marketplace event store. Owner previews and staff views are excluded.
        </p>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch id="zero-only" checked={zeroOnly} onCheckedChange={setZeroOnly} />
            <Label htmlFor="zero-only" className="text-xs">Zero-result searches only</Label>
          </div>
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
            <SelectContent>{RANGES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Kpi icon={Search} label="Searches" value={overview?.searches ?? 0} hint={zeroRate != null ? `${zeroRate}% with no results` : undefined} />
        <Kpi icon={MousePointerClick} label="Impressions" value={overview?.impressions ?? 0} hint={`${overview?.unique_sessions ?? 0} sessions`} />
        <Kpi icon={Eye} label="Listing views" value={overview?.listing_views ?? 0} hint={viewRate != null ? `${viewRate}% of impressions` : undefined} />
        <Kpi icon={MessageSquare} label="Inquiries" value={overview?.inquiries ?? 0} hint={inquiryRate != null ? `${inquiryRate}% of views` : undefined} />
        <Kpi icon={Timer} label="Median reply" value={formatMinutes(overview?.median_reply_minutes ?? null)} hint={`${overview?.replied_inquiries ?? 0} answered`} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Category performance</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table
              head={["Category", "Impr.", "Views", "View rate", "Inquiries"]}
              rows={categories.map((c) => [c.category_name, c.impressions, c.listing_views, c.view_rate != null ? `${c.view_rate}%` : "—", c.inquiries])}
              empty="No category activity in this period."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">{zeroOnly ? "Unmet demand" : "Top search terms"}</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table
              head={["Query", "Searches", "Zero results", "Avg results"]}
              rows={terms.map((t) => [t.query, t.searches, t.zero_results, t.avg_results ?? "—"])}
              empty="No searches recorded in this period."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Location demand</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table
              head={["Location", "Views", "Inquiries", "Sessions"]}
              rows={locations.map((l) => [[l.city, l.state].filter(Boolean).join(", "), l.listing_views, l.inquiries, l.sessions])}
              empty="No location activity in this period."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Seller responsiveness</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table
              head={["Seller", "Inquiries", "Reply rate", "Median reply", "Unanswered 48h+"]}
              rows={sellers.map((s) => [
                s.display_name, s.inquiries,
                s.reply_rate != null ? `${s.reply_rate}%` : "—",
                formatMinutes(s.median_reply_minutes),
                s.unanswered_over_48h,
              ])}
              empty="No inquiries in this period."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: (string | number)[][]; empty: string }) {
  if (rows.length === 0) return <p className="p-6 text-sm text-muted-foreground">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <thead className="text-xs text-muted-foreground border-b">
        <tr>{head.map((h, i) => <th key={h} className={`font-medium p-3 ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri} className="border-b last:border-0 hover:bg-muted/40">
            {r.map((c, ci) => (
              <td key={ci} className={`p-3 ${ci === 0 ? "text-left font-medium" : "text-right"}`}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

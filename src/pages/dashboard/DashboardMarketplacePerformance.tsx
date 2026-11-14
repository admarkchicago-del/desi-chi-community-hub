import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, Eye, MessageSquare, Bookmark, MousePointerClick, Loader2,
  AlertTriangle, Timer, TrendingUp, TrendingDown, Minus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/dashboard/EmptyState";
import {
  fetchSellerOverview, fetchSellerListingPerformance, formatMinutes, pctChange, rate,
  type SellerOverview, type SellerListingPerformance,
} from "@/lib/marketplace/analytics";

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function Delta({ current, previous }: { current: number; previous: number }) {
  const change = pctChange(current, previous);
  if (change == null) return <span className="text-xs text-muted-foreground">no prior data</span>;
  const Icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
  const tone = change > 0 ? "text-emerald-600" : change < 0 ? "text-rose-600" : "text-muted-foreground";
  return (
    <span className={`text-xs inline-flex items-center gap-1 ${tone}`}>
      <Icon className="h-3 w-3" />{Math.abs(change)}% vs previous period
    </span>
  );
}

export default function DashboardMarketplacePerformance() {
  const [days, setDays] = useState("30");
  const [overview, setOverview] = useState<SellerOverview | null>(null);
  const [rows, setRows] = useState<SellerListingPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([fetchSellerOverview(Number(days)), fetchSellerListingPerformance(Number(days))])
      .then(([o, r]) => {
        if (cancelled) return;
        setOverview(o);
        setRows(r);
      })
      .catch((e: any) => !cancelled && setError(e?.message || "Could not load your performance data."))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [days]);

  const viewRate = overview ? rate(overview.listing_views, overview.impressions) : null;
  const inquiryRate = overview ? rate(overview.inquiries, overview.listing_views) : null;
  const replyRate = overview ? rate(overview.replied_inquiries, overview.inquiries) : null;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link to="/dashboard/marketplace"><ArrowLeft className="h-4 w-4 mr-1" />Back to listings</Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">Listing performance</h1>
          <p className="text-sm text-muted-foreground">
            Real buyer activity only — your own previews and staff reviews are excluded.
          </p>
        </div>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{RANGES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="py-16 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : error ? (
        <EmptyState icon={AlertTriangle} title="Could not load performance" description={error} />
      ) : !overview ? (
        <EmptyState icon={Eye} title="No data yet" description="Once buyers start browsing your listings, their activity shows up here." />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={MousePointerClick} label="Impressions" value={overview.impressions} hint="times shown in results" />
            <StatCard icon={Eye} label="Listing views" value={overview.listing_views} hint={viewRate != null ? `${viewRate}% of impressions` : "—"} />
            <StatCard icon={Bookmark} label="Saves" value={overview.saves} hint="buyers who bookmarked" />
            <StatCard icon={MessageSquare} label="Inquiries" value={overview.inquiries} hint={inquiryRate != null ? `${inquiryRate}% of views` : "—"} />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Views trend</div>
                <div className="text-xl font-bold">{overview.listing_views}</div>
                <Delta current={overview.listing_views} previous={overview.prev_listing_views} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Inquiries trend</div>
                <div className="text-xl font-bold">{overview.inquiries}</div>
                <Delta current={overview.inquiries} previous={overview.prev_inquiries} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground flex items-center gap-1"><Timer className="h-3 w-3" />Your reply speed</div>
                <div className="text-xl font-bold">{formatMinutes(overview.median_reply_minutes)}</div>
                <span className="text-xs text-muted-foreground">
                  {replyRate != null ? `${replyRate}% of inquiries answered` : "no inquiries yet"}
                </span>
              </CardContent>
            </Card>
          </div>

          {(overview.expiring_soon > 0 || overview.expired_listings > 0) && (
            <Card className="border-amber-500/40 bg-amber-500/5">
              <CardContent className="p-4 text-sm flex items-center gap-2 text-amber-800">
                <AlertTriangle className="h-4 w-4" />
                {overview.expiring_soon > 0 && <span>{overview.expiring_soon} listing(s) expire within 7 days.</span>}
                {overview.expired_listings > 0 && <span>{overview.expired_listings} expired listing(s) are no longer earning views.</span>}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Per-listing performance</CardTitle></CardHeader>
            <CardContent className="p-0">
              {rows.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">No listings yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground border-b">
                      <tr>
                        <th className="text-left font-medium p-3">Listing</th>
                        <th className="text-right font-medium p-3">Impr.</th>
                        <th className="text-right font-medium p-3">Views</th>
                        <th className="text-right font-medium p-3">View rate</th>
                        <th className="text-right font-medium p-3">Saves</th>
                        <th className="text-right font-medium p-3">Inquiries</th>
                        <th className="text-right font-medium p-3">Inq. rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.listing_id} className="border-b last:border-0 hover:bg-muted/40">
                          <td className="p-3">
                            <Link to={`/dashboard/marketplace/${r.listing_id}`} className="font-medium hover:text-primary line-clamp-1">
                              {r.title}
                            </Link>
                            <span className="text-xs text-muted-foreground">{r.status}</span>
                          </td>
                          <td className="p-3 text-right">{r.impressions}</td>
                          <td className="p-3 text-right">{r.listing_views}</td>
                          <td className="p-3 text-right">{r.view_rate != null ? `${r.view_rate}%` : "—"}</td>
                          <td className="p-3 text-right">{r.saves}</td>
                          <td className="p-3 text-right">{r.inquiries}</td>
                          <td className="p-3 text-right">{r.inquiry_rate != null ? `${r.inquiry_rate}%` : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

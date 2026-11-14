import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Flag, Clock, ShoppingBag, MessageSquare, Users, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchMarketplaceOverview, type MarketplaceOverview } from "@/lib/marketplace/admin";
import { ErrorState } from "@/components/admin/StateViews";

const Stat = ({
  label, value, icon: Icon, tone = "neutral", hint,
}: { label: string; value: number | string; icon: any; tone?: "neutral" | "warn" | "danger" | "good"; hint?: string }) => {
  const toneCls =
    tone === "danger" ? "text-rose-600 dark:text-rose-400"
    : tone === "warn" ? "text-amber-600 dark:text-amber-400"
    : tone === "good" ? "text-emerald-600 dark:text-emerald-400"
    : "text-foreground";
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${toneCls}`} />
      </div>
      <div className={`mt-2 text-2xl font-semibold tabular-nums ${toneCls}`}>{value}</div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
};

export default function MarketplaceOverviewTab({ onGoto }: { onGoto: (tab: string) => void }) {
  const [data, setData] = useState<MarketplaceOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try { setData(await fetchMarketplaceOverview()); setError(null); }
    catch (e: any) { setError(e?.message || "Could not load Marketplace stats."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const oldest = data.oldest_pending_at ? new Date(data.oldest_pending_at) : null;
  const waitingDays = oldest ? Math.floor((Date.now() - oldest.getTime()) / 86_400_000) : 0;

  const attention: { label: string; count: number; tab: string }[] = [
    { label: "Listings waiting for review", count: data.pending_listings, tab: "listings" },
    { label: "Open user reports", count: data.open_reports, tab: "reports" },
    { label: "Listings with active flags", count: data.flagged_listings, tab: "reports" },
    { label: "Unanswered buyer inquiries", count: data.inquiries_new, tab: "inquiries" },
    { label: "Seller verifications pending", count: data.verification_pending, tab: "sellers" },
    { label: "Active listings expiring in 7 days", count: data.expiring_soon, tab: "listings" },
  ].filter((a) => a.count > 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pending review" value={data.pending_listings} icon={Clock} tone={data.pending_listings ? "warn" : "neutral"}
              hint={oldest ? `Oldest waiting ${waitingDays} day${waitingDays === 1 ? "" : "s"}` : "Queue is clear"} />
        <Stat label="Open reports" value={data.open_reports} icon={Flag} tone={data.open_reports ? "danger" : "neutral"} hint={`${data.reports_7d} filed in last 7 days`} />
        <Stat label="Active listings" value={data.active_listings} icon={ShoppingBag} tone="good" hint={`${data.new_listings_7d} new in last 7 days`} />
        <Stat label="Buyer inquiries" value={data.inquiries_7d} icon={MessageSquare} hint={`${data.inquiries_new} still unread`} />
        <Stat label="Sellers" value={data.sellers_total} icon={Users} hint={`${data.sellers_new_30d} new in last 30 days`} />
        <Stat label="Verifications pending" value={data.verification_pending} icon={ShieldCheck} tone={data.verification_pending ? "warn" : "neutral"} />
        <Stat label="Suspended" value={data.suspended_listings} icon={AlertTriangle} tone={data.suspended_listings ? "warn" : "neutral"} />
        <Stat label="Marked spam" value={data.spam_listings} icon={AlertTriangle} tone={data.spam_listings ? "danger" : "neutral"} />
      </div>

      <div className="rounded-xl border border-border/60 bg-card">
        <div className="border-b border-border/60 px-4 py-3">
          <h2 className="text-sm font-semibold">What needs attention</h2>
          <p className="text-xs text-muted-foreground">Every item below blocks a seller, a buyer, or trust on the Marketplace.</p>
        </div>
        {attention.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Nothing waiting — the Marketplace queue is clear.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {attention.map((a) => (
              <li key={a.label} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm">{a.label}</span>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">{a.count}</span>
                  <Button size="sm" variant="outline" onClick={() => onGoto(a.tab)}>Open</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={load}>Refresh stats</Button>
        <Button size="sm" variant="ghost" asChild><Link to="/marketplace" target="_blank">View public Marketplace</Link></Button>
      </div>
    </div>
  );
}

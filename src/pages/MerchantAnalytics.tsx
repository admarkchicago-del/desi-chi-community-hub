import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  TrendingUp, Eye, MousePointerClick, Ticket, CheckCircle2, QrCode, Heart, BarChart3,
} from "lucide-react";
import { useOwnerDealPerformance } from "@/hooks/useDealEngagement";
import { useAuth } from "@/hooks/useAuth";

const Kpi = ({ icon: Icon, label, value, hint }: {
  icon: any; label: string; value: string | number; hint?: string;
}) => (
  <div className="rounded-2xl border border-border/60 bg-card p-4">
    <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-primary">
      <Icon className="h-4 w-4" />
    </span>
    <div className="mt-3 text-2xl font-bold tracking-tight">{value}</div>
    <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
    {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
  </div>
);

const MerchantAnalytics = () => {
  const { user, loading: authLoading } = useAuth();
  const [days, setDays] = useState("30");
  const { rows, loading, error } = useOwnerDealPerformance(null, Number(days));

  const totals = useMemo(() => {
    const sum = (k: keyof (typeof rows)[number]) =>
      rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);
    const impressions = sum("impressions");
    const views = sum("detail_views");
    const engagements = sum("website_clicks") + sum("phone_clicks") + sum("directions_clicks") + sum("promo_copies");
    const issued = sum("vouchers_issued");
    const redeemed = sum("redemptions");
    return {
      impressions, views, engagements, issued, redeemed,
      saves: sum("saves"),
      claims: sum("claims"),
      ctr: impressions > 0 ? ((views / impressions) * 100).toFixed(1) : "—",
      redemptionRate: issued > 0 ? ((redeemed / issued) * 100).toFixed(1) : "—",
    };
  }, [rows]);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold md:text-3xl">Deal Analytics</h1>
              <Badge variant="outline">Live data</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Real performance for the deals your business owns — discovery through redemption.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
            <Button asChild variant="outline"><Link to="/merchant/redeem"><QrCode className="mr-1.5 h-4 w-4" />Redeem</Link></Button>
            <Button asChild><Link to="/merchant/deals">My deals</Link></Button>
          </div>
        </div>

        {authLoading ? null : !user ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="text-sm">Sign in with your business account to see deal performance.</p>
            <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
          </div>
        ) : loading ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
        ) : error ? (
          <div className="mt-10 rounded-2xl border border-rose-500/40 bg-rose-500/5 p-6 text-center text-sm">
            {error}
          </div>
        ) : rows.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-10 text-center">
            <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-semibold">No deals to report on yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Once your business has a live deal, impressions, claims and redemptions show up here.
            </p>
            <Button asChild className="mt-4"><Link to="/deals/submit">Submit a deal</Link></Button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi icon={Eye} label="Impressions" value={totals.impressions} hint="in search & listings" />
              <Kpi icon={TrendingUp} label="Detail views" value={totals.views} hint={`${totals.ctr}% of impressions`} />
              <Kpi icon={MousePointerClick} label="Contact actions" value={totals.engagements} hint="calls, website, directions, codes" />
              <Kpi icon={Heart} label="Saves" value={totals.saves} hint="all-time" />
              <Kpi icon={Ticket} label="Claims" value={totals.claims} hint="all-time" />
              <Kpi icon={QrCode} label="Vouchers issued" value={totals.issued} hint="all-time" />
              <Kpi icon={CheckCircle2} label="Redemptions" value={totals.redeemed} hint="all-time" />
              <Kpi icon={BarChart3} label="Redemption rate" value={`${totals.redemptionRate}${totals.redemptionRate === "—" ? "" : "%"}`} />
            </div>

            <div className="mt-8 overflow-x-auto rounded-2xl border border-border/60 bg-card">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Deal</th>
                    <th className="px-3 py-3 text-right">Impressions</th>
                    <th className="px-3 py-3 text-right">Views</th>
                    <th className="px-3 py-3 text-right">Contacts</th>
                    <th className="px-3 py-3 text-right">Saves</th>
                    <th className="px-3 py-3 text-right">Claims</th>
                    <th className="px-3 py-3 text-right">Vouchers</th>
                    <th className="px-3 py-3 text-right">Redeemed</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const contacts = r.website_clicks + r.phone_clicks + r.directions_clicks + r.promo_copies;
                    return (
                      <tr key={r.deal_id} className="border-t border-border/60">
                        <td className="px-4 py-3">
                          <Link to={`/deals/${r.slug}`} className="font-medium hover:text-primary">{r.title}</Link>
                          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{r.status}</div>
                        </td>
                        <td className="px-3 py-3 text-right">{r.impressions}</td>
                        <td className="px-3 py-3 text-right">{r.detail_views}</td>
                        <td className="px-3 py-3 text-right">{contacts}</td>
                        <td className="px-3 py-3 text-right">{r.saves}</td>
                        <td className="px-3 py-3 text-right">{r.claims}</td>
                        <td className="px-3 py-3 text-right">{r.vouchers_issued}</td>
                        <td className="px-3 py-3 text-right font-semibold">{r.redemptions}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Discovery metrics cover the selected window and exclude your own and staff visits. Saves, claims,
              vouchers and redemptions are all-time totals recorded server-side.
            </p>
          </>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default MerchantAnalytics;

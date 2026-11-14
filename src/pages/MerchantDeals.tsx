import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useOwnerBusinesses } from "@/hooks/useOwnerBusinesses";
import {
  DEAL_LIFECYCLE_LABEL, dealsArchiveOwn, dealsSubmit, dealsWithdraw, fetchMyDeals,
} from "@/lib/deals/api";
import { signDealImages } from "@/lib/deals/media";
import {
  Eye, MousePointerClick, Ticket, PlusCircle, QrCode, Sparkles, BarChart3, CalendarDays,
  Send, Undo2, Archive, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

type DealRowT = Record<string, any>;

const StatChip = ({ icon: Icon, label, value }: any) => (
  <div className="rounded-xl border border-border/60 bg-card px-3 py-2 flex items-center gap-2">
    <Icon className="h-4 w-4 text-primary" />
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-sm font-bold">{value}</div>
    </div>
  </div>
);

const tone: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
  pending: "bg-amber-500/10 text-amber-700 border-amber-500/30",
  rejected: "bg-rose-500/10 text-rose-700 border-rose-500/30",
  expired: "bg-rose-500/10 text-rose-700 border-rose-500/30",
};

const MerchantDeals = () => {
  const { user, loading: authLoading } = useAuth();
  const { businesses, loading: bizLoading } = useOwnerBusinesses();
  const [deals, setDeals] = useState<DealRowT[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState("all");
  // Signed on read: only `image_path` is stored, never an expiring URL.
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});

  const bizName = useMemo(
    () => new Map(businesses.map((b) => [b.id, b.name])),
    [businesses],
  );

  const refresh = useCallback(async () => {
    if (!user) { setDeals([]); setLoading(false); return; }
    setLoading(true);
    try {
      const rows = await fetchMyDeals(user.id, businesses.map((b) => b.id));
      setDeals(rows);
      setImageUrls(await signDealImages(rows.map((r: DealRowT) => r.image_path)));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [user, businesses]);

  useEffect(() => { if (!bizLoading) refresh(); }, [bizLoading, refresh]);

  const groups = useMemo(() => ({
    all: deals,
    draft: deals.filter((d) => d.status === "draft"),
    pending: deals.filter((d) => d.status === "pending"),
    active: deals.filter((d) => d.status === "active"),
    rejected: deals.filter((d) => d.status === "rejected"),
    expired: deals.filter((d) => d.status === "expired"),
    archived: deals.filter((d) => d.status === "archived"),
  }), [deals]);

  const totals = useMemo(() => ({
    live: groups.active.length,
    views: deals.reduce((a, d) => a + (d.view_count || 0), 0),
    clicks: deals.reduce((a, d) => a + (d.click_count || 0), 0),
    claims: deals.reduce((a, d) => a + (d.claim_count || 0), 0),
  }), [deals, groups.active.length]);

  const run = async (id: string, fn: () => Promise<any>, ok: string) => {
    setBusy(id);
    try { await fn(); toast.success(ok); await refresh(); }
    catch (e: any) { toast.error(e.message); }
    finally { setBusy(null); }
  };

  const DealRow = ({ d }: { d: DealRowT }) => {
    const disabled = busy === d.id;
    const ctr = d.view_count > 0 ? Math.round((d.click_count / d.view_count) * 1000) / 10 : 0;
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-4">
        <div className="flex gap-4">
          {d.image_path && imageUrls[d.image_path] && <img src={imageUrls[d.image_path]} alt="" className="hidden sm:block h-20 w-28 rounded-lg object-cover" />}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                {d.status === "active" && d.slug ? (
                  <Link to={`/deals/${d.slug}`} className="font-bold hover:text-primary line-clamp-1">{d.title}</Link>
                ) : (
                  <span className="font-bold line-clamp-1">{d.title}</span>
                )}
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Badge variant="outline" className={tone[d.status] || ""}>
                    {DEAL_LIFECYCLE_LABEL[d.status] || d.status}
                  </Badge>
                  {d.is_featured && <Badge className="bg-purple-600">Featured</Badge>}
                  <span className="text-[11px] text-muted-foreground">
                    {bizName.get(d.business_id) || "Your business"}
                  </span>
                  {d.ends_at && (
                    <span className="text-[11px] text-muted-foreground">
                      Ends {new Date(d.ends_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {d.status === "draft" && (
                  <>
                    <Button size="sm" disabled={disabled} onClick={() => run(d.id, () => dealsSubmit(d.id), "Deal submitted for review")}>
                      <Send className="h-3.5 w-3.5" /> Submit
                    </Button>
                    <Button size="sm" variant="ghost" disabled={disabled} onClick={() => run(d.id, () => dealsArchiveOwn(d.id), "Deal archived")}>
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </Button>
                  </>
                )}
                {d.status === "pending" && (
                  <Button size="sm" variant="outline" disabled={disabled} onClick={() => run(d.id, () => dealsWithdraw(d.id), "Deal withdrawn back to draft")}>
                    <Undo2 className="h-3.5 w-3.5" /> Withdraw
                  </Button>
                )}
                {d.status === "rejected" && (
                  <Button size="sm" disabled={disabled} onClick={() => run(d.id, () => dealsSubmit(d.id), "Deal resubmitted for review")}>
                    <Send className="h-3.5 w-3.5" /> Resubmit
                  </Button>
                )}
                {(d.status === "rejected" || d.status === "expired") && (
                  <Button size="sm" variant="ghost" disabled={disabled} onClick={() => run(d.id, () => dealsArchiveOwn(d.id), "Deal archived")}>
                    <Archive className="h-3.5 w-3.5" /> Archive
                  </Button>
                )}
              </div>
            </div>

            {d.status === "rejected" && d.rejection_reason && (
              <p className="mt-2 text-xs text-rose-600 flex items-start gap-1">
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" /> {d.rejection_reason}
              </p>
            )}
            {d.status === "pending" && (
              <p className="mt-2 text-xs text-muted-foreground">
                Submitted {d.submitted_at ? new Date(d.submitted_at).toLocaleString() : ""} — waiting for staff review.
              </p>
            )}
            {d.status === "expired" && (
              <p className="mt-2 text-xs text-muted-foreground">
                This deal ended and is no longer public. Create a new deal to run it again.
              </p>
            )}

            {d.status === "active" && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <StatChip icon={Eye} label="Views" value={d.view_count || 0} />
                <StatChip icon={MousePointerClick} label="Clicks" value={`${d.click_count || 0} · ${ctr}%`} />
                <StatChip icon={Ticket} label="Claimed" value={d.quantity_total ? `${d.quantity_claimed}/${d.quantity_total}` : d.claim_count || 0} />
                <StatChip icon={Sparkles} label="Category" value={d.category_slug || "—"} />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const TABS = [
    ["all", "All"], ["draft", "Drafts"], ["pending", "In review"], ["active", "Live"],
    ["rejected", "Rejected"], ["expired", "Expired"], ["archived", "Archived"],
  ] as const;

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Merchant Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Deals for the businesses you manage. Publishing is handled by our review team.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button asChild variant="outline" size="sm"><Link to="/merchant/analytics"><BarChart3 className="h-4 w-4" /> Analytics</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/merchant/calendar"><CalendarDays className="h-4 w-4" /> Calendar</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/merchant/redeem"><QrCode className="h-4 w-4" /> Redeem</Link></Button>
            <Button asChild size="sm"><Link to="/deals/submit"><PlusCircle className="h-4 w-4" /> New deal</Link></Button>
          </div>
        </div>

        {authLoading ? null : !user ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-12 text-center">
            <p className="text-sm">Sign in to manage your deals.</p>
            <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatChip icon={Sparkles} label="Live deals" value={totals.live} />
              <StatChip icon={Eye} label="Total views" value={totals.views} />
              <StatChip icon={MousePointerClick} label="Total clicks" value={totals.clicks} />
              <StatChip icon={Ticket} label="Total claims" value={totals.claims} />
            </div>

            {!bizLoading && businesses.length === 0 && (
              <div className="mt-6 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                You don't manage a listed business yet. <Link to="/directory" className="text-primary underline">Claim or list your business</Link> to start posting deals.
              </div>
            )}

            <Tabs value={tab} onValueChange={setTab} className="mt-6">
              <TabsList className="flex-wrap h-auto">
                {TABS.map(([k, label]) => (
                  <TabsTrigger key={k} value={k}>
                    {label} ({(groups as any)[k].length})
                  </TabsTrigger>
                ))}
              </TabsList>
              {TABS.map(([k]) => (
                <TabsContent key={k} value={k} className="mt-4 space-y-3">
                  {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : (
                    (groups as any)[k].length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No deals here.
                      </div>
                    ) : (groups as any)[k].map((d: DealRowT) => <DealRow key={d.id} d={d} />)
                  )}
                </TabsContent>
              ))}
            </Tabs>
          </>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default MerchantDeals;

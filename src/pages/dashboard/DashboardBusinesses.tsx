import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, Plus, BadgeCheck, Loader2, AlertTriangle, Search } from "lucide-react";
import EmptyState from "@/components/dashboard/EmptyState";
import OwnerOverview from "@/components/dashboard/business/OwnerOverview";
import OwnerProfileForm from "@/components/dashboard/business/OwnerProfileForm";
import OwnerHoursEditor from "@/components/dashboard/business/OwnerHoursEditor";
import OwnerMediaManager from "@/components/dashboard/business/OwnerMediaManager";
import OwnerReviews from "@/components/dashboard/business/OwnerReviews";
import OwnerLeads from "@/components/dashboard/business/OwnerLeads";
import OwnerPerformance from "@/components/dashboard/business/OwnerPerformance";
import OwnerFeaturedPanel from "@/components/dashboard/business/OwnerFeaturedPanel";
import OwnerPlanCard from "@/components/dashboard/business/OwnerPlanCard";
import { useOwnerBusinesses } from "@/hooks/useOwnerBusinesses";
import OwnerClaims from "@/components/dashboard/business/OwnerClaims";
import { CLAIM_STATUS_COPY, OWNER_STATUS_COPY } from "@/lib/directory/ownerPortal";

const TABS = ["overview", "profile", "hours", "photos", "performance", "reviews", "leads", "plan"] as const;

export default function DashboardBusinesses() {
  const { user, businesses, claims, loading, error, patchLocal, reload } = useOwnerBusinesses();
  const [params, setParams] = useSearchParams();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<string>("overview");

  useEffect(() => {
    const q = params.get("tab");
    if (q && (TABS as readonly string[]).includes(q)) setTab(q);
  }, [params]);

  useEffect(() => {
    if (!businesses.length) { setActiveId(null); return; }
    const wanted = params.get("business");
    const match = businesses.find((b) => b.id === wanted);
    setActiveId((prev) => (prev && businesses.some((b) => b.id === prev) ? prev : match?.id || businesses[0].id));
  }, [businesses, params]);

  const active = useMemo(() => businesses.find((b) => b.id === activeId) || null, [businesses, activeId]);
  const activeClaim = useMemo(
    () => claims.find((c) => c.business_id === activeId && c.status === "approved") || claims.find((c) => c.business_id === activeId),
    [claims, activeId],
  );
  const pendingClaims = claims.filter((c) => c.status !== "approved" && !businesses.some((b) => b.id === c.business_id));

  const goTo = (t: string) => {
    setTab(t);
    setParams((p) => { p.set("tab", t); return p; }, { replace: true });
  };

  const selectBusiness = (id: string) => {
    setActiveId(id);
    setParams((p) => { p.set("business", id); return p; }, { replace: true });
  };

  if (loading) {
    return <div className="p-12 text-center text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>;
  }

  if (error) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="p-6 text-sm">
          <div className="flex items-center gap-2 font-medium text-destructive"><AlertTriangle className="h-4 w-4" />We couldn't load your businesses</div>
          <p className="text-muted-foreground mt-1">{error}</p>
          <Button className="mt-3" size="sm" onClick={() => window.location.reload()}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Businesses</h1>
          <p className="text-sm text-muted-foreground">Manage your Desi Herald directory listing, hours and photos.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm"><Link to="/directory"><Search className="h-4 w-4 mr-1.5" />Find your business</Link></Button>
          <Button asChild size="sm"><Link to="/directory/new"><Plus className="h-4 w-4 mr-1.5" />Add business</Link></Button>
        </div>
      </div>

      {pendingClaims.length > 0 && user && (
        <OwnerClaims claims={pendingClaims} userId={user.id} onChanged={reload} />
      )}

      {!active ? (
        <EmptyState
          icon={Building2}
          title="No business connected to your account yet"
          description="Find your business in the Desi Herald Directory and claim it, or submit a new listing for review."
          ctaLabel="Find your business"
          ctaHref="/directory"
        />
      ) : (
        <>
          {businesses.length > 1 && (
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-sm text-muted-foreground">Viewing</span>
              <Select value={active.id} onValueChange={selectBusiness}>
                <SelectTrigger className="w-full sm:w-80"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {businesses.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name} — {OWNER_STATUS_COPY[b.status]?.label || b.status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {active.verified && <Badge variant="outline"><BadgeCheck className="h-3 w-3 mr-1" />Verified</Badge>}
            </div>
          )}

          <Tabs value={tab} onValueChange={goTo}>
            <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
              <TabsList className="w-max">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="profile">Business Profile</TabsTrigger>
                <TabsTrigger value="hours">Hours</TabsTrigger>
                <TabsTrigger value="photos">Photos</TabsTrigger>
                <TabsTrigger value="performance">Performance</TabsTrigger>
                <TabsTrigger value="reviews">Reviews</TabsTrigger>
                <TabsTrigger value="leads">Leads</TabsTrigger>
                <TabsTrigger value="featured">Featured</TabsTrigger>
                <TabsTrigger value="plan">Plan</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="overview" className="mt-4">
              <OwnerOverview business={active} claim={activeClaim} onGoTo={goTo} />
            </TabsContent>
            <TabsContent value="profile" className="mt-4">
              <OwnerProfileForm key={active.id} business={active} onSaved={(row) => patchLocal(active.id, row)} />
            </TabsContent>
            <TabsContent value="hours" className="mt-4">
              <OwnerHoursEditor key={active.id} business={active} onSaved={(row) => patchLocal(active.id, row)} />
            </TabsContent>
            <TabsContent value="photos" className="mt-4">
              <OwnerMediaManager business={active} onSaved={(row) => patchLocal(active.id, row)} />
            </TabsContent>
            <TabsContent value="performance" className="mt-4">
              <OwnerPerformance business={active} />
            </TabsContent>
            <TabsContent value="reviews" className="mt-4">
              <OwnerReviews business={active} />
            </TabsContent>
            <TabsContent value="leads" className="mt-4">
              <OwnerLeads business={active} />
            </TabsContent>
            <TabsContent value="featured" className="mt-4">
              <OwnerFeaturedPanel key={active.id} business={active} />
            </TabsContent>
            <TabsContent value="plan" className="mt-4">
              <OwnerPlanCard key={active.id} business={active} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}

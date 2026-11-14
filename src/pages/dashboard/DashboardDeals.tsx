import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Tag, Plus, Bell, Bookmark, Pencil, Megaphone, QrCode, BarChart3, Clock, Heart,
} from "lucide-react";
import StatusBadge from "@/components/dashboard/StatusBadge";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/dashboard/EmptyState";
import { mockDeals } from "@/data/dashboardPhase2Mock";

export default function DashboardDeals() {
  const [mode, setMode] = useState<"consumer" | "merchant">("consumer");
  const consumer = mockDeals.filter((d) => d.role === "consumer");
  const merchant = mockDeals.filter((d) => d.role === "merchant");

  const claimed   = consumer.filter((d) => d.consumer_state === "claimed");
  const redeemed  = consumer.filter((d) => d.consumer_state === "redeemed");
  const expired   = consumer.filter((d) => d.consumer_state === "expired" || d.status === "expired");

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Deals</h1>
          <p className="text-sm text-muted-foreground">Claim community deals — or run promotions for your business.</p>
        </div>
        <div className="flex gap-2">
          <Button variant={mode === "consumer" ? "secondary" : "ghost"} onClick={() => setMode("consumer")}>For me</Button>
          <Button variant={mode === "merchant" ? "secondary" : "ghost"} onClick={() => setMode("merchant")}>I'm a merchant</Button>
        </div>
      </div>

      {mode === "consumer" ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard icon={Bookmark} label="Saved deals"     value={4} href="/dashboard/saved" />
            <StatCard icon={Tag}      label="Claimed"         value={claimed.length} hint="ready to redeem" tone="success" />
            <StatCard icon={QrCode}   label="Redeemed"        value={redeemed.length} hint="all-time" />
            <StatCard icon={Bell}     label="Deal alerts"     value={3} hint="active subscriptions" href="/account/deal-alerts" />
          </div>

          <Tabs defaultValue="claimed">
            <TabsList>
              <TabsTrigger value="claimed">Claimed <span className="ml-1.5 text-[11px] text-muted-foreground">{claimed.length}</span></TabsTrigger>
              <TabsTrigger value="redeemed">Redeemed <span className="ml-1.5 text-[11px] text-muted-foreground">{redeemed.length}</span></TabsTrigger>
              <TabsTrigger value="expired">Expired <span className="ml-1.5 text-[11px] text-muted-foreground">{expired.length}</span></TabsTrigger>
              <TabsTrigger value="favorites">Favorite Merchants</TabsTrigger>
            </TabsList>

            <TabsContent value="claimed" className="mt-4">
              {claimed.length === 0 ? (
                <EmptyState icon={Tag} title="No claimed deals" description="Save and claim deals to get a redemption code or QR you can show at the counter." ctaLabel="Browse deals" ctaHref="/deals" />
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {claimed.map((d) => <ConsumerDealCard key={d.id} deal={d} />)}
                </div>
              )}
            </TabsContent>

            <TabsContent value="redeemed" className="mt-4">
              {redeemed.length === 0 ? (
                <EmptyState icon={QrCode} title="No redemptions yet" description="Once you redeem a deal in store, it will appear here as proof." />
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {redeemed.map((d) => <ConsumerDealCard key={d.id} deal={d} />)}
                </div>
              )}
            </TabsContent>

            <TabsContent value="expired" className="mt-4">
              {expired.length === 0 ? <EmptyState icon={Clock} title="Nothing has expired" description="Expired claimed deals will land here." /> : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {expired.map((d) => <ConsumerDealCard key={d.id} deal={d} />)}
                </div>
              )}
            </TabsContent>

            <TabsContent value="favorites" className="mt-4">
              <EmptyState icon={Heart} title="No favorite merchants yet" description="Follow merchants to get notified the moment they post a new deal." ctaLabel="Find merchants" ctaHref="/directory" />
            </TabsContent>
          </Tabs>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard icon={Tag}       label="My deals"     value={merchant.length} hint={`${merchant.filter((d) => d.status === "live").length} live`} />
            <StatCard icon={BarChart3} label="Views"        value={merchant.reduce((s, d) => s + d.views, 0)} hint="last 30 days" />
            <StatCard icon={QrCode}    label="Redemptions"  value={merchant.reduce((s, d) => s + d.redemptions, 0)} hint="all-time" />
            <StatCard icon={Megaphone} label="Promotions"   value={0} hint="upgrade to feature" />
          </div>

          <div className="flex justify-end">
            <Button asChild><Link to="/deals/submit"><Plus className="h-4 w-4 mr-1.5" />Create deal</Link></Button>
          </div>

          {merchant.length === 0 ? (
            <EmptyState icon={Tag} title="No deals yet" description="Create your first promotion to attract customers from the DesiHerald community." ctaLabel="Create a deal" ctaHref="/deals/submit" />
          ) : (
            <div className="space-y-3">
              {merchant.map((d) => {
                const conv = d.claims > 0 ? Math.round((d.redemptions / d.claims) * 100) : 0;
                return (
                  <Card key={d.id}>
                    <CardContent className="p-4 flex flex-col md:flex-row gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge status={d.status} />
                          <span className="text-xs text-muted-foreground">{d.category}</span>
                        </div>
                        <h3 className="font-semibold mt-1">{d.title}</h3>
                        <div className="text-xs text-muted-foreground">{d.merchant} · {d.discount}</div>
                        <div className="text-xs text-muted-foreground mt-2">
                          {d.views} views · {d.claims} claims · {d.redemptions} redemptions ({conv}% conversion) · ends {new Date(d.ends_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex md:flex-col gap-2 shrink-0">
                        <Button size="sm" variant="outline"><Pencil className="h-3.5 w-3.5 mr-1" />Edit</Button>
                        <Button size="sm" variant="ghost"><QrCode className="h-3.5 w-3.5 mr-1" />Redeem code</Button>
                        <Button size="sm" variant="ghost" className="text-primary"><Megaphone className="h-3.5 w-3.5 mr-1" />Promote</Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ConsumerDealCard({ deal }: { deal: (typeof mockDeals)[number] }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={deal.consumer_state ?? deal.status as any} />
          <span className="text-xs text-muted-foreground">{deal.discount}</span>
        </div>
        <h3 className="font-semibold mt-1">{deal.title}</h3>
        <div className="text-xs text-muted-foreground">{deal.merchant} · ends {new Date(deal.ends_at).toLocaleDateString()}</div>
        <div className="flex gap-2 mt-3">
          <Button size="sm" variant="outline"><QrCode className="h-3.5 w-3.5 mr-1" />Show code</Button>
          <Button size="sm" variant="ghost">Open deal</Button>
        </div>
      </CardContent>
    </Card>
  );
}

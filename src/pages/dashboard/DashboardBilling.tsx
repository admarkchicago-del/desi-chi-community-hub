import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/dashboard/StatusBadge";
import EmptyState from "@/components/dashboard/EmptyState";
import { CreditCard, Receipt, Rocket, DollarSign, Plus, Download, AlertCircle } from "lucide-react";
import {
  mockSubscriptions, mockInvoices, mockPromotions, mockPaymentMethods,
} from "@/data/dashboardPhase3Mock";
import BillingAccessPanel from "@/components/dashboard/billing/BillingAccessPanel";

export default function DashboardBilling() {
  const subs = mockSubscriptions;
  const invoices = mockInvoices;
  const promos = mockPromotions;
  const methods = mockPaymentMethods;

  const monthly = subs.filter((s) => s.interval === "monthly").reduce((a, s) => a + s.amount, 0);
  const ytd = invoices.filter((i) => i.status === "paid").reduce((a, i) => a + i.amount, 0);
  const open = invoices.filter((i) => i.status === "open").reduce((a, i) => a + i.amount, 0);
  const activePromos = promos.filter((p) => p.status === "active").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing & Promotions</h1>
        <p className="text-sm text-muted-foreground">Subscriptions, boosts, invoices, and payment methods.</p>
      </div>

      <BillingAccessPanel />

      {open > 0 && (
        <div className="border border-amber-500/30 bg-amber-500/10 rounded-lg p-3 flex items-center gap-2 text-sm text-amber-800">
          <AlertCircle className="h-4 w-4" />
          You have <strong className="font-semibold">${open}</strong> in open invoices.
          <Button size="sm" variant="outline" className="ml-auto h-7">Pay now</Button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={DollarSign} label="Monthly recurring" value={`$${monthly}`} hint={`${subs.length} subscriptions`} />
        <StatCard icon={Receipt}    label="Paid YTD"          value={`$${ytd.toLocaleString()}`} />
        <StatCard icon={CreditCard} label="Open balance"      value={`$${open}`} tone={open ? "warn" : "default"} />
        <StatCard icon={Rocket}     label="Active boosts"     value={activePromos} />
      </div>

      <Tabs defaultValue="subscriptions">
        <TabsList>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="promotions">Promotions</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="methods">Payment Methods</TabsTrigger>
        </TabsList>

        <TabsContent value="subscriptions" className="mt-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Subscriptions</CardTitle></CardHeader>
            <CardContent className="p-0">
              {subs.length === 0 ? (
                <EmptyState icon={CreditCard} title="No active subscriptions" />
              ) : (
                <ul className="divide-y">
                  {subs.map((s) => (
                    <li key={s.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{s.product}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {s.plan} • ${s.amount}/{s.interval === "one_time" ? "one-time" : s.interval === "monthly" ? "mo" : "yr"}
                          {s.renews_at && s.interval !== "one_time" && ` • renews ${new Date(s.renews_at).toLocaleDateString()}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={s.status} />
                        <Button size="sm" variant="outline">Manage</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="promotions" className="mt-4">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Boosts & promotions</CardTitle>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> New boost</Button>
            </CardHeader>
            <CardContent className="p-0">
              {promos.length === 0 ? (
                <EmptyState icon={Rocket} title="No promotions yet" description="Boost a listing, deal, or event to reach more people." />
              ) : (
                <ul className="divide-y">
                  {promos.map((p) => {
                    const ctr = p.impressions ? ((p.clicks / p.impressions) * 100).toFixed(2) : "0.00";
                    return (
                      <li key={p.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{p.target_label}</div>
                          <div className="text-xs text-muted-foreground mt-0.5 capitalize">
                            {p.target_kind} • {new Date(p.starts_at).toLocaleDateString()} → {new Date(p.ends_at).toLocaleDateString()}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-3">
                            <span>${p.spend} spent</span>
                            <span>{p.impressions.toLocaleString()} impressions</span>
                            <span>{p.clicks.toLocaleString()} clicks</span>
                            <span>{ctr}% CTR</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={p.status as any} />
                          <Button size="sm" variant="outline">Details</Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices" className="mt-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Invoices</CardTitle></CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y">
                {invoices.map((i) => (
                  <li key={i.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium">{i.number}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {i.product} • {new Date(i.date).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-sm font-semibold">${i.amount}</div>
                      <Badge variant="outline" className={
                        i.status === "paid"     ? "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" :
                        i.status === "open"     ? "bg-amber-500/15 text-amber-700 border-amber-500/30" :
                        i.status === "failed"   ? "bg-rose-500/15 text-rose-700 border-rose-500/30" :
                                                  "bg-muted text-muted-foreground"
                      }>{i.status}</Badge>
                      <Button size="sm" variant="ghost"><Download className="h-3.5 w-3.5" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="methods" className="mt-4">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Payment methods</CardTitle>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Add card</Button>
            </CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y">
                {methods.map((m) => (
                  <li key={m.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-7 rounded bg-muted flex items-center justify-center text-[10px] font-bold">{m.brand}</div>
                      <div>
                        <div className="font-medium">•••• {m.last4}</div>
                        <div className="text-xs text-muted-foreground">Exp {m.exp}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {m.default && <Badge variant="secondary">Default</Badge>}
                      <Button size="sm" variant="outline">Edit</Button>
                      <Button size="sm" variant="ghost">Remove</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

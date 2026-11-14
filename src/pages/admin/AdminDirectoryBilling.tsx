import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CreditCard, Gift, RefreshCw, ShieldAlert, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BILLING_POLICY } from "@/lib/directory/billing";
import BillingFailureSimulator from "@/components/admin/BillingFailureSimulator";

interface HealthRow { [k: string]: number }
interface ReconRow {
  business_id: string;
  business_name: string;
  issue: string;
  detail: string | null;
  billing_status: string | null;
  effective_plan: string | null;
  plan_source: string | null;
}

const ISSUE_COPY: Record<string, { label: string; why: string }> = {
  paid_but_free: { label: "Paying but on Free", why: "A live subscription exists yet the listing resolves to Free — the customer is not getting what they paid for." },
  featured_not_provisioned: { label: "Featured not showing", why: "A live Featured subscription exists but the promotional placement is not active." },
  stale_featured: { label: "Stale Featured placement", why: "The listing is promoted from billing but no live Featured subscription backs it — remove the placement or restore billing." },
  plan_without_subscription: { label: "Paid plan, no subscription", why: "Access is subscription-sourced but no live subscription backs it. Either provision manually or downgrade." },
  unknown_price: { label: "Unmapped price", why: "The provider price is not in the Desi Herald price book, so the plan cannot be resolved reliably." },
  duplicate_subscription: { label: "Duplicate subscriptions", why: "The business is billed more than once. Cancel the redundant subscription and refund if charged." },
  billing_on_inactive_listing: { label: "Billing on inactive listing", why: "We are charging for a suspended or archived listing. Resolve moderation or stop billing." },
  webhook_sync_failed: { label: "Webhook sync failed", why: "A provider event could not be applied, so local billing state may be behind the provider. Re-check before trusting this record." },
};


const STAT_META: { key: string; label: string; icon: any; tone?: "warn" | "bad" }[] = [
  { key: "active_paid_businesses", label: "Active paid listings", icon: Wallet },
  { key: "cancellation_scheduled", label: "Cancelling at period end", icon: CreditCard },
  { key: "payment_attention", label: "Payment attention", icon: AlertTriangle, tone: "warn" },
  { key: "sync_errors", label: "Webhook sync errors", icon: ShieldAlert, tone: "bad" },
  { key: "complimentary_plans", label: "Complimentary plans", icon: Gift },
  { key: "commercial_overrides", label: "Active overrides", icon: Gift },
  { key: "reconciliation_issues", label: "Reconciliation issues", icon: AlertTriangle, tone: "warn" },
  { key: "prices_pending_provider", label: "Prices awaiting provider", icon: CreditCard },
];

/**
 * Staff billing console (D8).
 *
 * Read-only against provider-verified state. Staff never edit a subscription
 * here — commercial exceptions go through the audited plan/entitlement RPCs so
 * that "why does this business have Premium?" always has one answer.
 */
export default function AdminDirectoryBilling() {
  const [health, setHealth] = useState<HealthRow | null>(null);
  const [recon, setRecon] = useState<ReconRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [h, r] = await Promise.all([
      (supabase as any).rpc("admin_billing_health"),
      (supabase as any).rpc("admin_billing_reconciliation"),
    ]);
    if (h.error || r.error) setError((h.error || r.error).message);
    setHealth((h.data as HealthRow) ?? null);
    setRecon((r.data as ReconRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Directory billing</h1>
          <p className="text-sm text-muted-foreground">
            Subscription health and reconciliation. The payment provider is the source of truth for money;
            Desi Herald is the source of truth for access.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-800">
          Could not load billing data: {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)
          : STAT_META.map(({ key, label, icon: Icon, tone }) => {
              const v = health?.[key] ?? 0;
              const hot = v > 0 && tone;
              return (
                <Card key={key} className={hot ? (tone === "bad" ? "border-rose-500/40" : "border-amber-500/40") : undefined}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Icon className="h-3.5 w-3.5" />{label}
                    </div>
                    <div className="text-2xl font-bold mt-1">{v}</div>
                  </CardContent>
                </Card>
              );
            })}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Reconciliation queue</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : recon.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Billing and access agree across every listing. Nothing to reconcile.
            </div>
          ) : (
            <ul className="divide-y">
              {recon.map((row, i) => {
                const meta = ISSUE_COPY[row.issue] ?? { label: row.issue, why: "" };
                return (
                  <li key={`${row.business_id}-${row.issue}-${i}`} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{row.business_name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{meta.why}</div>
                      <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-2">
                        {row.detail && <span>{row.detail}</span>}
                        {row.billing_status && <span>billing: {row.billing_status}</span>}
                        {row.effective_plan && <span>plan: {row.effective_plan}</span>}
                        {row.plan_source && <span>source: {row.plan_source}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="bg-amber-500/15 text-amber-700 border-amber-500/30">{meta.label}</Badge>
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/admin/directory?business=${row.business_id}`}>Open</Link>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <BillingFailureSimulator />

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Commercial policy in force</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-1.5">
          <p><span className="font-medium text-foreground">Pricing:</span> {BILLING_POLICY.pricing}</p>
          <p><span className="font-medium text-foreground">Downgrades:</span> {BILLING_POLICY.downgradeCopy}</p>
          <p><span className="font-medium text-foreground">Failed payments:</span> {BILLING_POLICY.graceCopy}</p>
          <p><span className="font-medium text-foreground">Proration:</span> {BILLING_POLICY.prorationCopy}</p>
          <p><span className="font-medium text-foreground">Discounts:</span> {BILLING_POLICY.coupons}</p>
          <p><span className="font-medium text-foreground">Trials:</span> {BILLING_POLICY.trials}</p>
        </CardContent>
      </Card>
    </div>
  );
}

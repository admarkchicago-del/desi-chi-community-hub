import { Suspense, lazy, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditCard, ExternalLink, Info, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useDelegateCheckoutOptions, usePayerSubscriptions } from "@/hooks/useBillingAccess";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { paymentsConnected } from "@/lib/directory/paymentsConfig";
import {
  BILLING_STATE_COPY, fmtDate, formatMoney, intervalLabel, type BillingInterval,
} from "@/lib/directory/billing";
import {
  isUuid, offer, type DelegateBusiness, type DelegateCheckoutOptions, type PayerSubscription, type SellablePlan,
} from "@/lib/directory/billingAccess";

// Provider code loads only after an explicit, re-verified checkout click.
const BillingCheckoutDialog = lazy(() => import("@/components/dashboard/business/BillingCheckoutDialog"));

const NOT_CONNECTED = "Payments are not connected for this project yet.";

/**
 * Real, caller-scoped billing access on the normal billing page:
 *  - checkout for businesses where the signed-in person holds the billing role, and
 *  - the billing portal for subscriptions the signed-in person originally paid for.
 * The server decides both again at action time; this panel only reflects those decisions and
 * never shows an action while they are loading, refreshing or refused.
 */
export default function BillingAccessPanel() {
  const { user, loading } = useAuth();
  const [params, setParams] = useSearchParams();
  const requested = params.get("business");
  const returned = params.get("checkout") === "return";

  // Returning from provider checkout confirms nothing by itself; the lists are simply re-read.
  useEffect(() => {
    if (!returned) return;
    toast({ title: "Payment received — confirming subscription", description: "The plan activates once the payment provider confirms it." });
    setParams((prev) => { const next = new URLSearchParams(prev); next.delete("checkout"); next.delete("session_id"); return next; }, { replace: true });
  }, [returned, setParams]);

  if (loading) return <Skeleton className="h-24 rounded-xl" aria-label="Checking your billing access" />;
  if (!user) {
    return (
      <Card>
        <CardContent className="p-4 text-sm flex flex-wrap items-center gap-3">
          <span>Sign in to see billing you can manage.</span>
          <Button asChild size="sm"><Link to="/auth?redirect=%2Fdashboard%2Fbilling">Sign in</Link></Button>
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <DelegateCheckout requested={requested} />
      <PayerPortal />
    </div>
  );
}

function DelegateCheckout({ requested }: { requested: string | null }) {
  const query = useDelegateCheckoutOptions();
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [checkout, setCheckout] = useState<{ businessId: string; plan: SellablePlan } | null>(null);
  const [starting, setStarting] = useState(false);
  const options = query.data;
  const settled = query.isSuccess && !query.isFetching;

  // An open checkout never outlives the decision that allowed it.
  const stillAllowed = !!checkout && !!options?.businesses.some((b) => b.business_id === checkout.businessId && b.decision === "allow");
  useEffect(() => { if (checkout && query.isFetched && !query.isFetching && !stillAllowed) setCheckout(null); }, [checkout, stillAllowed, query.isFetched, query.isFetching]);

  if (query.isPending) return <Skeleton className="h-24 rounded-xl" aria-label="Checking checkout access" />;
  if (query.isError || !options) {
    return (
      <Notice title="Checkout access">
        Checkout access could not be confirmed right now, so nothing is offered.{" "}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Try again</Button>
      </Notice>
    );
  }

  const linkValid = requested !== null && isUuid(requested);
  const linked = linkValid ? options.businesses.find((b) => b.business_id === requested) : undefined;
  if (requested !== null && !linked) {
    return <Notice title="Checkout access">This checkout link is not available for the account you are signed in with.</Notice>;
  }
  if (!options.enabled || options.businesses.length === 0) return null;

  const rows = linked ? [linked] : options.businesses;

  // Explicit click only: re-read the decision first and open checkout only if it still allows.
  const start = async (business: DelegateBusiness, plan: SellablePlan) => {
    setStarting(true);
    try {
      const fresh = await query.refetch();
      const ok = fresh.data?.businesses.some((b) => b.business_id === business.business_id && b.decision === "allow")
        && offer(fresh.data, plan, interval).available;
      if (ok) setCheckout({ businessId: business.business_id, plan });
      else toast({ title: "Checkout is not available", description: "Your access changed. Nothing was started.", variant: "destructive" });
    } finally { setStarting(false); }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2"><CreditCard className="h-4 w-4" /> Checkout for a business you help manage</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex gap-2" role="group" aria-label="Billing interval">
          {(["monthly", "annual"] as BillingInterval[]).map((i) => (
            <Button key={i} type="button" size="sm" variant={interval === i ? "default" : "outline"} aria-pressed={interval === i} onClick={() => setInterval(i)}>
              <span className="capitalize">{i}</span>
            </Button>
          ))}
        </div>
        <ul className="divide-y rounded-lg border border-border/60">
          {rows.map((b) => (
            <li key={b.business_id} className="p-3 space-y-2" aria-label={b.business}>
              <div className="font-medium">{b.business}</div>
              {b.decision === "assurance_required"
                ? <VerifyRecent onVerified={() => void query.refetch()} />
                : <Offers options={options} interval={interval} disabled={!settled || starting} onStart={(plan) => void start(b, plan)} />}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground flex gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          You pay with your own payment details, handled entirely by our payment provider. The plan applies to the business;
          billing management for that payment stays with you.
        </p>
      </CardContent>
      {checkout && stillAllowed && (
        <Suspense fallback={null}>
          <BillingCheckoutDialog
            open
            onOpenChange={(o) => { if (!o) setCheckout(null); }}
            businessId={checkout.businessId}
            planCode={checkout.plan}
            interval={interval}
          />
        </Suspense>
      )}
    </Card>
  );
}

function Offers({ options, interval, disabled, onStart }: {
  options: DelegateCheckoutOptions; interval: BillingInterval; disabled: boolean; onStart: (plan: SellablePlan) => void;
}) {
  const connected = paymentsConnected();
  const plans = (["premium", "featured"] as SellablePlan[]).map((plan) => ({ plan, ...offer(options, plan, interval) })).filter((p) => p.price);
  if (plans.length === 0) return <p className="text-muted-foreground">No plan is open for purchase right now.</p>;
  return (
    <div className="space-y-2">
      {plans.map(({ plan, price, available, reason }) => {
        const blocked = !connected ? NOT_CONNECTED : reason;
        return (
          <div key={plan} className="flex flex-wrap items-center gap-2">
            <span className="capitalize font-medium">{plan}</span>
            <span className="text-muted-foreground">{formatMoney(price!.unit_amount_cents, price!.currency)} {intervalLabel(interval)}</span>
            <Button size="sm" className="ml-auto" disabled={disabled || !available || !connected} onClick={() => onStart(plan)}>
              <ExternalLink className="h-4 w-4 mr-1.5" />
              {plan === "premium" ? "Continue to secure checkout" : "Buy Featured"}
            </Button>
            {blocked && <p className="basis-full text-xs text-muted-foreground">{blocked}</p>}
          </div>
        );
      })}
    </div>
  );
}

/** Recent authenticator verification, using the account's existing verified authenticator. */
function VerifyRecent({ onVerified }: { onVerified: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const verify = async () => {
    setBusy(true); setMessage("");
    try {
      const factors = await supabase.auth.mfa.listFactors();
      const factor = factors.data?.totp.find((f) => f.status === "verified");
      if (factors.error || !factor) throw new Error("Set up an authenticator in your security settings first.");
      const result = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (result.error) throw new Error("That code did not work. Nothing was started.");
      setCode(""); onVerified();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Verification is unavailable."); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground flex gap-1.5"><ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />Confirm it is you with your authenticator to continue to checkout.</p>
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <Label htmlFor="billing-access-code">Authenticator code</Label>
          <Input id="billing-access-code" className="w-36" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
        </div>
        <Button size="sm" disabled={busy || !/^\d{6}$/.test(code)} onClick={() => void verify()}>Verify</Button>
        <Button asChild size="sm" variant="ghost"><Link to="/dashboard/account/security">Security settings</Link></Button>
      </div>
      <p role="status" className="text-xs text-destructive">{message}</p>
    </div>
  );
}

function PayerPortal() {
  const query = usePayerSubscriptions();
  const [busy, setBusy] = useState<string | null>(null);
  if (query.isPending) return null;
  if (query.isError) {
    return (
      <Notice title="Subscriptions you pay for">
        Your payments could not be checked right now.{" "}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Try again</Button>
      </Notice>
    );
  }
  const rows = query.data ?? [];
  if (rows.length === 0) return null;
  const settled = query.isSuccess && !query.isFetching;

  const openPortal = async (s: PayerSubscription) => {
    setBusy(s.business_id);
    try {
      const { data, error } = await supabase.functions.invoke("create-portal-session", {
        body: { businessId: s.business_id, environment: s.environment === "live" ? "live" : "sandbox", returnUrl: window.location.href },
      });
      if (error || typeof data?.url !== "string") throw new Error("unavailable");
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      toast({ title: "Billing portal unavailable", description: "Nothing was changed. Please try again later.", variant: "destructive" });
    } finally { setBusy(null); }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2"><CreditCard className="h-4 w-4" /> Subscriptions you pay for</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y">
          {rows.map((s) => {
            const copy = BILLING_STATE_COPY[s.billing_status];
            return (
              <li key={`${s.business_id}:${s.environment}`} className="p-4 flex flex-wrap items-center justify-between gap-3" aria-label={s.business}>
                <div className="min-w-0">
                  <div className="font-medium truncate">{s.business}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    <span className="capitalize">{s.plan_code}</span> • <span className="capitalize">{s.billing_interval}</span>
                    {s.current_period_end && ` • ${s.cancel_at_period_end ? "access through" : "renews"} ${fmtDate(s.current_period_end)}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline">{copy.label}</Badge>
                  <Button size="sm" variant="outline" disabled={!settled || busy !== null} onClick={() => void openPortal(s)}>
                    <ExternalLink className="h-4 w-4 mr-1.5" /> Manage billing
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-4 text-sm">
        <div className="font-medium mb-1">{title}</div>
        <div className="text-muted-foreground" role="status">{children}</div>
      </CardContent>
    </Card>
  );
}

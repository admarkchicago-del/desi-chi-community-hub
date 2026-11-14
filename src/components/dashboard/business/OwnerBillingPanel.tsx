import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, CalendarClock, CreditCard, ExternalLink, Gift, Info, Loader2 } from "lucide-react";
import { useBusinessBilling } from "@/hooks/useBusinessBilling";
import {
  BILLING_POLICY, BILLING_STATE_COPY, SOURCE_LABELS,
  fmtDate, formatMoney, intervalLabel, needsAttention,
  type BillingInterval,
} from "@/lib/directory/billing";
import { trackBillingFunnel } from "@/lib/analytics/billingFunnel";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { getPaymentsEnvironment, paymentsConfigured } from "@/lib/directory/payments";
import BillingCheckoutDialog from "./BillingCheckoutDialog";
import { useCheckoutAvailability } from "@/hooks/useCheckoutAvailability";


const toneClass = {
  ok: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  warn: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  bad: "bg-rose-500/15 text-rose-700 border-rose-500/30",
  muted: "bg-muted text-muted-foreground",
} as const;

/**
 * Owner billing surface (D8).
 *
 * Deliberately thin: Desi Herald never renders a card form. Purchase and
 * payment-method management happen on provider-hosted pages created by the
 * server. Purchase and payment-method management happen on provider-hosted
 * surfaces; returning from checkout grants nothing on its own.
 */
export default function OwnerBillingPanel({ businessId }: { businessId: string }) {
  const { state, loading, reload } = useBusinessBilling(businessId);
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [busy, setBusy] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<"premium" | "featured" | null>(null);
  const { availability: premiumAvailability } = useCheckoutAvailability("premium");
  const { availability: featuredAvailability } = useCheckoutAvailability("featured");
  const premiumGate = { allowed: premiumAvailability?.allowed, reason: premiumAvailability?.reason ?? null };
  const featuredGate = { allowed: featuredAvailability?.allowed, reason: featuredAvailability?.reason ?? null };

  // Returning from provider checkout confirms nothing by itself — we simply
  // re-read server state until the verified webhook provisioning lands.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "return") return;
    trackBillingFunnel("checkout_completed", { businessId });
    toast({
      title: "Payment received — confirming subscription",
      description: "Your plan activates as soon as the payment provider confirms it. This usually takes a few seconds.",
    });
    params.delete("checkout");
    params.delete("session_id");
    window.history.replaceState({}, "", `${window.location.pathname}${params.toString() ? `?${params}` : ""}`);
    const timers = [3000, 8000, 15000].map((ms) => window.setTimeout(() => reload(), ms));
    return () => timers.forEach(window.clearTimeout);
  }, [businessId, reload]);

  if (loading) return <Skeleton className="h-56 rounded-xl" />;
  if (!state) return null;

  const sub = state.subscription;
  const copy = sub ? BILLING_STATE_COPY[sub.billing_status] : null;
  const price = state.prices.find((p) => p.plan_code === "premium" && p.billing_interval === interval);
  const featuredPrice = state.prices.find((p) => p.plan_code === "featured" && p.billing_interval === interval);
  // Launch gate: paid products can be switched off (or paused platform-wide)
  // by staff. The server refuses checkout either way; this keeps the owner
  // from being offered a purchase that cannot complete.
  const canBuy = !!price?.purchasable && paymentsConfigured() && premiumGate.allowed !== false;
  const canBuyFeatured = !!featuredPrice?.purchasable && paymentsConfigured() && featuredGate.allowed !== false;
  const premiumBlockedReason = !paymentsConfigured()
    ? "Payments are not connected for this project yet."
    : premiumGate.reason ?? (price?.purchasable ? null : "Premium is not open for purchase right now.");
  const featuredBlockedReason = !paymentsConfigured()
    ? "Payments are not connected for this project yet."
    : featuredGate.reason ?? null;
  const isPaid = state.effective_plan !== "free";
  const attention = needsAttention(sub);

  const startCheckout = (plan: "premium" | "featured") => {
    // Server-authorised checkout: the browser sends only business + plan +
    // interval. The server resolves the authorised price. No amount is ever
    // accepted from the client, and reaching a success URL grants nothing.
    trackBillingFunnel("checkout_started", { businessId, plan, interval });
    setCheckoutPlan(plan);
  };

  const openPortal = async () => {
    setBusy(true);
    try {
      trackBillingFunnel("portal_opened", { businessId });
      const { data, error } = await supabase.functions.invoke("create-portal-session", {
        body: {
          businessId,
          environment: getPaymentsEnvironment(),
          returnUrl: window.location.href,
        },
      });
      if (error || !data?.url) throw new Error(data?.error || error?.message || "Portal unavailable");
      window.open(data.url as string, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast({
        title: "Billing portal unavailable",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };


  return (
    <Card className={attention ? "border-amber-500/40" : undefined}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <CreditCard className="h-4 w-4" /> Billing
          {copy && <Badge variant="outline" className={toneClass[copy.tone]}>{copy.label}</Badge>}
          {state.plan_source === "manual_comp" && (
            <Badge variant="outline" className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30">
              <Gift className="h-3 w-3 mr-1" />Complimentary
            </Badge>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4 text-sm">
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-border/60 p-3">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Plan source</div>
            <div className="font-semibold">{SOURCE_LABELS[state.plan_source] ?? state.plan_source}</div>
          </div>
          {sub && (
            <div className="rounded-lg border border-border/60 p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Billing interval</div>
              <div className="font-semibold capitalize">{sub.billing_interval}</div>
            </div>
          )}
          {sub?.current_period_end && (
            <div className="rounded-lg border border-border/60 p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                {sub.cancel_at_period_end ? "Access through" : "Next renewal"}
              </div>
              <div className="font-semibold">{fmtDate(sub.current_period_end)}</div>
            </div>
          )}
        </div>

        {copy && <p className="text-muted-foreground">{copy.detail}</p>}

        {sub?.cancel_at_period_end && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 flex gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-medium">Cancellation scheduled</div>
              Premium stays active until {fmtDate(sub.current_period_end)}. After that this listing returns to Free —
              it stays published and none of your content is deleted.
            </div>
          </div>
        )}

        {attention && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 flex gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-medium">Billing needs attention</div>
              {BILLING_POLICY.graceCopy}
              {sub?.grace_until && <> Premium ends on {fmtDate(sub.grace_until)} if the payment is not resolved.</>}
            </div>
          </div>
        )}

        {!isPaid && (
          <div className="rounded-lg border border-border/60 p-3 space-y-3">
            <div className="font-medium">Upgrade to Premium</div>
            <div className="flex gap-2">
              {(["monthly", "annual"] as BillingInterval[]).map((i) => {
                const p = state.prices.find((x) => x.plan_code === "premium" && x.billing_interval === i);
                return (
                  <Button
                    key={i}
                    type="button"
                    size="sm"
                    variant={interval === i ? "default" : "outline"}
                    onClick={() => { setInterval(i); trackBillingFunnel("upgrade_started", { businessId, plan: "premium", interval: i }); }}
                  >
                    <span className="capitalize mr-1.5">{i}</span>
                    {p ? formatMoney(p.unit_amount_cents, p.currency) : "—"}
                  </Button>
                );
              })}
            </div>
            {price && (
              <p className="text-muted-foreground text-xs">
                {formatMoney(price.unit_amount_cents, price.currency)} {intervalLabel(price.billing_interval)}, taxes
                calculated at checkout. {BILLING_POLICY.downgradeCopy}
              </p>
            )}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-block">
                    <Button size="sm" disabled={!canBuy || busy} onClick={() => startCheckout("premium")}>
                      {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ExternalLink className="h-4 w-4 mr-1.5" />}
                      Continue to secure checkout
                    </Button>
                  </span>
                </TooltipTrigger>
                {!canBuy && premiumBlockedReason && (
                  <TooltipContent>{premiumBlockedReason}</TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>
        )}

        {featuredPrice && (
          <div className="rounded-lg border border-border/60 p-3 space-y-2">
            <div className="font-medium">Featured placement</div>
            <p className="text-muted-foreground text-xs">
              {formatMoney(featuredPrice.unit_amount_cents, featuredPrice.currency)}{" "}
              {intervalLabel(featuredPrice.billing_interval)}. Featured is promotional visibility only — it is separate
              from Premium and never changes how organic search relevance is calculated.
            </p>
            <Button
              size="sm"
              variant="outline"
              disabled={!canBuyFeatured || busy}
              onClick={() => startCheckout("featured")}
            >
              <ExternalLink className="h-4 w-4 mr-1.5" /> Buy Featured
            </Button>
            {!canBuyFeatured && featuredBlockedReason && (
              <p className="text-xs text-muted-foreground">{featuredBlockedReason}</p>
            )}
          </div>
        )}


        {sub && sub.is_payer && (
          <Button size="sm" variant="outline" disabled={busy} onClick={openPortal}>
            <ExternalLink className="h-4 w-4 mr-1.5" /> Manage billing
          </Button>
        )}

        {sub && !sub.is_payer && (
          <p className="text-xs text-muted-foreground flex gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            This subscription is paid for by another account. Billing management stays with the original payer until
            Desi Herald completes a billing transfer.
          </p>
        )}

        <p className="text-xs text-muted-foreground flex gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          Payment details are handled entirely by our payment provider — Desi Herald never sees or stores your card.
          A paid plan does not affect verification, moderation, or your position in organic search results.
        </p>
      </CardContent>

      {checkoutPlan && (
        <BillingCheckoutDialog
          open={!!checkoutPlan}
          onOpenChange={(o) => { if (!o) setCheckoutPlan(null); }}
          businessId={businessId}
          planCode={checkoutPlan}
          interval={interval}
        />
      )}
    </Card>
  );
}


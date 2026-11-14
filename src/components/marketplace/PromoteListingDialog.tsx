import { useCallback, useEffect, useState } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { Loader2, Megaphone, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getStripe, getPaymentsEnvironment, paymentsConfigured } from "@/lib/directory/payments";
import {
  fetchPromotionOffers, formatMoney, daysRemaining,
  type PromotionOffers, type PromotionProduct,
} from "@/lib/marketplace/commercial";
import { useMarketplaceLaunch } from "@/hooks/useMarketplaceLaunch";

/**
 * Seller-facing promotion purchase (M9).
 *
 * The dialog renders only what the server offers. Slot availability,
 * eligibility and price all come from `marketplace_promotion_offers`; the
 * slot is reserved by the edge function before Stripe is contacted, and the
 * promotion only becomes visible after the webhook confirms payment.
 */
export default function PromoteListingDialog({
  open, onOpenChange, listingId, listingTitle, onPurchased,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  listingId: string;
  listingTitle?: string;
  onPurchased?: () => void;
}) {
  const [offers, setOffers] = useState<PromotionOffers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PromotionProduct | null>(null);

  useEffect(() => {
    if (!open) { setSelected(null); return; }
    setLoading(true);
    setError(null);
    fetchPromotionOffers(listingId)
      .then((o) => setOffers(o))
      .catch((e) => setError(e?.message || "Could not load promotion options"))
      .finally(() => setLoading(false));
  }, [open, listingId]);

  const fetchClientSecret = useCallback(async (): Promise<string> => {
    const { data, error: fnError } = await supabase.functions.invoke("create-promotion-checkout", {
      body: {
        listingId,
        productCode: selected?.code,
        environment: getPaymentsEnvironment(),
        returnUrl: `${window.location.origin}${window.location.pathname}?promotion=return&session_id={CHECKOUT_SESSION_ID}`,
      },
    });
    if (fnError || !data?.clientSecret) {
      throw new Error(data?.error || fnError?.message || "Could not start checkout");
    }
    onPurchased?.();
    return data.clientSecret as string;
  }, [listingId, selected?.code, onPurchased]);

  const { checkoutEnabled, loading: launchLoading } = useMarketplaceLaunch();
  const market = offers?.market;
  const soldOut = !!market && market.available <= 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="h-4 w-4" /> Promote this listing
          </DialogTitle>
          <DialogDescription>
            {listingTitle
              ? `Give “${listingTitle}” a promoted slot in its category and city.`
              : "Give this listing a promoted slot in its category and city."}
            {" "}Promoted results are clearly labelled and capped, so buyers still see the most relevant listings first.
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="py-10 grid place-items-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {!loading && !launchLoading && !checkoutEnabled && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm flex gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>Promotion purchases are paused right now. Your listing stays live — please try again shortly.</span>
          </div>
        )}

        {!loading && !error && checkoutEnabled && offers && !selected && (
          <div className="space-y-3">
            {!offers.eligible && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm flex gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  This listing is <strong>{offers.listing_status}</strong>. Promotion is only available while a
                  listing is live and approved — moderation always comes first.
                </span>
              </div>
            )}

            {offers.active_promotion && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                <span>
                  A promotion is already running and ends in {daysRemaining(offers.active_promotion.ends_at)} day(s).
                </span>
              </div>
            )}

            {market && (
              <div className="text-xs text-muted-foreground">
                {market.sellable
                  ? `${market.available} of ${market.capacity} promoted slots available in ${market.city || "this area"}${market.state ? `, ${market.state}` : ""}.`
                  : "Promotion is not on sale in this market yet."}
              </div>
            )}

            <div className="grid gap-2">
              {offers.products.map((p) => {
                const blocked = !offers.eligible || soldOut || !market?.sellable || !!offers.active_promotion;
                return (
                  <button
                    key={p.code}
                    disabled={blocked}
                    onClick={() => setSelected(p)}
                    className="text-left rounded-xl border border-border/70 p-3 hover:border-primary transition-smooth disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-sm">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.description}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold">{formatMoney(p.price_cents, p.currency)}</div>
                        <div className="text-[11px] text-muted-foreground">{p.duration_days} days</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {soldOut && market?.sellable && (
              <p className="text-xs text-muted-foreground">
                Every promoted slot in this market is currently taken. Slots free up as promotions end.
              </p>
            )}
            {!paymentsConfigured() && (
              <p className="text-xs text-destructive">Payments are not configured for this build yet.</p>
            )}
          </div>
        )}

        {selected && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{selected.name}</span>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Change</Button>
            </div>
            <div id="checkout" key={`${listingId}:${selected.code}`}>
              <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret }}>
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            </div>
            <p className="text-xs text-muted-foreground">
              Your slot is held while you pay and is released automatically if you do not complete checkout.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

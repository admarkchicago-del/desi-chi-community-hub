import { useCallback } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { getStripe, getPaymentsEnvironment } from "@/lib/directory/payments";
import type { BillingInterval } from "@/lib/directory/billing";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: string;
  planCode: "premium" | "featured";
  interval: BillingInterval;
}

/**
 * Provider-hosted embedded checkout.
 *
 * The browser sends only business + plan + interval. The server resolves the
 * authorised price, verifies that this user manages this business, and returns
 * a one-time client secret. Returning from checkout grants nothing — access is
 * provisioned from verified provider state by the webhook.
 */
export default function BillingCheckoutDialog({ open, onOpenChange, businessId, planCode, interval }: Props) {
  const fetchClientSecret = useCallback(async (): Promise<string> => {
    const { data, error } = await supabase.functions.invoke("create-checkout", {
      body: {
        businessId,
        planCode,
        interval,
        environment: getPaymentsEnvironment(),
        returnUrl: `${window.location.origin}${window.location.pathname}?checkout=return&session_id={CHECKOUT_SESSION_ID}`,
      },
    });
    if (error || !data?.clientSecret) {
      throw new Error(data?.error || error?.message || "Could not start checkout");
    }
    return data.clientSecret as string;
  }, [businessId, planCode, interval]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="capitalize">Upgrade to {planCode}</DialogTitle>
          <DialogDescription>
            Payment is handled entirely by our payment provider. Desi Herald never sees or stores your card.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <div id="checkout" key={`${businessId}:${planCode}:${interval}`}>
            <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret }}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

-- Match the signed-expiry lookup while the checkout reservation holds its advisory lock.
CREATE INDEX billing_webhook_events_stripe_expiry_lookup_idx
  ON public.billing_webhook_events (environment, object_id)
  WHERE provider = 'stripe'
    AND event_type = 'checkout.session.expired'
    AND processing_status = 'processed'
    AND processed_at IS NOT NULL
    AND error IS NULL;

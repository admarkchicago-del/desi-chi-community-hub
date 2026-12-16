CREATE TABLE private.promotion_budget_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE,
  organizer_id uuid REFERENCES public.event_organizers(id) ON DELETE CASCADE,
  approval_reference text NOT NULL UNIQUE CHECK (approval_reference ~ '^[A-Za-z0-9._:-]{8,120}$'),
  approval_source text NOT NULL CHECK (approval_source ~ '^[a-z0-9_]{3,60}$'),
  reviewed_at timestamptz NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_cap_minor bigint NOT NULL CHECK (amount_cap_minor > 0),
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT promotion_budget_exactly_one_facet CHECK (num_nonnulls(business_id, organizer_id) = 1),
  CONSTRAINT promotion_budget_window CHECK (valid_until > valid_from AND valid_until <= valid_from + interval '366 days'),
  CONSTRAINT promotion_budget_revocation CHECK ((revoked_at IS NULL) = (revoked_reference IS NULL))
);
CREATE INDEX promotion_budget_approvals_business_idx ON private.promotion_budget_approvals (business_id) WHERE business_id IS NOT NULL;
CREATE INDEX promotion_budget_approvals_organizer_idx ON private.promotion_budget_approvals (organizer_id) WHERE organizer_id IS NOT NULL;
COMMENT ON TABLE private.promotion_budget_approvals IS 'Server-owned explicit approved promotion budgets, exactly one facet per row. Scope eligibility source for promotions.spend_authorized only: it authorizes no charge, amount, campaign or delivery. A future spend executor must bind exact budget, amount, currency and available balance atomically. Not a ledger. Not P15 approval.';

CREATE TABLE private.organizer_billing_eligibility_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES public.event_organizers(id) ON DELETE CASCADE,
  approval_reference text NOT NULL UNIQUE CHECK (approval_reference ~ '^[A-Za-z0-9._:-]{8,120}$'),
  approval_source text NOT NULL CHECK (approval_source ~ '^[a-z0-9_]{3,60}$'),
  reviewed_at timestamptz NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organizer_billing_window CHECK (valid_until > valid_from AND valid_until <= valid_from + interval '366 days'),
  CONSTRAINT organizer_billing_revocation CHECK ((revoked_at IS NULL) = (revoked_reference IS NULL))
);
CREATE INDEX organizer_billing_eligibility_organizer_idx ON private.organizer_billing_eligibility_approvals (organizer_id);
COMMENT ON TABLE private.organizer_billing_eligibility_approvals IS 'Server-owned explicit, time-bound organizer billing eligibility approvals from a trusted operator. Scope eligibility source for billing.manage on the organizer facet only: no organizer portal, checkout, refund, payout or ticket operation. Not P15 approval.';

ALTER TABLE private.promotion_budget_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.organizer_billing_eligibility_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.promotion_budget_approvals FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE private.organizer_billing_eligibility_approvals FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.eligibility_approval_write_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
  -- Never writable from an API request, whatever function it arrives through.
  IF auth.uid() IS NOT NULL OR coalesce(auth.role(),'') IN ('anon','authenticated','service_role') THEN
    RAISE EXCEPTION 'Eligibility approvals are operator-managed' USING ERRCODE='42501';
  END IF;
  IF TG_OP='UPDATE' THEN
    IF OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL
       OR (pg_catalog.to_jsonb(NEW) - 'revoked_at' - 'revoked_reference') IS DISTINCT FROM (pg_catalog.to_jsonb(OLD) - 'revoked_at' - 'revoked_reference') THEN
      RAISE EXCEPTION 'An approval can only be revoked, once' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION private.eligibility_approval_write_guard() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER promotion_budget_approvals_guard BEFORE INSERT OR UPDATE ON private.promotion_budget_approvals
  FOR EACH ROW EXECUTE FUNCTION private.eligibility_approval_write_guard();
CREATE TRIGGER organizer_billing_eligibility_guard BEFORE INSERT OR UPDATE ON private.organizer_billing_eligibility_approvals
  FOR EACH ROW EXECUTE FUNCTION private.eligibility_approval_write_guard();

CREATE OR REPLACE FUNCTION private.identity_entitled(_cap text, _kind text, _scope uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT CASE
    WHEN _cap='billing.manage' AND _kind='business' AND _scope IS NOT NULL THEN
      EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=_scope AND b.owner_id IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM public.directory_subscriptions s
                       WHERE s.business_id=_scope
                         AND s.billing_status IN ('trialing','active','past_due','grace'))
    WHEN _cap='billing.manage' AND _kind='organizer' AND _scope IS NOT NULL THEN
      EXISTS (SELECT 1 FROM private.organizer_billing_eligibility_approvals a
               WHERE a.organizer_id=_scope AND a.revoked_at IS NULL
                 AND a.reviewed_at<=pg_catalog.now() AND a.valid_from<=pg_catalog.now() AND a.valid_until>pg_catalog.now())
    WHEN _cap='promotions.spend_authorized' AND _kind='business' AND _scope IS NOT NULL THEN
      EXISTS (SELECT 1 FROM private.promotion_budget_approvals a
               WHERE a.business_id=_scope AND a.organizer_id IS NULL AND a.revoked_at IS NULL
                 AND a.currency='USD' AND a.amount_cap_minor>0
                 AND a.reviewed_at<=pg_catalog.now() AND a.valid_from<=pg_catalog.now() AND a.valid_until>pg_catalog.now())
    WHEN _cap='promotions.spend_authorized' AND _kind='organizer' AND _scope IS NOT NULL THEN
      EXISTS (SELECT 1 FROM private.promotion_budget_approvals a
               WHERE a.organizer_id=_scope AND a.business_id IS NULL AND a.revoked_at IS NULL
                 AND a.currency='USD' AND a.amount_cap_minor>0
                 AND a.reviewed_at<=pg_catalog.now() AND a.valid_from<=pg_catalog.now() AND a.valid_until>pg_catalog.now())
    ELSE false
  END $f$;
REVOKE ALL ON FUNCTION private.identity_entitled(text,text,uuid) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION private.identity_entitled(text,text,uuid) IS 'Capability-specific scope eligibility. billing.manage/business: directory checkout eligibility (unchanged). billing.manage/organizer: a current explicit organizer billing eligibility approval. promotions.spend_authorized/business|organizer: a current explicit approved budget (USD) for exactly that facet; it authorizes no charge, amount, campaign or delivery. Every other capability/kind, including refund.issue and payout.manage, is false.';
ALTER TABLE public.search_events ADD COLUMN IF NOT EXISTS request_id text, ADD COLUMN IF NOT EXISTS policy_version text;
COMMENT ON COLUMN public.search_events.request_id IS 'Discovery request identity; stable source id remains item_id.';
COMMENT ON COLUMN public.search_events.policy_version IS 'Deterministic discovery ranking policy version.';
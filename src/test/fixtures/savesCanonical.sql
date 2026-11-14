-- Isolated native-save baseline only; no live data or credentials.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated,anon;
CREATE TABLE saved_jobs(id uuid DEFAULT gen_random_uuid(),user_id uuid,job_id uuid,created_at timestamptz DEFAULT now(),UNIQUE(user_id,job_id));
CREATE TABLE saved_listings(id uuid DEFAULT gen_random_uuid(),user_id uuid,listing_id uuid,created_at timestamptz DEFAULT now(),UNIQUE(user_id,listing_id));
CREATE TABLE reel_saves(id uuid DEFAULT gen_random_uuid(),user_id uuid,reel_id uuid,created_at timestamptz DEFAULT now(),UNIQUE(user_id,reel_id));
CREATE TABLE deal_saves(id uuid DEFAULT gen_random_uuid(),user_id uuid,deal_id uuid,created_at timestamptz DEFAULT now(),UNIQUE(user_id,deal_id));
CREATE TABLE deals(id uuid,save_count integer DEFAULT 0);
CREATE VIEW jobs_qualifying_supply_v AS SELECT j.id FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE j.status='approved' AND (j.expires_at IS NULL OR j.expires_at>now()) AND j.is_test=false AND e.is_test=false;
CREATE FUNCTION deals_is_publicly_live(_id uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM deals_public_v WHERE id=_id) $$;
CREATE FUNCTION reels_refresh_engagement_counts(_id uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
CREATE FUNCTION reels_set_save(_reel_id uuid,_saved boolean) RETURNS jsonb LANGUAGE plpgsql AS $$ BEGIN IF _saved THEN INSERT INTO reel_saves(user_id,reel_id) VALUES(auth.uid(),_reel_id) ON CONFLICT DO NOTHING; ELSE DELETE FROM reel_saves WHERE user_id=auth.uid() AND reel_id=_reel_id; END IF; RETURN jsonb_build_object('saved',_saved); END $$;
CREATE FUNCTION deals_toggle_save(_deal_id uuid) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN INSERT INTO deal_saves(user_id,deal_id) VALUES(auth.uid(),_deal_id) ON CONFLICT DO NOTHING; UPDATE deals SET save_count=save_count+1 WHERE id=_deal_id; RETURN true; END $$;

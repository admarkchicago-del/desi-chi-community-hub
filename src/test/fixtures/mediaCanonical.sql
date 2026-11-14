create table if not exists public.videos(id uuid,submitter_id uuid,status text);
CREATE OR REPLACE VIEW jobs_qualifying_supply_v AS SELECT j.id,j.employer_id FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE j.status='approved' AND (j.expires_at IS NULL OR j.expires_at>now()) AND j.is_test=false AND e.is_test=false;
-- Only synthetic prerequisites for the additive media migration chain.
create schema if not exists storage;
create table if not exists storage.objects(id uuid,name text,bucket_id text);
alter table public.deals add column if not exists image_path text;
create table if not exists public.media_assets(id uuid primary key default gen_random_uuid(),kind text default 'image',url text,storage_path text,mime_type text,file_size bigint,width integer,height integer,alt_text text,caption text,original_filename text,uploaded_by uuid,used_in jsonb default '[]',tags text[] default '{}',created_at timestamptz default now(),updated_at timestamptz default now(),credit text);
grant select,insert,update,delete on public.media_assets to authenticated;
grant select on public.media_assets to anon;
grant all on public.media_assets to service_role;
alter table public.media_assets enable row level security;
-- Model the actual pre-0028 permissive policy so that 0028 removes it.
-- Never add a synthetic permissive-all policy that survives the real migration chain.
create policy "Public can view media" on public.media_assets for select using(true);
create policy fixture_media_insert on public.media_assets for insert to authenticated with check(uploaded_by=auth.uid());
create policy fixture_media_update on public.media_assets for update to authenticated using(uploaded_by=auth.uid());
create policy fixture_media_delete on public.media_assets for delete to authenticated using(uploaded_by=auth.uid());
create or replace function auth.role() returns text language sql as $$select current_user::text$$;
create or replace function public.is_admin_user(_user_id uuid) returns boolean language sql as $$select false$$;
create or replace function public.can_manage_event(_event_id uuid,_user_id uuid) returns boolean language sql as $$select exists(select 1 from events where id=_event_id and submitter_id=_user_id)$$;
create or replace function public.is_deal_owner(_deal_id uuid,_user_id uuid) returns boolean language sql as $$select false$$;
create or replace function public.video_owns_business(_business_id uuid,_user_id uuid) returns boolean language sql as $$select exists(select 1 from businesses where id=_business_id and owner_id=_user_id)$$;
-- Synthetic prerequisites for the separately applied 0028 security policy migration.
create table if not exists event_venues(id uuid,owner_id uuid);
create table if not exists event_ticket_tiers(id uuid,event_id uuid,is_active boolean);
create table if not exists venue_sections(id uuid,venue_id uuid);
create table if not exists venue_rows(id uuid,section_id uuid);
create table if not exists venue_seats(id uuid,row_id uuid);
create table if not exists screener_questions(id uuid,job_id uuid);
create table if not exists search_index(id uuid);
create table if not exists founding_program(id uuid);
create table if not exists featured_campaigns(id uuid,business_id uuid);
create table if not exists marketplace_placement_inventory(id uuid);
create or replace function public.has_role(_uid uuid,_role text) returns boolean language sql stable as $$select exists(select 1 from user_roles where user_id=_uid and role=_role)$$;

create table if not exists marketplace_launch_settings(id boolean);
-- Native Reel role/lifecycle prerequisites for the staged poster migration.
ALTER TYPE public.reel_status ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE public.reel_status ADD VALUE IF NOT EXISTS 'rejected';
ALTER TYPE public.reel_status ADD VALUE IF NOT EXISTS 'archived';
CREATE OR REPLACE FUNCTION public.reels_can_view(_uid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_uid AND role IN ('admin','super_admin','moderator','editor','content_manager'))$$;
CREATE OR REPLACE FUNCTION public.reels_can_review(_uid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_uid AND role IN ('admin','super_admin','moderator','content_manager'))$$;

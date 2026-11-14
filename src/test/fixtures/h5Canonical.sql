-- H5 fixture: tables referenced by discovery measurement migrations (absent from earlier fixtures).
create table if not exists auth.users(id uuid primary key);
create table if not exists user_roles(id uuid default gen_random_uuid(), user_id uuid, role text);
create table if not exists leads(id uuid default gen_random_uuid(), business_id uuid, user_id uuid, email text, created_at timestamptz default now());
create table if not exists marketplace_inquiries(id uuid default gen_random_uuid(), seller_user_id uuid);
alter table marketplace_inquiries add column if not exists listing_id uuid, add column if not exists buyer_user_id uuid, add column if not exists buyer_email text, add column if not exists created_at timestamptz default now();
create table if not exists job_applications(id uuid default gen_random_uuid(), candidate_user_id uuid);
alter table job_applications add column if not exists job_id uuid, add column if not exists applicant_email text, add column if not exists applied_at timestamptz default now();
create table if not exists directory_events(id uuid default gen_random_uuid(), event_type text, environment text, business_id uuid, occurred_at timestamptz default now());
create table if not exists deal_events(id uuid default gen_random_uuid(), event_type text, environment text, business_id uuid, is_staff_view boolean, is_owner_view boolean, occurred_at timestamptz default now());
create table if not exists admin_audit_log(id uuid default gen_random_uuid(), actor_id uuid, action text, module text, record_table text, record_id text, diff jsonb, created_at timestamptz default now());
alter table jobs add column if not exists is_test boolean default false;
alter table employers add column if not exists is_test boolean default false;
alter table classifieds_listings add column if not exists is_test boolean default false;
